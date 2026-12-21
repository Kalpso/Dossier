import { useState, isValidElement, cloneElement } from 'react';
import type { ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  Bookmark,
  Check,
  Copy,
  Download,
  Loader2,
  Printer,
  Send,
  StopCircle,
  Trash2,
} from 'lucide-react';
import type { CitedPoint, ResearchBrief, ResearchSource } from '../types/research';
import {
  buildMarkdownExport,
  downloadTextFile,
  formatShortDate,
  slugify,
} from '../utils/storage';
import { CitationBadge } from './CitationBadge';
import { MarginRail } from './MarginRail';

interface ReportViewProps {
  brief: ResearchBrief;
  onTogglePin: (id: string) => void;
  onDelete: (id: string) => void;
  onStopStream: () => void;
  onAskFollowUp: (briefId: string, question: string) => void;
  onStartNew: () => void;
}

function renderInlineCitations(
  children: ReactNode,
  sources: ResearchSource[],
  onSelectSource: (index: number) => void
): ReactNode {
  if (typeof children === 'string') {
    const parts = children.split(/(\[\d+(?:\s*,\s*\d+)*\])/g);
    if (parts.length === 1) return children;
    return parts.map((part, idx) => {
      const match = part.match(/^\[(\d+(?:\s*,\s*\d+)*)\]$/);
      if (!match) return part;
      const nums = match[1]
        .split(',')
        .map((n) => parseInt(n.trim(), 10))
        .filter((n) => Number.isFinite(n) && n >= 1 && n <= sources.length);
      if (nums.length === 0) return part;
      return (
        <span key={`cite-group-${idx}`}>
          {nums.map((num) => {
            const src = sources.find((s) => s.index === num);
            return (
              <CitationBadge
                key={`cite-${idx}-${num}`}
                index={num}
                title={src?.title}
                onSelect={onSelectSource}
              />
            );
          })}
        </span>
      );
    });
  }
  if (Array.isArray(children)) {
    return children.map((child, idx) => {
      if (typeof child === 'string') {
        return (
          <span key={`txt-${idx}`}>
            {renderInlineCitations(child, sources, onSelectSource)}
          </span>
        );
      }
      if (isValidElement<{ children?: ReactNode }>(child) && child.props.children) {
        return cloneElement(child, {
          key: child.key ?? `el-${idx}`,
          children: renderInlineCitations(
            child.props.children,
            sources,
            onSelectSource
          ),
        });
      }
      return child;
    });
  }
  return children;
}

function PointCitations({
  point,
  sources,
  onSelect,
}: {
  point: CitedPoint;
  sources: ResearchSource[];
  onSelect: (index: number) => void;
}) {
  return (
    <span>
      {point.text}
      {point.citations.map((num) => {
        const src = sources.find((s) => s.index === num);
        return (
          <CitationBadge
            key={`pt-c-${num}`}
            index={num}
            title={src?.title}
            onSelect={onSelect}
          />
        );
      })}
    </span>
  );
}

