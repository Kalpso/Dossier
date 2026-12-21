import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

interface RawSource {
  index: number;
  title: string;
  url: string;
  domain: string;
  snippet?: string;
}

interface ResearchBody {
  query?: string;
  options?: string[];
  depth?: "focused" | "comprehensive";
  lens?: "balanced" | "financial" | "lifestyle" | "technical" | "long-term";
}

interface FollowUpBody {
  previousInteractionId?: string;
  question?: string;
  reportTitle?: string;
  reportSummary?: string;
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error(
      "GEMINI_API_KEY is missing. Please configure a valid Gemini API key in Settings > Secrets."
    );
  }
  return new GoogleGenAI({ apiKey });
}

function formatApiError(err: unknown): { status: number; message: string } {
  const message =
    err instanceof Error ? err.message : typeof err === "string" ? err : "Unknown API error";
  const lower = message.toLowerCase();

  if (lower.includes("api_key_invalid") || lower.includes("permission_denied") || lower.includes("403")) {
    return {
      status: 403,
      message:
        "Authentication failed with the Gemini API. Please verify your API key in Settings > Secrets.",
    };
  }
  if (lower.includes("resource_exhausted") || lower.includes("429") || lower.includes("quota")) {
    return {
      status: 429,
      message:
        "Gemini API rate limit or quota reached. Please wait a moment and try again, or check your key quota in Settings > Secrets.",
    };
  }
  if (lower.includes("gemini_api_key is missing")) {
    return {
      status: 400,
      message: message,
    };
  }
  return {
    status: 500,
    message: message.length > 260 ? message.slice(0, 260) + "..." : message,
  };
}

function extractDomain(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./i, "");
  } catch {
    return rawUrl;
  }
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function registerSource(
  sourcesMap: Map<string, RawSource>,
  rawUrl: unknown,
  rawTitle?: unknown,
  rawSnippet?: unknown
): RawSource | null {
  if (typeof rawUrl !== "string") return null;
  const cleanedUrl = rawUrl.trim().replace(/[),.;]+$/, "");
  if (!isValidHttpUrl(cleanedUrl)) return null;

  const existing = sourcesMap.get(cleanedUrl);
  if (existing) {
    if (!existing.title && typeof rawTitle === "string" && rawTitle.trim()) {
      existing.title = rawTitle.trim();
    }
    if (!existing.snippet && typeof rawSnippet === "string" && rawSnippet.trim()) {
      existing.snippet = rawSnippet.trim().slice(0, 220);
    }
    return null;
  }

  const domain = extractDomain(cleanedUrl);
  const titleStr =
    typeof rawTitle === "string" && rawTitle.trim() ? rawTitle.trim() : domain;
  const snippetStr =
    typeof rawSnippet === "string" && rawSnippet.trim()
      ? rawSnippet.trim().slice(0, 220)
      : undefined;

  const source: RawSource = {
    index: sourcesMap.size + 1,
    title: titleStr,
    url: cleanedUrl,
    domain,
    snippet: snippetStr,
  };
  sourcesMap.set(cleanedUrl, source);
  return source;
}

function collectSourcesRecursively(
  node: unknown,
  sourcesMap: Map<string, RawSource>,
  newlyAdded: RawSource[],
  depth = 0
): void {
  if (!node || depth > 6) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      collectSourcesRecursively(item, sourcesMap, newlyAdded, depth + 1);
    }
    return;
  }
  if (typeof node !== "object") return;

  const record = node as Record<string, unknown>;
  const candidateUrl = record.url ?? record.uri ?? record.link;
  if (typeof candidateUrl === "string" && isValidHttpUrl(candidateUrl)) {
    const added = registerSource(
      sourcesMap,
      candidateUrl,
      record.title ?? record.name ?? record.source_title,
      record.snippet ?? record.description ?? record.text
    );
    if (added) newlyAdded.push(added);
  }

  for (const key of Object.keys(record)) {
    if (key === "data" || key === "signature") continue;
    const val = record[key];
    if (val && typeof val === "object") {
      collectSourcesRecursively(val, sourcesMap, newlyAdded, depth + 1);
    }
  }
}

