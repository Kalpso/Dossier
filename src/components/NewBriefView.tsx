import { useState } from 'react';
import { ArrowRight, BookOpen, Plus, X } from 'lucide-react';
import type {
  ResearchBrief,
  ResearchDepth,
  ResearchLens,
  ResearchRequestPayload,
} from '../types/research';
import { RESEARCH_STARTERS, formatShortDate } from '../utils/storage';

const HERO_IMAGE = '/src/assets/images/editorial_research_desk_1797835084773.jpg';

const LENS_OPTIONS: Array<{ id: ResearchLens; label: string }> = [
  { id: 'balanced', label: 'Balanced' },
  { id: 'financial', label: 'Financial' },
  { id: 'lifestyle', label: 'Lifestyle' },
  { id: 'technical', label: 'Technical' },
  { id: 'long-term', label: 'Long-Term' },
];

interface NewBriefViewProps {
  recentBriefs: ResearchBrief[];
  onSubmit: (payload: ResearchRequestPayload) => void;
  onOpenBrief: (id: string) => void;
}

export function NewBriefView({
  recentBriefs,
  onSubmit,
  onOpenBrief,
}: NewBriefViewProps) {
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<string[]>([]);
  const [optionInput, setOptionInput] = useState('');
  const [depth, setDepth] = useState<ResearchDepth>('comprehensive');
  const [lens, setLens] = useState<ResearchLens>('balanced');
  const [imageError, setImageError] = useState(false);

  const handleAddOption = () => {
    const trimmed = optionInput.trim();
    if (!trimmed) return;
    if (options.length >= 4) return;
    if (options.some((o) => o.toLowerCase() === trimmed.toLowerCase())) {
      setOptionInput('');
      return;
    }
    setOptions([...options, trimmed]);
    setOptionInput('');
  };

  const handleRemoveOption = (index: number) => {
    setOptions(options.filter((_, idx) => idx !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    const pendingOption = optionInput.trim();
    const finalOptions =
      pendingOption && options.length < 4 && !options.includes(pendingOption)
        ? [...options, pendingOption]
        : options;
    onSubmit({
      query: trimmed,
      options: finalOptions,
      depth,
      lens,
    });
  };

  const handleUseStarter = (starter: (typeof RESEARCH_STARTERS)[number]) => {
    setQuery(starter.query);
    setOptions(starter.options);
    setDepth(starter.depth);
    setLens(starter.lens);
  };

  return (
    <main className="mx-auto max-w-[1320px] px-5 sm:px-8 py-10 lg:py-14">
      {/* Split Editorial Hero: Composer + Archival Desk Study */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center">
          <p className="text-xs font-medium text-[#78716C] tracking-wide mb-3">
            Personal Research &amp; Comparison Studio
          </p>
          <h1 className="font-serif text-[clamp(2.15rem,3.6vw,3.35rem)] font-medium leading-[1.1] tracking-[-0.02em] text-[#1C1917] max-w-xl mb-4">
            Weigh big decisions with live cited evidence.
          </h1>
          <p className="text-[15.5px] leading-[1.65] text-[#57534E] max-w-[58ch] mb-7">
            Enter a question or side-by-side decision. Dossier searches the live
            web, tracks every source in the margin, and builds a structured brief
            with pros, cons, comparison criteria, and key takeaways.
          </p>

          {/* Decision Composer */}
          <form
            onSubmit={handleSubmit}
            className="rounded-lg border border-[#E4DFD3] bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)]"
          >
            <label
              htmlFor="research-query"
              className="block text-xs font-semibold text-[#1C1917] mb-2"
            >
              What are you researching or comparing?
            </label>
            <textarea
              id="research-query"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              rows={3}
              placeholder="e.g., Compare relocating to Lisbon vs. Amsterdam for a remote software engineer in 2026..."
              className="w-full resize-none rounded-md border border-[#E4DFD3] bg-[#FBF9F5] px-3.5 py-3 text-[15px] leading-relaxed text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E3A8A] focus:bg-white focus:outline-none transition-colors"
            />

            {/* Optional Options to Compare */}
            <div className="mt-4 pt-4 border-t border-[#EEEAE0]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <label
                  htmlFor="compare-option-input"
                  className="text-xs font-medium text-[#57534E]"
                >
                  Options to compare (optional, up to 4)
                </label>
                <span className="text-xs text-[#78716C] tabular-nums">
                  {options.length}/4 added
                </span>
              </div>

              <div className="flex gap-2">
                <input
                  id="compare-option-input"
                  type="text"
                  value={optionInput}
                  onChange={(e) => setOptionInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddOption();
                    }
                  }}
                  disabled={options.length >= 4}
                  placeholder="Add an option (e.g., Lisbon)"
                  className="flex-1 min-w-0 rounded-md border border-[#E4DFD3] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E3A8A] focus:bg-white focus:outline-none disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={handleAddOption}
                  disabled={!optionInput.trim() || options.length >= 4}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E4DFD3] bg-[#F3F0EA] px-3.5 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#E8E3D9] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>

              {options.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {options.map((opt, idx) => (
                    <span
                      key={`${opt}-${idx}`}
                      className="inline-flex items-center gap-1.5 border border-[#D8D2C5] bg-[#F8F6F1] px-2.5 py-1 rounded text-xs font-medium text-[#1C1917]"
                    >
                      <span>{opt}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveOption(idx)}
                        aria-label={`Remove ${opt}`}
                        className="text-[#78716C] hover:text-[#9A3412] cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Depth, Lens & Submit */}
            <div className="mt-5 pt-4 border-t border-[#EEEAE0] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4">
                <div>
                  <span className="block text-xs font-medium text-[#57534E] mb-1.5">
                    Depth
                  </span>
                  <div
                    role="group"
                    aria-label="Research depth"
                    className="inline-flex rounded-md bg-[#F3F0EA] p-0.5 border border-[#E4DFD3]"
                  >
                    {(['focused', 'comprehensive'] as ResearchDepth[]).map(
                      (mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setDepth(mode)}
                          className={`rounded-[5px] px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                            depth === mode
                              ? 'bg-[#FFFFFF] text-[#1C1917] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                              : 'text-[#57534E] hover:text-[#1C1917]'
                          }`}
                        >
                          {mode === 'focused' ? 'Focused' : 'Comprehensive'}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="research-lens"
                    className="block text-xs font-medium text-[#57534E] mb-1.5"
                  >
                    Lens
                  </label>
                  <select
                    id="research-lens"
                    value={lens}
                    onChange={(e) => setLens(e.target.value as ResearchLens)}
                    className="rounded-md border border-[#E4DFD3] bg-[#F3F0EA] px-3 py-1.5 text-xs font-medium text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none cursor-pointer"
                  >
                    {LENS_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={!query.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#172B6B] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                Run Research
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Editorial Photography Plate */}
        <div className="lg:col-span-5 flex flex-col">
          <div className="relative flex-1 min-h-[260px] lg:min-h-[420px] overflow-hidden rounded-lg border border-[#E4DFD3] bg-[#EFEBE3]">
            {!imageError ? (
              <img
                src={HERO_IMAGE}
                alt="Sunlit research studio desk with open linen notebook, fountain pen, and reference books"
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#F3F0EA] to-[#E6E0D3]">
                <BookOpen className="h-10 w-10 text-[#78716C] mb-3" />
                <p className="font-serif text-lg text-[#1C1917]">
                  Evidence before conviction
                </p>
              </div>
            )}
          </div>
          <p className="mt-2.5 text-xs text-[#78716C] font-serif italic">
            Fig. 1 — Every brief preserves inline citations, search provenance, and structured trade-offs locally in your library.
          </p>
        </div>
      </section>

      {/* Research Starters */}
      <section className="mt-14 pt-8 border-t border-[#E4DFD3]">
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-6">
          <h2 className="font-serif text-2xl font-medium text-[#1C1917]">
            Starting Points
          </h2>
          <p className="text-xs text-[#78716C]">
            Select any example to pre-fill the composer above
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {RESEARCH_STARTERS.map((starter) => (
            <button
              key={starter.id}
              type="button"
              onClick={() => handleUseStarter(starter)}
              className="group flex flex-col justify-between text-left rounded-lg border border-[#E4DFD3] bg-[#FFFFFF] p-5 cursor-pointer transition-colors hover:border-[#1E3A8A]/50 hover:bg-[#FCFBF8]"
            >
              <div>
                <p className="text-xs text-[#78716C] mb-2">
                  <span>{starter.category}</span>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <span className="capitalize">{starter.lens}</span>
                </p>
                <h3 className="font-serif text-[1.1rem] font-medium leading-snug text-[#1C1917] mb-2 group-hover:text-[#1E3A8A] transition-colors">
                  {starter.title}
                </h3>
                <p className="text-xs leading-relaxed text-[#57534E] line-clamp-3">
                  {starter.query}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#F0ECE2] flex items-center justify-between text-xs font-medium text-[#1E3A8A]">
                <span className="truncate pr-2">
                  {starter.options.join(' vs. ')}
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Recent Saved Briefs */}
      {recentBriefs.length > 0 && (
        <section className="mt-14 pt-8 border-t border-[#E4DFD3]">
          <div className="flex items-baseline justify-between gap-4 mb-5">
            <h2 className="font-serif text-2xl font-medium text-[#1C1917]">
              Recent Briefs
            </h2>
            <span className="text-xs text-[#78716C] tabular-nums">
              {recentBriefs.length} saved locally
            </span>
          </div>

          <div className="divide-y divide-[#E4DFD3] border-t border-b border-[#E4DFD3]">
            {recentBriefs.slice(0, 5).map((brief) => (
              <button
                key={brief.id}
                type="button"
                onClick={() => onOpenBrief(brief.id)}
                className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-4 text-left hover:bg-[#F5F2EB] px-2 -mx-2 rounded transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="font-serif text-lg font-medium text-[#1C1917] truncate">
                    {brief.title}
                  </p>
                  <p className="text-xs text-[#78716C] mt-0.5">
                    <span>{formatShortDate(brief.createdAt)}</span>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span className="tabular-nums">{brief.sources.length} sources</span>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span className="capitalize">{brief.lens} lens</span>
                  </p>
                </div>
                <span className="text-xs font-medium text-[#1E3A8A] whitespace-nowrap shrink-0">
                  Open brief
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
