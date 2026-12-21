import { useMemo, useState } from 'react';
import { Bookmark, FileText, Search, Trash2 } from 'lucide-react';
import type { ResearchBrief } from '../types/research';
import { formatShortDate } from '../utils/storage';

interface LibraryViewProps {
  briefs: ResearchBrief[];
  onOpenBrief: (id: string) => void;
  onTogglePin: (id: string) => void;
  onDeleteBrief: (id: string) => void;
  onStartNew: () => void;
}

type LibraryFilter = 'all' | 'pinned' | 'comparisons';

export function LibraryView({
  briefs,
  onOpenBrief,
  onTogglePin,
  onDeleteBrief,
  onStartNew,
}: LibraryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<LibraryFilter>('all');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return briefs.filter((brief) => {
      if (filter === 'pinned' && !brief.pinned) return false;
      if (filter === 'comparisons' && brief.options.length < 2) return false;
      if (!q) return true;
      return (
        brief.title.toLowerCase().includes(q) ||
        brief.query.toLowerCase().includes(q) ||
        brief.options.some((o) => o.toLowerCase().includes(q))
      );
    });
  }, [briefs, searchQuery, filter]);

  return (
    <main className="mx-auto max-w-[1160px] px-5 sm:px-8 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E4DFD3]">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#1C1917]">
            Research Library
          </h1>
          <p className="mt-1.5 text-sm text-[#57534E]">
            Saved briefs stay in your browser so you can revisit citations and comparisons anytime.
          </p>
        </div>
        <span className="text-xs text-[#78716C] tabular-nums">
          {briefs.length} {briefs.length === 1 ? 'brief' : 'briefs'} stored locally
        </span>
      </div>

      {/* Controls */}
      <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Filter library"
          className="inline-flex rounded-md bg-[#F3F0EA] p-0.5 border border-[#E4DFD3] self-start"
        >
          {(
            [
              { id: 'all', label: 'All Briefs' },
              { id: 'pinned', label: 'Saved' },
              { id: 'comparisons', label: 'Comparisons' },
            ] as Array<{ id: LibraryFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-[5px] px-3.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                filter === tab.id
                  ? 'bg-[#FFFFFF] text-[#1C1917] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="h-3.5 w-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search titles or topics…"
            className="w-full rounded-md border border-[#E4DFD3] bg-[#FFFFFF] pl-9 pr-3 py-2 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E3A8A] focus:outline-none"
          />
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="mt-10 rounded-lg border border-[#E4DFD3] bg-[#FFFFFF] py-16 px-6 text-center">
          <FileText className="h-8 w-8 text-[#A8A29E] mx-auto mb-3" />
          <h2 className="font-serif text-xl font-medium text-[#1C1917]">
            {briefs.length === 0 ? 'No saved briefs yet' : 'No matching briefs'}
          </h2>
          <p className="mt-1.5 text-sm text-[#57534E] max-w-md mx-auto">
            {briefs.length === 0
              ? 'Run your first web research brief to build a personal library of cited decisions and comparisons.'
              : 'Try adjusting your search query or switching the active filter.'}
          </p>
          {briefs.length === 0 && (
            <button
              type="button"
              onClick={onStartNew}
              className="mt-5 rounded-md bg-[#1E3A8A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#172B6B] cursor-pointer"
            >
              Start First Brief
            </button>
          )}
        </div>
      ) : (
        <div className="mt-6 divide-y divide-[#E4DFD3] border-t border-b border-[#E4DFD3]">
          {filtered.map((brief) => (
            <div
              key={brief.id}
              className="py-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-[#F5F2EB]/70 px-3 -mx-3 rounded transition-colors"
            >
              <button
                type="button"
                onClick={() => onOpenBrief(brief.id)}
                className="text-left min-w-0 flex-1 cursor-pointer"
              >
                <p className="text-xs text-[#78716C] tabular-nums mb-1">
                  <span>{formatShortDate(brief.createdAt)}</span>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <span>{brief.sources.length} sources</span>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <span className="capitalize">{brief.lens} lens</span>
                  {brief.pinned && (
                    <>
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      <span className="text-[#1E3A8A] font-medium">Saved</span>
                    </>
                  )}
                </p>
                <h2 className="font-serif text-[1.3rem] font-medium text-[#1C1917] leading-snug hover:text-[#1E3A8A] transition-colors">
                  {brief.title}
                </h2>
                <p className="mt-1 text-sm text-[#57534E] line-clamp-2 max-w-[66ch]">
                  {brief.synthesis?.verdict || brief.query}
                </p>
              </button>

              <div className="flex items-center gap-2 shrink-0 pt-1">
                <button
                  type="button"
                  onClick={() => onTogglePin(brief.id)}
                  aria-label={brief.pinned ? 'Remove saved mark' : 'Save brief'}
                  className={`rounded-md border p-2 cursor-pointer transition-colors ${
                    brief.pinned
                      ? 'border-[#1E3A8A]/40 bg-[#EFF3FA] text-[#1E3A8A]'
                      : 'border-[#E4DFD3] bg-[#FFFFFF] text-[#78716C] hover:text-[#1C1917]'
                  }`}
                >
                  <Bookmark
                    className={`h-3.5 w-3.5 ${brief.pinned ? 'fill-current' : ''}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteBrief(brief.id)}
                  aria-label="Delete brief"
                  className="rounded-md border border-[#E4DFD3] bg-[#FFFFFF] p-2 text-[#78716C] hover:text-[#9A3412] cursor-pointer transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