function collectSearchQueries(step: Record<string, unknown>): string[] {
  const queries: string[] = [];
  const args = step.arguments;
  if (args && typeof args === "object") {
    const rec = args as Record<string, unknown>;
    if (typeof rec.query === "string" && rec.query.trim()) {
      queries.push(rec.query.trim());
    }
    if (Array.isArray(rec.queries)) {
      for (const q of rec.queries) {
        if (typeof q === "string" && q.trim()) queries.push(q.trim());
      }
    }
  }
  if (Array.isArray(step.queries)) {
    for (const q of step.queries) {
      if (typeof q === "string" && q.trim()) queries.push(q.trim());
    }
  }
  return Array.from(new Set(queries));
}

function collectUrlsFromStep(step: Record<string, unknown>): string[] {
  const urls: string[] = [];
  const args = step.arguments;
  if (args && typeof args === "object") {
    const rec = args as Record<string, unknown>;
    if (typeof rec.url === "string" && isValidHttpUrl(rec.url)) urls.push(rec.url);
    if (Array.isArray(rec.urls)) {
      for (const u of rec.urls) {
        if (typeof u === "string" && isValidHttpUrl(u)) urls.push(u);
      }
    }
  }
  return Array.from(new Set(urls));
}

function extractThoughtSummary(step: Record<string, unknown>): string {
  const summary = step.summary;
  if (Array.isArray(summary)) {
    return summary
      .filter(
        (c): c is { type: string; text?: string } =>
          Boolean(c) && typeof c === "object" && (c as { type?: string }).type === "text"
      )
      .map((c) => c.text || "")
      .join(" ")
      .trim();
  }
  return "";
}

function extractMarkdownLinks(
  markdown: string,
  sourcesMap: Map<string, RawSource>
): RawSource[] {
  const added: RawSource[] = [];
  const mdLinkRegex = /\[([^\]]{2,140})\]\((https?:\/\/[^\s)]+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = mdLinkRegex.exec(markdown)) !== null) {
    const label = match[1].trim();
    const url = match[2].trim();
    const cleanTitle = /^\d+$/.test(label) ? undefined : label;
    const item = registerSource(sourcesMap, url, cleanTitle);
    if (item) added.push(item);
  }
  return added;
}

function buildResearchPrompt(body: ResearchBody): {
  systemInstruction: string;
  userPrompt: string;
} {
  const query = (body.query || "").trim();
  const options = Array.isArray(body.options)
    ? body.options.map((o) => o.trim()).filter(Boolean)
    : [];
  const depth = body.depth === "comprehensive" ? "comprehensive" : "focused";
  const lens = body.lens || "balanced";

  const lensMap: Record<string, string> = {
    balanced: "Balanced across practical trade-offs, cost, evidence quality, and real-world experience.",
    financial: "Financial impact, total cost of ownership, hidden fees, ROI, tax/budget implications, and downside protection.",
    lifestyle: "Day-to-day livability, convenience, stress, time savings, flexibility, and long-term satisfaction.",
    technical: "Technical specifications, performance benchmarks, reliability, architecture, interoperability, and edge cases.",
    "long-term": "Multi-year durability, future-proofing, market trajectory, reversibility, and compounding effects.",
  };

  const depthGuidance =
    depth === "comprehensive"
      ? "Conduct thorough multi-angle web research with concrete figures, recent developments, primary sources, and counter-evidence. Target ~1,200–1,600 words with crisp tables and scannable hierarchy."
      : "Conduct targeted web research focusing on the decisive evidence, numbers, and trade-offs. Target ~650–900 words that get straight to the point.";

  const systemInstruction = `You are a senior research analyst writing an authoritative, objective personal decision brief.
Always use Google Search to gather current, verifiable facts, data points, pricing, benchmarks, and perspectives from multiple reputable sources.
Never fabricate URLs, statistics, or citations. Only cite sources returned by your searches or URL inspections.
Use clean GitHub-flavored Markdown with bracketed numeric citations like [1], [2] that correspond to the numbered list in "## Sources & References", and format each source entry as a Markdown link with full URL so readers can verify every claim.`;

  const optionsBlock =
    options.length >= 2
      ? `\nOptions to explicitly compare side by side:\n${options.map((o, i) => `${i + 1}. ${o}`).join("\n")}\n`
      : options.length === 1
      ? `\nPrimary option under evaluation: ${options[0]} (also compare against the main alternative or status quo if helpful).\n`
      : "";

  const userPrompt = `Research and write a live, fully cited decision brief for the following topic:

"${query}"
${optionsBlock}
Analytical Lens: ${lensMap[lens] || lensMap.balanced}
Depth: ${depthGuidance}

Structure your report with these exact H2 headings:
## Executive Verdict
A crisp, direct bottom-line recommendation or framing of the central trade-off (2–3 sentences). Note who should lean which way.

## Key Takeaways
5–6 concise, evidence-backed numbered takeaways with concrete numbers and inline citations [1].

## Pros & Cons Analysis
Clearly separate **Pros** (advantages) and **Cons** (trade-offs/risks) with inline citations [1]. If multiple options are being compared, organize into one H3 subsection per option.

## Comparison Matrix
Include a clean Markdown comparison table evaluating the key criteria across options (include real figures/ranges where available, avoiding vague checkmarks). If this is a single open-ended question rather than a comparison, compare the major approaches, scenarios, or trade-off dimensions.

## In-Depth Findings
Structured subsections with concrete evidence, caveats, counterarguments, and edge cases.

## Sources & References
A numbered list matching your inline citations:
1. [Exact Source Title](https://full-url) — brief note on what this source supports`;

  return { systemInstruction, userPrompt };
}

