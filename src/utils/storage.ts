import type { ResearchBrief, ResearchDepth, ResearchLens } from '../types/research';

const STORAGE_KEY = 'dossier_research_briefs_v1';

export interface ResearchStarter {
  id: string;
  category: string;
  title: string;
  query: string;
  options: string[];
  depth: ResearchDepth;
  lens: ResearchLens;
}

export const RESEARCH_STARTERS: ResearchStarter[] = [
  {
    id: 'relocation',
    category: 'Life & Relocation',
    title: 'Lisbon vs. Amsterdam for remote work',
    query:
      'Compare relocating to Lisbon vs. Amsterdam for a remote software engineer in 2026, covering taxes, cost of living, housing availability, visa pathways, healthcare, and daily quality of life.',
    options: ['Lisbon', 'Amsterdam'],
    depth: 'comprehensive',
    lens: 'lifestyle',
  },
  {
    id: 'housing',
    category: 'Personal Finance',
    title: 'Buy vs. rent a home in Seattle',
    query:
      'Evaluate buying a median-priced home versus continuing to rent and investing the down payment in Seattle in 2026, including mortgage rates, property taxes, maintenance, and 7-year break-even math.',
    options: ['Buy in Seattle', 'Rent & Invest'],
    depth: 'comprehensive',
    lens: 'financial',
  },
  {
    id: 'vehicle',
    category: 'Major Purchase',
    title: 'Full EV vs. plug-in hybrid SUV',
    query:
      'Compare buying a battery electric SUV versus a plug-in hybrid SUV in 2026 for a household doing mostly daily city driving with four road trips per year.',
    options: ['Battery Electric SUV', 'Plug-in Hybrid SUV'],
    depth: 'focused',
    lens: 'balanced',
  },
  {
    id: 'workstation',
    category: 'Hardware & Setup',
    title: 'Mac Studio vs. custom Linux workstation',
    query:
      'Compare an Apple Mac Studio against a similarly priced custom Linux desktop workstation for local software development, video editing, noise level, power draw, and upgradeability.',
    options: ['Mac Studio', 'Custom Linux Workstation'],
    depth: 'focused',
    lens: 'technical',
  },
];

export function loadBriefs(): ResearchBrief[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as ResearchBrief[];
  } catch {
    return [];
  }
}

export function saveBriefs(briefs: ResearchBrief[]): void {
  try {
    const sanitized = briefs.map((b) =>
      b.status === 'streaming' || b.status === 'synthesizing'
        ? { ...b, status: 'completed' as const }
        : b
    );
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized.slice(0, 40)));
  } catch {
    // Storage quota full or disabled; keep working in memory
  }
}

export function formatShortDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function buildMarkdownExport(brief: ResearchBrief): string {
  const lines: string[] = [];
  lines.push(`# ${brief.title}`);
  lines.push('');
  lines.push(
    `*Query:* ${brief.query}  \n*Date:* ${formatShortDate(brief.createdAt)} · *Lens:* ${brief.lens} · *Depth:* ${brief.depth} · *Sources:* ${brief.sources.length}`
  );
  lines.push('');

  if (brief.synthesis?.verdict) {
    lines.push('## Executive Verdict');
    lines.push('');
    lines.push(brief.synthesis.verdict);
    lines.push('');
  }

  lines.push(brief.markdown.trim());
  lines.push('');

  if (brief.sources.length > 0 && !brief.markdown.includes('## Sources')) {
    lines.push('## Cited Sources');
    lines.push('');
    for (const s of brief.sources) {
      lines.push(`${s.index}. [${s.title}](${s.url}) — ${s.domain}`);
    }
    lines.push('');
  }

  if (brief.followUps.length > 0) {
    lines.push('## Follow-Up Notes');
    lines.push('');
    for (const fu of brief.followUps) {
      lines.push(`### Q: ${fu.question}`);
      lines.push('');
      lines.push(fu.answerMarkdown.trim());
      lines.push('');
    }
  }

  return lines.join('\n');
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'dossier-brief';
}
