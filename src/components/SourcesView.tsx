import { useMemo, useState } from 'react';
import { ExternalLink, Globe, Search } from 'lucide-react';
import type { ResearchBrief } from '../types/research';
import { formatShortDate } from '../utils/storage';

interface SourcesViewProps {
  briefs: ResearchBrief[];
  onOpenBrief: (id: string) => void;
  onStartNew: () => void;
}

interface AggregatedSource {
  url: string;
  title: string;
  domain: string;
  snippet?: string;
  briefId: string;
  briefTitle: string;
  date: number;
}

export function SourcesView({
  briefs,
  onOpenBrief,
  onStartNew,
}: SourcesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const allSources = useMemo<AggregatedSource[]>(() => {
    const items: AggregatedSource[] = [];
    const seen = new Set<string>();
    for (const brief of briefs) {
      for (const src of brief.sources) {
        const key = `${brief.id}::${src.url}`;
        if (seen.has(key)) continue;
        seen.add(key);
        items.push({
          url: src.url,
          title: src.title,
          domain: src.domain,
          snippet: src.snippet,
          briefId: brief.id,
          briefTitle: brief.title,
          date: brief.createdAt,
        });
      }
    }
    return items;
  }, [briefs]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allSources;
    return allSources.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.domain.toLowerCase().includes(q) ||
        s.briefTitle.toLowerCase().includes(q)
    );
  }, [allSources, searchQuery]);

  const uniqueDomains = useMemo(
    () => new Set(allSources.map((s) => s.domain)).size,
    [allSources]
  );

  return (
    <main className="mx-auto max-w-[1160px] px-5 sm:px-8 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E4DFD3]">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#1C1917]">
            Sources Directory
          </h1>
          <p className="mt-1.5 text-sm text-[#57534E]">
            Every web reference cited across your saved briefs, indexed for quick verification.
          </p>
        </div>
        <p className="text-xs text-[#78716C] tabular-nums">
          <span>{allSources.length} citations</span>
          <span aria-hidden="true" className="mx-1.5">·</span>
          <span>{uniqueDomains} domains</span>
        </p>
      </div>

      {allSources.length > 0 && (
        <div className="mt-6 relative max-w-sm">
          <Search className="h-3.5 w-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by domain, title, or brief…"
            className="w-full rounded-md border border-[#E4DFD3] bg-[#FFFFFF] pl-9 pr-3 py-2 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E3A8A] focus:outline-none"
          />
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="mt-10 rounded-lg border border-[#E4DFD3] bg-[#FFFFFF] py-16 px-6 text-center">
          <Globe className="h-8 w-8 text-[#A8A29E] mx-auto mb-3" />
          <h2 className="font-serif text-xl font-medium text-[#1C1917]">
            {allSources.length === 0
              ? 'No cited sources yet'
              : 'No sources match your search'}
          </h2>
          <p className="mt-1.5 text-sm text-[#57534E] max-w-md mx-auto">
            {allSources.length === 0
              ? 'Once you run a research brief, every grounded link and reference will automatically appear here.'
              : 'Try a different keyword or domain name.'}
          </p>
          {allSources.length === 0 && (
            <button
              type="button"
              onClick={onStartNew}
              className="mt-5 rounded-md bg-[#1E3A8A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#172B6B] cursor-pointer"
            >
              Start Research
            </button>
          )}
        </div>
      ) : (
        <div className="mt-6 divide-y divide-[#E4DFD3] border-t border-b border-[#E4DFD3]">
          {filtered.map((item, idx) => (
            <div
              key={`${item.briefId}-${item.url}-${idx}`}
              className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
            >
              <div className="min-w-0 flex-1">
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex items-start gap-2 text-[#1C1917] hover:text-[#1E3A8A] transition-colors"
                >
                  <span className="text-[15px] font-medium leading-snug">
                    {item.title}
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 text-[#A8A29E] group-hover:text-[#1E3A8A] shrink-0 mt-1" />
                </a>
                <p className="mt-1 text-xs text-[#78716C] tabular-nums">
                  <span>{item.domain}</span>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <span>{formatShortDate(item.date)}</span>
                </p>
                {item.snippet && (
                  <p className="mt-1.5 text-xs leading-relaxed text-[#57534E] max-w-[68ch] line-clamp-2">
                    {item.snippet}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => onOpenBrief(item.briefId)}
                className="text-xs font-medium text-[#1E3A8A] hover:underline underline-offset-2 text-left sm:text-right shrink-0 cursor-pointer max-w-[240px] truncate"
              >
                {item.briefTitle}
              </button>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