function sendSseEvent(res: Response, eventName: string, data: unknown): void {
  if (res.writableEnded || res.destroyed) return;
  res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
}

function buildSynthesisSchema() {
  return {
    type: "object",
    properties: {
      title: {
        type: "string",
        description: "Crisp editorial title for the report (5 to 11 words, title case).",
      },
      verdict: {
        type: "string",
        description: "Concise 2-3 sentence executive bottom line grounded in the report.",
      },
      bestFor: {
        type: "string",
        description: "One short sentence indicating who leans toward the primary choice or how to decide.",
      },
      caveat: {
        type: "string",
        description: "One short sentence noting the biggest unknown, risk, or caveat.",
      },
      takeaways: {
        type: "array",
        description: "4 to 6 decisive key takeaways.",
        items: {
          type: "object",
          properties: {
            text: { type: "string" },
            citations: {
              type: "array",
              items: { type: "number" },
              description: "Source index numbers (1-based) referenced for this point.",
            },
          },
          required: ["text", "citations"],
        },
      },
      prosCons: {
        type: "array",
        description: "1 entry for single-topic reports, or 1 entry per compared option.",
        items: {
          type: "object",
          properties: {
            option: { type: "string" },
            summary: { type: "string" },
            pros: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  text: { type: "string" },
                  citations: { type: "array", items: { type: "number" } },
                },
                required: ["text", "citations"],
              },
            },
            cons: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  text: { type: "string" },
                  citations: { type: "array", items: { type: "number" } },
                },
                required: ["text", "citations"],
              },
            },
          },
          required: ["option", "pros", "cons"],
        },
      },
      comparisonOptions: {
        type: "array",
        items: { type: "string" },
        description: "Column headers for the options being compared (2 to 4 items).",
      },
      comparisonRows: {
        type: "array",
        description: "Structured comparison criteria rows (5 to 8 rows).",
        items: {
          type: "object",
          properties: {
            criterion: { type: "string" },
            priority: {
              type: "string",
              enum: ["high", "medium", "low"],
            },
            values: {
              type: "array",
              description: "Values in the exact same order as comparisonOptions.",
              items: { type: "string" },
            },
            winner: { type: "string" },
            note: { type: "string" },
          },
          required: ["criterion", "priority", "values"],
        },
      },
    },
    required: [
      "title",
      "verdict",
      "takeaways",
      "prosCons",
      "comparisonOptions",
      "comparisonRows",
    ],
  };
}