export function ReportView({
  brief,
  onTogglePin,
  onDelete,
  onStopStream,
  onAskFollowUp,
  onStartNew,
}: ReportViewProps) {
  const [railTab, setRailTab] = useState<'sources' | 'activity'>('sources');
  const [highlightedSource, setHighlightedSource] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [selectedProsConsIdx, setSelectedProsConsIdx] = useState(0);
  const [followUpText, setFollowUpText] = useState('');

  const isLive = brief.status === 'streaming' || brief.status === 'synthesizing';
  const searchCount = brief.activity.filter((a) => a.kind === 'search').length;
  const activeFollowUp = brief.followUps.some((f) => f.isStreaming);

  const handleSelectSource = (index: number) => {
    setRailTab('sources');
    setHighlightedSource(index);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildMarkdownExport(brief));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleExport = () => {
    const md = buildMarkdownExport(brief);
    downloadTextFile(`${slugify(brief.title)}.md`, md);
  };

  const handleFollowUpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = followUpText.trim();
    if (!trimmed || isLive || activeFollowUp) return;
    onAskFollowUp(brief.id, trimmed);
    setFollowUpText('');
  };

  const prosConsGroups = brief.synthesis?.prosCons || [];
  const safeGroupIdx =
    selectedProsConsIdx < prosConsGroups.length ? selectedProsConsIdx : 0;
  const currentProsCons = prosConsGroups[safeGroupIdx];

  const markdownComponents = {
    p: ({ children }: { children?: ReactNode }) => (
      <p>{renderInlineCitations(children, brief.sources, handleSelectSource)}</p>
    ),
    li: ({ children }: { children?: ReactNode }) => (
      <li>{renderInlineCitations(children, brief.sources, handleSelectSource)}</li>
    ),
    td: ({ children }: { children?: ReactNode }) => (
      <td>{renderInlineCitations(children, brief.sources, handleSelectSource)}</td>
    ),
    a: ({ href, children }: { href?: string; children?: ReactNode }) => (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    ),
  };

  return (
    <main className="mx-auto max-w-[1380px] px-5 sm:px-8 py-8 lg:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Main Editorial Report Canvas (70%) */}
        <article className="lg:col-span-8 print-full min-w-0">
          {/* Top Metadata & Actions */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E4DFD3]">
            <p className="text-xs text-[#78716C] tabular-nums">
              <span>{formatShortDate(brief.createdAt)}</span>
              <span aria-hidden="true" className="mx-1.5">·</span>
              <span className="capitalize">{brief.depth}</span>
              <span aria-hidden="true" className="mx-1.5">·</span>
              <span className="capitalize">{brief.lens} lens</span>
              <span aria-hidden="true" className="mx-1.5">·</span>
              <span>{brief.sources.length} sources</span>
            </p>

            <div className="no-print flex flex-wrap items-center gap-1.5">
              {isLive && (
                <button
                  type="button"
                  onClick={onStopStream}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#CFC8B8] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#9A3412] hover:bg-[#FDF3EF] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <StopCircle className="h-3.5 w-3.5" />
                  Stop
                </button>
              )}
              <button
                type="button"
                onClick={() => onTogglePin(brief.id)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  brief.pinned
                    ? 'border-[#1E3A8A]/40 bg-[#EFF3FA] text-[#1E3A8A]'
                    : 'border-[#E4DFD3] bg-[#FFFFFF] text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <Bookmark
                  className={`h-3.5 w-3.5 ${brief.pinned ? 'fill-current' : ''}`}
                />
                {brief.pinned ? 'Saved' : 'Save'}
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E4DFD3] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] cursor-pointer whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#14532D]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleExport}
                disabled={!brief.markdown.trim()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E4DFD3] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                Export
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E4DFD3] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
              <button
                type="button"
                onClick={() => onDelete(brief.id)}
                aria-label="Delete brief"
                className="inline-flex items-center justify-center rounded-md border border-[#E4DFD3] bg-[#FFFFFF] p-1.5 text-[#78716C] hover:text-[#9A3412] hover:border-[#9A3412]/30 cursor-pointer shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Report Headline & Original Question */}
          <header className="mt-6 mb-7">
            <h1 className="font-serif text-[clamp(1.85rem,3vw,2.6rem)] font-medium leading-[1.15] tracking-[-0.02em] text-[#1C1917]">
              {brief.title}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#57534E] max-w-[66ch]">
              {brief.query}
            </p>
            {brief.options.length > 0 && (
              <p className="mt-2.5 text-xs text-[#78716C]">
                Comparing: <span className="font-medium text-[#1C1917]">{brief.options.join(' · ')}</span>
              </p>
            )}
          </header>

          {/* Live Progress Strip (strictly while active) */}
          {isLive && (
            <div className="no-print mb-7 rounded-lg border border-[#1E3A8A]/20 bg-[#EFF3FA] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Loader2 className="h-4 w-4 text-[#1E3A8A] animate-spin shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#1E3A8A]">
                    {brief.status === 'synthesizing'
                      ? 'Structuring pros, cons, comparison matrix, and takeaways…'
                      : 'Researching live web sources and streaming findings…'}
                  </p>
                  <p className="text-[11px] text-[#3B528C] tabular-nums mt-0.5">
                    {searchCount} {searchCount === 1 ? 'search query' : 'search queries'} run
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    {brief.sources.length} {brief.sources.length === 1 ? 'source' : 'sources'} found
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRailTab('activity')}
                className="text-xs font-medium text-[#1E3A8A] underline underline-offset-2 cursor-pointer whitespace-nowrap shrink-0"
              >
                View activity
              </button>
            </div>
          )}

          {/* Error Banner */}
          {brief.status === 'error' && (
            <div
              role="alert"
              className="mb-7 rounded-lg border border-[#9A3412]/30 bg-[#FDF3EF] p-5"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-[#9A3412] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-[#9A3412]">
                    Unable to complete research
                  </h2>
                  <p className="mt-1 text-sm text-[#7C2D12] leading-relaxed">
                    {brief.errorMessage || 'An unexpected error occurred while running web research.'}
                  </p>
                  <button
                    type="button"
                    onClick={onStartNew}
                    className="mt-3 rounded-md bg-[#9A3412] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7C2D12] cursor-pointer"
                  >
                    Return to New Brief
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Structured Executive Verdict */}
          {brief.synthesis?.verdict && (
            <section className="mb-9 border-t border-b border-[#CFC8B8] bg-[#F6F3EC] px-6 py-5">
              <p className="text-xs font-semibold text-[#1E3A8A] mb-2">
                Executive Verdict
              </p>
              <p className="font-serif text-[1.2rem] leading-[1.5] text-[#1C1917]">
                {brief.synthesis.verdict}
              </p>
              {(brief.synthesis.bestFor || brief.synthesis.caveat) && (
                <div className="mt-4 pt-3.5 border-t border-[#E4DFD3] grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs leading-relaxed">
                  {brief.synthesis.bestFor && (
                    <div>
                      <span className="font-semibold text-[#14532D] block mb-0.5">
                        Best suited for
                      </span>
                      <span className="text-[#44403C]">{brief.synthesis.bestFor}</span>
                    </div>
                  )}
                  {brief.synthesis.caveat && (
                    <div>
                      <span className="font-semibold text-[#9A3412] block mb-0.5">
                        Key caveat
                      </span>
                      <span className="text-[#44403C]">{brief.synthesis.caveat}</span>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Structured Key Takeaways */}
          {brief.synthesis && brief.synthesis.takeaways.length > 0 && (
            <section className="mb-10">
              <h2 className="font-serif text-2xl font-medium text-[#1C1917] pb-2.5 border-b border-[#E4DFD3] mb-5">
                Key Takeaways
              </h2>
              <ol className="space-y-3.5">
                {brief.synthesis.takeaways.map((item, idx) => (
                  <li key={`takeaway-${idx}`} className="flex items-start gap-3.5">
                    <span className="font-mono text-xs font-medium text-[#78716C] tabular-nums pt-1 shrink-0 w-6">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <p className="text-[15px] leading-relaxed text-[#292524]">
                      <PointCitations
                        point={item}
                        sources={brief.sources}
                        onSelect={handleSelectSource}
                      />
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {/* Structured Pros & Cons */}
          {currentProsCons && (
            <section className="mb-10">
              <div className="flex flex-wrap items-end justify-between gap-3 pb-2.5 border-b border-[#E4DFD3] mb-5">
                <h2 className="font-serif text-2xl font-medium text-[#1C1917]">
                  Pros &amp; Cons
                </h2>

                {prosConsGroups.length > 1 && (
                  <div
                    role="tablist"
                    aria-label="Option pros and cons"
                    className="inline-flex rounded-md bg-[#F3F0EA] p-0.5 border border-[#E4DFD3]"
                  >
                    {prosConsGroups.map((grp, idx) => (
                      <button
                        key={`${grp.option}-${idx}`}
                        role="tab"
                        type="button"
                        aria-selected={safeGroupIdx === idx}
                        onClick={() => setSelectedProsConsIdx(idx)}
                        className={`rounded-[5px] px-3 py-1 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                          safeGroupIdx === idx
                            ? 'bg-[#FFFFFF] text-[#1C1917] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                            : 'text-[#57534E] hover:text-[#1C1917]'
                        }`}
                      >
                        {grp.option}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {currentProsCons.summary && (
                <p className="text-sm text-[#57534E] mb-4 max-w-[66ch]">
                  {currentProsCons.summary}
                </p>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="rounded-lg border border-[#14532D]/20 bg-[#F0F7F2]/65 p-5">
                  <h3 className="text-xs font-semibold text-[#14532D] flex items-center gap-1.5 mb-3.5">
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    Advantages
                  </h3>
                  <ul className="space-y-2.5 text-sm leading-relaxed text-[#1C1917]">
                    {currentProsCons.pros.map((pro, idx) => (
                      <li key={`pro-${idx}`} className="flex items-start gap-2">
                        <span
                          aria-hidden="true"
                          className="text-[#14532D] font-semibold mt-0.5 shrink-0"
                        >
                          +
                        </span>
                        <PointCitations
                          point={pro}
                          sources={brief.sources}
                          onSelect={handleSelectSource}
                        />
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-[#9A3412]/20 bg-[#FDF3EF]/65 p-5">
                  <h3 className="text-xs font-semibold text-[#9A3412] flex items-center gap-1.5 mb-3.5">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    Trade-offs
                  </h3>
                  <ul className="space-y-2.5 text-sm leading-relaxed text-[#1C1917]">
                    {currentProsCons.cons.map((con, idx) => (
                      <li key={`con-${idx}`} className="flex items-start gap-2">
                        <span
                          aria-hidden="true"
                          className="text-[#9A3412] font-semibold mt-0.5 shrink-0"
                        >
                          −
                        </span>
                        <PointCitations
                          point={con}
                          sources={brief.sources}
                          onSelect={handleSelectSource}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          )}

          {/* Structured Comparison Matrix */}
          {brief.synthesis &&
            brief.synthesis.comparisonOptions.length > 0 &&
            brief.synthesis.comparisonRows.length > 0 && (
              <section className="mb-10">
                <h2 className="font-serif text-2xl font-medium text-[#1C1917] pb-2.5 border-b border-[#E4DFD3] mb-5">
                  Comparison Matrix
                </h2>
                <div className="overflow-x-auto rounded-lg border border-[#E4DFD3] bg-[#FFFFFF]">
                  <table className="w-full text-left border-collapse text-sm tabular-nums">
                    <thead>
                      <tr className="bg-[#F3F0EA] border-b border-[#CFC8B8]">
                        <th className="py-3 px-4 text-xs font-semibold text-[#1C1917] whitespace-nowrap">
                          Criterion
                        </th>
                        {brief.synthesis.comparisonOptions.map((opt) => (
                          <th
                            key={opt}
                            className="py-3 px-4 text-xs font-semibold text-[#1C1917] whitespace-nowrap"
                          >
                            {opt}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4DFD3]">
                      {brief.synthesis.comparisonRows.map((row, rIdx) => (
                        <tr
                          key={`${row.criterion}-${rIdx}`}
                          className="hover:bg-[#F9F7F3] transition-colors"
                        >
                          <td className="py-3.5 px-4 align-top">
                            <p className="font-medium text-[#1C1917]">
                              {row.criterion}
                            </p>
                            <p className="text-[11px] text-[#78716C] mt-0.5 capitalize">
                              {row.priority} weight
                            </p>
                          </td>
                          {brief.synthesis!.comparisonOptions.map((opt) => {
                            const isWinner =
                              row.winner &&
                              row.winner.toLowerCase().includes(opt.toLowerCase());
                            return (
                              <td
                                key={`${rIdx}-${opt}`}
                                className={`py-3.5 px-4 align-top leading-relaxed ${
                                  isWinner
                                    ? 'text-[#14532D] font-medium bg-[#F0F7F2]/40'
                                    : 'text-[#44403C]'
                                }`}
                              >
                                {row.values[opt] || '—'}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

          {/* Full Live-Streamed Cited Report */}
          <section className="pt-2">
            <h2 className="font-serif text-2xl font-medium text-[#1C1917] pb-2.5 border-b border-[#E4DFD3] mb-6">
              Full Research Report
            </h2>

            {brief.markdown ? (
              <div className="dossier-prose">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={markdownComponents}
                >
                  {brief.markdown}
                </ReactMarkdown>
              </div>
            ) : isLive ? (
              <div className="space-y-4 py-4">
                <div className="h-4 w-3/4 rounded bg-[#EFEBE3] animate-pulse" />
                <div className="h-4 w-full rounded bg-[#EFEBE3] animate-pulse" />
                <div className="h-4 w-5/6 rounded bg-[#EFEBE3] animate-pulse" />
                <div className="h-4 w-2/3 rounded bg-[#EFEBE3] animate-pulse" />
              </div>
            ) : (
              <p className="text-sm text-[#78716C]">
                No report body was returned.
              </p>
            )}
          </section>

          {/* Follow-Up Questions Thread */}
          {brief.status === 'completed' && (
            <section className="no-print mt-12 pt-8 border-t border-[#E4DFD3]">
              <h2 className="font-serif text-xl font-medium text-[#1C1917] mb-1.5">
                Follow-Up Research
              </h2>
              <p className="text-xs text-[#78716C] mb-5">
                Ask to drill into a trade-off, stress-test an assumption, or verify a specific figure.
              </p>

              {brief.followUps.length > 0 && (
                <div className="space-y-5 mb-6">
                  {brief.followUps.map((fu) => (
                    <div
                      key={fu.id}
                      className="rounded-lg border border-[#E4DFD3] bg-[#FFFFFF] p-5"
                    >
                      <p className="text-sm font-semibold text-[#1C1917] mb-3 pb-2.5 border-b border-[#EEEAE0]">
                        {fu.question}
                      </p>
                      <div className="dossier-prose text-sm">
                        {fu.answerMarkdown ? (
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={markdownComponents}
                          >
                            {fu.answerMarkdown}
                          </ReactMarkdown>
                        ) : (
                          <span className="inline-flex items-center gap-2 text-xs text-[#57534E]">
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1E3A8A]" />
                            Checking live sources…
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleFollowUpSubmit} className="flex gap-2.5">
                <input
                  type="text"
                  value={followUpText}
                  onChange={(e) => setFollowUpText(e.target.value)}
                  placeholder="Ask a follow-up question about this decision…"
                  disabled={activeFollowUp}
                  className="flex-1 min-w-0 rounded-md border border-[#E4DFD3] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E3A8A] focus:outline-none disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={!followUpText.trim() || activeFollowUp}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#1C1917] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E3A8A] disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <Send className="h-3.5 w-3.5" />
                  Ask
                </button>
              </form>
            </section>
          )}
        </article>

        {/* Right Sticky Margin Rail (30%) */}
        <div className="lg:col-span-4">
          <MarginRail
            sources={brief.sources}
            activity={brief.activity}
            activeTab={railTab}
            onTabChange={setRailTab}
            highlightedSourceIndex={highlightedSource}
            onClearHighlight={() => setHighlightedSource(null)}
            isLive={isLive}
          />
        </div>
      </div>
    </main>
  );
}
