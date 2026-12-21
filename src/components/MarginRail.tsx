import { useEffect, useRef } from 'react';
import { ExternalLink, Globe, Loader2, Search, Sparkles } from 'lucide-react';
import type { ActivityEvent, ResearchSource } from '../types/research';

interface MarginRailProps {
  sources: ResearchSource[];
  activity: ActivityEvent[];
  activeTab: 'sources' | 'activity';
  onTabChange: (tab: 'sources' | 'activity') => void;
  highlightedSourceIndex: number | null;
  onClearHighlight: () => void;
  isLive: boolean;
}

export function MarginRail({
  sources,
  activity,
  activeTab,
  onTabChange,
  highlightedSourceIndex,
  onClearHighlight,
  isLive,
}: MarginRailProps) {
  const sourceRefs = useRef<Record<number, HTMLLIElement | null>>({});

  useEffect(() => {
    if (highlightedSourceIndex !== null && activeTab === 'sources') {
      const el = sourceRefs.current[highlightedSourceIndex];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      const timer = window.setTimeout(() => {
        onClearHighlight();
      }, 2800);
      return () => window.clearTimeout(timer);
    }
  }, [highlightedSourceIndex, activeTab, onClearHighlight]);

  return (
    <aside
      aria-label="Research sources and activity"
      className="no-print lg:sticky lg:top-20 rounded-lg border border-[#E4DFD3] bg-[#FFFFFF] flex flex-col max-h-[calc(100vh-6.5rem)]"
    >
      {/* Segmented Rail Switcher */}
      <div className="flex items-center justify-between border-b border-[#E4DFD3] px-4 py-3">
        <div
          role="tablist"
          aria-label="Margin rail view"
          className="inline-flex rounded-md bg-[#F3F0EA] p-0.5 border border-[#E4DFD3]"
        >
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'sources'}
            onClick={() => onTabChange('sources')}
            className={`rounded-[5px] px-3 py-1 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 transition-colors tabular-nums ${
              activeTab === 'sources'
                ? 'bg-[#FFFFFF] text-[#1C1917] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Sources ({sources.length})
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'activity'}
            onClick={() => onTabChange('activity')}
            className={`rounded-[5px] px-3 py-1 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 transition-colors tabular-nums ${
              activeTab === 'activity'
                ? 'bg-[#FFFFFF] text-[#1C1917] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Activity ({activity.length})
          </button>
        </div>

        {isLive && (
          <Loader2
            aria-label="Research in progress"
            className="h-3.5 w-3.5 text-[#1E3A8A] animate-spin shrink-0"
          />
        )}
      </div>

      {/* Scrollable Rail Body */}
      <div className="overflow-y-auto px-4 py-3.5 flex-1">
        {activeTab === 'sources' ? (
          sources.length === 0 ? (
            <div className="py-10 text-center">
              <Globe className="h-6 w-6 text-[#A8A29E] mx-auto mb-2.5" />
              <p className="text-sm font-medium text-[#57534E]">
                {isLive ? 'Gathering web citations…' : 'No web sources captured'}
              </p>
              <p className="text-xs text-[#78716C] mt-1 max-w-[24ch] mx-auto">
                Verified links discovered during research appear here as clickable footnotes.
              </p>
            </div>
          ) : (
            <ol className="divide-y divide-[#EEEAE0]">
              {sources.map((source) => {
                const isHighlighted = highlightedSourceIndex === source.index;
                return (
                  <li
                    key={`${source.index}-${source.url}`}
                    ref={(el) => {
                      sourceRefs.current[source.index] = el;
                    }}
                    className={`py-3 first:pt-1 last:pb-1 transition-colors rounded ${
                      isHighlighted
                        ? 'bg-[#EFF3FA] -mx-2 px-2'
                        : ''
                    }`}
                  >
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group block"
                    >
                      <div className="flex items-start gap-2.5">
                        <span className="font-mono text-[11px] font-medium text-[#1E3A8A] tabular-nums pt-0.5 shrink-0">
                          [{source.index}]
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-[13px] font-medium leading-snug text-[#1C1917] group-hover:text-[#1E3A8A] transition-colors line-clamp-2">
                              {source.title}
                            </p>
                            <ExternalLink className="h-3 w-3 text-[#A8A29E] group-hover:text-[#1E3A8A] shrink-0 mt-1" />
                          </div>
                          <p className="mt-1 text-[11px] text-[#78716C] truncate">
                            {source.domain}
                          </p>
                          {source.snippet && (
                            <p className="mt-1.5 text-xs leading-relaxed text-[#57534E] line-clamp-2">
                              {source.snippet}
                            </p>
                          )}
                        </div>
                      </div>
                    </a>
                  </li>
                );
              })}
            </ol>
          )
        ) : activity.length === 0 ? (
          <div className="py-10 text-center">
            <Search className="h-6 w-6 text-[#A8A29E] mx-auto mb-2.5" />
            <p className="text-sm font-medium text-[#57534E]">
              No research steps recorded
            </p>
            <p className="text-xs text-[#78716C] mt-1">
              Live web searches and reasoning steps appear here while a report runs.
            </p>
          </div>
        ) : (
          <ol className="divide-y divide-[#EEEAE0]">
            {activity.map((event) => {
              const Icon =
                event.kind === 'search'
                  ? Search
                  : event.kind === 'url'
                  ? Globe
                  : Sparkles;
              return (
                <li
                  key={event.id}
                  className="py-2.5 first:pt-1 last:pb-1 animate-subtle-fade"
                >
                  <div className="flex items-start gap-2.5">
                    <Icon className="h-3.5 w-3.5 text-[#57534E] mt-0.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[#1C1917]">
                        {event.label}
                      </p>
                      {event.detail && (
                        <p className="mt-0.5 text-xs leading-relaxed text-[#57534E] break-words">
                          {event.detail}
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </aside>
  );
}