async function synthesizeStructuredBrief(
  ai: GoogleGenAI,
  query: string,
  options: string[],
  markdown: string,
  sources: RawSource[]
) {
  const sourceDirectory = sources
    .map((s) => `[${s.index}] ${s.title} (${s.domain}) — ${s.url}`)
    .join("\n");

  const prompt = `Extract a crisp, accurate structured research brief from the report below.
Preserve exact figures and nuances from the report—do not invent facts or URLs.
Map citation indices ONLY to valid source numbers from the Source Directory below (1 to ${sources.length}). If no sources exist, use empty arrays [].

Original Question: ${query}
Requested Options: ${options.length > 0 ? options.join(", ") : "None specified"}

Source Directory:
${sourceDirectory || "(No external sources listed)"}

Report Markdown:
${markdown.slice(0, 18000)}`;

  const interaction = await ai.interactions.create({
    model: "gemini-helium",
    input: prompt,
    system_instruction:
      "You extract clean, faithful structured comparison JSON from a researched Markdown report. Keep every bullet crisp and scannable (under 28 words per point). Ensure comparisonRows[].values aligns 1:1 with comparisonOptions.",
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: buildSynthesisSchema(),
    },
    store: false,
  });

  const rawJson = interaction.output_text?.trim();
  if (!rawJson) return null;
  const parsed = JSON.parse(rawJson) as {
    title: string;
    verdict: string;
    bestFor?: string;
    caveat?: string;
    takeaways: Array<{ text: string; citations: number[] }>;
    prosCons: Array<{
      option: string;
      summary?: string;
      pros: Array<{ text: string; citations: number[] }>;
      cons: Array<{ text: string; citations: number[] }>;
    }>;
    comparisonOptions: string[];
    comparisonRows: Array<{
      criterion: string;
      priority: "high" | "medium" | "low";
      values: string[];
      winner?: string;
      note?: string;
    }>;
  };

  const validSourceMax = sources.length;
  const filterCitations = (arr: number[] | undefined) =>
    Array.isArray(arr)
      ? Array.from(
          new Set(
            arr
              .map((n) => Math.round(Number(n)))
              .filter((n) => Number.isFinite(n) && n >= 1 && n <= validSourceMax)
          )
        )
      : [];

  const comparisonOptions = Array.isArray(parsed.comparisonOptions)
    ? parsed.comparisonOptions.filter(Boolean)
    : [];

  const normalizedRows = Array.isArray(parsed.comparisonRows)
    ? parsed.comparisonRows.map((row) => {
        const valueMap: Record<string, string> = {};
        comparisonOptions.forEach((opt, idx) => {
          valueMap[opt] = Array.isArray(row.values) && row.values[idx] ? row.values[idx] : "—";
        });
        return {
          criterion: row.criterion,
          priority:
            row.priority === "high" || row.priority === "low" ? row.priority : "medium",
          values: valueMap,
          winner: row.winner || undefined,
          note: row.note || undefined,
        };
      })
    : [];

  return {
    title: parsed.title || query.slice(0, 72),
    verdict: parsed.verdict || "",
    bestFor: parsed.bestFor || undefined,
    caveat: parsed.caveat || undefined,
    takeaways: (parsed.takeaways || []).map((t) => ({
      text: t.text,
      citations: filterCitations(t.citations),
    })),
    prosCons: (parsed.prosCons || []).map((group) => ({
      option: group.option,
      summary: group.summary || undefined,
      pros: (group.pros || []).map((p) => ({
        text: p.text,
        citations: filterCitations(p.citations),
      })),
      cons: (group.cons || []).map((c) => ({
        text: c.text,
        citations: filterCitations(c.citations),
      })),
    })),
    comparisonOptions,
    comparisonRows: normalizedRows,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post("/api/research/stream", async (req: Request, res: Response) => {
    const body = (req.body || {}) as ResearchBody;
    const query = typeof body.query === "string" ? body.query.trim() : "";

    if (!query) {
      res.status(400).json({ error: "Please enter a decision or research topic." });
      return;
    }

    let ai: GoogleGenAI;
    try {
      ai = getAiClient();
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
      return;
    }

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    let closed = false;
    req.on("close", () => {
      closed = true;
    });

    const sourcesMap = new Map<string, RawSource>();
    const seenQueries = new Set<string>();
    const seenUrls = new Set<string>();
    const seenThoughts = new Set<string>();
    let interactionId: string | undefined;
    let fullMarkdown = "";

    const emitNewSources = (added: RawSource[]) => {
      if (added.length > 0 && !closed) {
        sendSseEvent(res, "sources", { sources: added });
      }
    };

    const inspectStep = (stepRaw: unknown) => {
      if (!stepRaw || typeof stepRaw !== "object") return;
      const step = stepRaw as Record<string, unknown>;
      const stepType = String(step.type || "");

      if (stepType === "google_search_call") {
        const queries = collectSearchQueries(step);
        for (const q of queries) {
          if (!seenQueries.has(q)) {
            seenQueries.add(q);
            sendSseEvent(res, "activity", {
              kind: "search",
              label: "Searched the web",
              detail: q,
            });
          }
        }
      } else if (stepType === "google_search_result") {
        const added: RawSource[] = [];
        collectSourcesRecursively(step.result ?? step.results ?? step, sourcesMap, added);
        emitNewSources(added);
      } else if (stepType === "url_context_call") {
        const urls = collectUrlsFromStep(step);
        for (const u of urls) {
          if (!seenUrls.has(u)) {
            seenUrls.add(u);
            sendSseEvent(res, "activity", {
              kind: "url",
              label: "Inspected page",
              detail: extractDomain(u),
            });
          }
        }
      } else if (stepType === "url_context_result") {
        const added: RawSource[] = [];
        collectSourcesRecursively(step.result ?? step, sourcesMap, added);
        emitNewSources(added);
      } else if (stepType === "thought") {
        const thought = extractThoughtSummary(step);
        if (thought && !seenThoughts.has(thought)) {
          seenThoughts.add(thought);
          sendSseEvent(res, "activity", {
            kind: "thought",
            label: "Reasoning",
            detail: thought.length > 260 ? thought.slice(0, 260) + "…" : thought,
          });
        }
      }
    };

    try {
      const options = Array.isArray(body.options)
        ? body.options.map((o) => String(o).trim()).filter(Boolean)
        : [];
      const { systemInstruction, userPrompt } = buildResearchPrompt({
        query,
        options,
        depth: body.depth,
        lens: body.lens,
      });

      sendSseEvent(res, "activity", {
        kind: "status",
        label: "Initiating live web research",
        detail: options.length >= 2 ? `Comparing ${options.join(" vs. ")}` : query,
      });

      const stream = await ai.interactions.create({
        model: "gemini-helium",
        input: userPrompt,
        system_instruction: systemInstruction,
        tools: [{ type: "google_search" }, { type: "url_context" }],
        stream: true,
        store: true,
      });

      let currentThoughtBuffer = "";

      for await (const rawEvent of stream) {
        if (closed) break;
        const event = rawEvent as unknown as Record<string, unknown>;
        const eventType = String(event.event_type || event.type || "");

        if (eventType === "interaction.created") {
          const inter = event.interaction as Record<string, unknown> | undefined;
          if (inter && typeof inter.id === "string") {
            interactionId = inter.id;
            sendSseEvent(res, "meta", { interactionId });
          }
        } else if (eventType === "step.start" || eventType === "step.stop") {
          if (event.step) inspectStep(event.step);
          if (eventType === "step.stop" && currentThoughtBuffer.trim()) {
            const cleaned = currentThoughtBuffer.trim();
            if (!seenThoughts.has(cleaned)) {
              seenThoughts.add(cleaned);
              sendSseEvent(res, "activity", {
                kind: "thought",
                label: "Reasoning",
                detail: cleaned.length > 260 ? cleaned.slice(0, 260) + "…" : cleaned,
              });
            }
            currentThoughtBuffer = "";
          }
        } else if (eventType === "step.delta") {
          const delta = event.delta as Record<string, unknown> | undefined;
          if (!delta) continue;
          const deltaType = String(delta.type || "");
          if (deltaType === "text" && typeof delta.text === "string") {
            fullMarkdown += delta.text;
            sendSseEvent(res, "delta", { text: delta.text });
          } else if (deltaType === "thought" && typeof delta.text === "string") {
            currentThoughtBuffer += delta.text;
          } else {
            const added: RawSource[] = [];
            collectSourcesRecursively(delta, sourcesMap, added);
            emitNewSources(added);
          }
        } else if (eventType === "interaction.completed") {
          const inter = event.interaction as Record<string, unknown> | undefined;
          if (inter) {
            if (typeof inter.id === "string" && !interactionId) {
              interactionId = inter.id;
              sendSseEvent(res, "meta", { interactionId });
            }
            if (Array.isArray(inter.steps)) {
              for (const step of inter.steps) {
                inspectStep(step);
              }
              if (!fullMarkdown.trim()) {
                for (const step of inter.steps) {
                  if (step && typeof step === "object") {
                    const s = step as Record<string, unknown>;
                    if (s.type === "model_output" && Array.isArray(s.content)) {
                      for (const c of s.content) {
                        if (
                          c &&
                          typeof c === "object" &&
                          (c as { type?: string }).type === "text" &&
                          typeof (c as { text?: string }).text === "string"
                        ) {
                          const txt = (c as { text: string }).text;
                          fullMarkdown += txt;
                          sendSseEvent(res, "delta", { text: txt });
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }

      if (closed) {
        res.end();
        return;
      }

      // Also capture any explicitly linked URLs inside the generated Markdown report
      const mdSources = extractMarkdownLinks(fullMarkdown, sourcesMap);
      emitNewSources(mdSources);

      const allSources = Array.from(sourcesMap.values());

      sendSseEvent(res, "phase", { phase: "synthesizing" });
      sendSseEvent(res, "activity", {
        kind: "status",
        label: "Structuring brief",
        detail: "Organizing pros, cons, comparison matrix, and takeaways",
      });

      let synthesis = null;
      if (fullMarkdown.trim().length > 40) {
        try {
          synthesis = await synthesizeStructuredBrief(
            ai,
            query,
            options,
            fullMarkdown,
            allSources
          );
        } catch (synthErr) {
          console.error("Structured synthesis warning:", synthErr);
        }
      }

      sendSseEvent(res, "complete", {
        interactionId,
        sources: allSources,
        synthesis,
      });
      res.end();
    } catch (err) {
      console.error("Research stream error:", err);
      const formatted = formatApiError(err);
      sendSseEvent(res, "error", { message: formatted.message });
      res.end();
    }
  });

  app.post("/api/research/followup", async (req: Request, res: Response) => {
    const body = (req.body || {}) as FollowUpBody;
    const question = typeof body.question === "string" ? body.question.trim() : "";

    if (!question) {
      res.status(400).json({ error: "Please enter a follow-up question." });
      return;
    }

    let ai: GoogleGenAI;
    try {
      ai = getAiClient();
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
      return;
    }

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    let closed = false;
    req.on("close", () => {
      closed = true;
    });

    const sourcesMap = new Map<string, RawSource>();
    let fullText = "";

    try {
      const contextPrefix =
        !body.previousInteractionId && body.reportSummary
          ? `Context from the report "${body.reportTitle || "Research Brief"}":\n${body.reportSummary}\n\nFollow-up question: ${question}`
          : question;

      const stream = await ai.interactions.create({
        model: "gemini-helium",
        input: contextPrefix,
        system_instruction:
          "Answer the follow-up question concisely and objectively with concrete evidence. Search the web if new facts or verification are needed, and include clickable Markdown links for any cited sources.",
        tools: [{ type: "google_search" }],
        previous_interaction_id: body.previousInteractionId || undefined,
        stream: true,
        store: true,
      });

      let newInteractionId: string | undefined;

      for await (const rawEvent of stream) {
        if (closed) break;
        const event = rawEvent as unknown as Record<string, unknown>;
        const eventType = String(event.event_type || event.type || "");

        if (eventType === "interaction.created") {
          const inter = event.interaction as Record<string, unknown> | undefined;
          if (inter && typeof inter.id === "string") {
            newInteractionId = inter.id;
          }
        } else if (eventType === "step.delta") {
          const delta = event.delta as Record<string, unknown> | undefined;
          if (delta?.type === "text" && typeof delta.text === "string") {
            fullText += delta.text;
            sendSseEvent(res, "delta", { text: delta.text });
          }
        } else if (eventType === "step.stop" || eventType === "interaction.completed") {
          const added: RawSource[] = [];
          collectSourcesRecursively(event.step ?? event.interaction, sourcesMap, added);
          if (added.length > 0) {
            sendSseEvent(res, "sources", { sources: added });
          }
        }
      }

      if (!closed) {
        const mdSources = extractMarkdownLinks(fullText, sourcesMap);
        if (mdSources.length > 0) {
          sendSseEvent(res, "sources", { sources: mdSources });
        }
        sendSseEvent(res, "complete", {
          interactionId: newInteractionId,
          sources: Array.from(sourcesMap.values()),
        });
        res.end();
      }
    } catch (err) {
      console.error("Follow-up stream error:", err);
      const formatted = formatApiError(err);
      sendSseEvent(res, "error", { message: formatted.message });
      res.end();
    }
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, "index.html");
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send("Build artifacts not found.");
      }
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Dossier server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
