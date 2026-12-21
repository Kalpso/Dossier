import { useState } from 'react';
import { AlertCircle, ArrowRight, Check, Scale } from 'lucide-react';
import type { ResearchBrief } from '../types/research';

interface CompareViewProps {
  briefs: ResearchBrief[];
  onOpenBrief: (id: string) => void;
  onStartNew: () => void;
}

type PriorityFilter = 'all' | 'high' | 'medium' | 'low';

export function CompareView({
  briefs,
  onOpenBrief,
  onStartNew,
}: CompareViewProps) {
  const comparableBriefs = briefs.filter(
    (b) =>
      b.synthesis &&
      b.synthesis.comparisonOptions.length >= 2 &&
      b.synthesis.comparisonRows.length > 0
  );

  const [selectedId, setSelectedId] = useState<string>(
    comparableBriefs[0]?.id || ''
  );
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');

  const activeBrief =
    comparableBriefs.find((b) => b.id === selectedId) || comparableBriefs[0];

  if (!activeBrief || !activeBrief.synthesis) {
    return (
      <main className="mx-auto max-w-[1160px] px-5 sm:px-8 py-10">
        <div className="pb-6 border-b border-[#E4DFD3]">
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#1C1917]">
            Side-by-Side Compare
          </h1>
          <p className="mt-1.5 text-sm text-[#57534E]">
            Evaluate options directly across weighted criteria, advantages, and trade-offs.
          </p>
        </div>

        <div className="mt-10 rounded-lg border border-[#E4DFD3] bg-[#FFFFFF] py-16 px-6 text-center">
          <Scale className="h-8 w-8 text-[#A8A29E] mx-auto mb-3" />
          <h2 className="font-serif text-xl font-medium text-[#1C1917]">
            No comparison matrices yet
          </h2>
          <p className="mt-1.5 text-sm text-[#57534E] max-w-md mx-auto">
            Add two or more options in New Brief to generate a structured side-by-side comparison matrix with cited evidence.
          </p>
          <button
            type="button"
            onClick={onStartNew}
            className="mt-5 rounded-md bg-[#1E3A8A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#172B6B] cursor-pointer"
          >
            Create Comparison Brief
          </button>
        </div>
      </main>
    );
  }

  const { synthesis } = activeBrief;
  const rows = synthesis.comparisonRows.filter((row) =>
    priorityFilter === 'all' ? true : row.priority === priorityFilter
  );

  return (
    <main className="mx-auto max-w-[1280px] px-5 sm:px-8 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E4DFD3]">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#1C1917]">
            Side-by-Side Compare
          </h1>
          <p className="mt-1.5 text-sm text-[#57534E]">
            Focus on high-weight criteria across any researched comparison brief.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {comparableBriefs.length > 1 && (
            <select
              aria-label="Choose comparison brief"
              value={activeBrief.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="rounded-md border border-[#E4DFD3] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#1C1917] max-w-xs truncate focus:border-[#1E3A8A] focus:outline-none cursor-pointer"
            >
              {comparableBriefs.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => onOpenBrief(activeBrief.id)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E4DFD3] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#1E3A8A] hover:bg-[#EFF3FA] cursor-pointer whitespace-nowrap shrink-0"
          >
            Full report
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Active Brief Heading + Priority Filter */}
      <div className="mt-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-medium text-[#1C1917]">
            {activeBrief.title}
          </h2>
          <p className="mt-1 text-sm text-[#57534E] max-w-[68ch]">
            {synthesis.verdict}
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter criteria by weight"
          className="inline-flex rounded-md bg-[#F3F0EA] p-0.5 border border-[#E4DFD3] self-start"
        >
          {(['all', 'high', 'medium', 'low'] as PriorityFilter[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPriorityFilter(p)}
              className={`rounded-[5px] px-3 py-1 text-xs font-medium capitalize cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                priorityFilter === p
                  ? 'bg-[#FFFFFF] text-[#1C1917] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {p === 'all' ? 'All Weights' : p}
            </button>
          ))}
        </div>
      </div>

      {/* Matrix Table */}
      <div className="mt-6 overflow-x-auto rounded-lg border border-[#E4DFD3] bg-[#FFFFFF]">
        <table className="w-full text-left border-collapse text-sm tabular-nums">
          <thead>
            <tr className="bg-[#F3F0EA] border-b border-[#CFC8B8]">
              <th className="py-3.5 px-4 text-xs font-semibold text-[#1C1917] min-w-[180px]">
                Criterion
              </th>
              {synthesis.comparisonOptions.map((opt) => (
                <th
                  key={opt}
                  className="py-3.5 px-4 text-xs font-semibold text-[#1C1917] min-w-[200px]"
                >
                  {opt}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4DFD3]">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={synthesis.comparisonOptions.length + 1}
                  className="py-8 px-4 text-center text-sm text-[#78716C]"
                >
                  No criteria match the selected weight filter.
                </td>
              </tr>
            ) : (
              rows.map((row, idx) => (
                <tr key={`${row.criterion}-${idx}`} className="hover:bg-[#F9F7F3]">
                  <td className="py-4 px-4 align-top">
                    <p className="font-medium text-[#1C1917]">{row.criterion}</p>
                    <p className="text-[11px] text-[#78716C] mt-0.5 capitalize">
                      {row.priority} weight
                    </p>
                  </td>
                  {synthesis.comparisonOptions.map((opt) => {
                    const isWinner =
                      row.winner &&
                      row.winner.toLowerCase().includes(opt.toLowerCase());
                    return (
                      <td
                        key={`${idx}-${opt}`}
                        className={`py-4 px-4 align-top leading-relaxed ${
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
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Side-by-Side Option Pros & Cons */}
      {synthesis.prosCons.length > 0 && (
        <section className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
          {synthesis.prosCons.map((grp) => (
            <div
              key={grp.option}
              className="rounded-lg border border-[#E4DFD3] bg-[#FFFFFF] p-6"
            >
              <h3 className="font-serif text-xl font-medium text-[#1C1917] pb-3 border-b border-[#E4DFD3]">
                {grp.option}
              </h3>

              <div className="mt-4 space-y-4">
                <div>
                  <p className="text-xs font-semibold text-[#14532D] flex items-center gap-1.5 mb-2">
                    <Check className="h-3.5 w-3.5" />
                    Advantages
                  </p>
                  <ul className="space-y-1.5 text-sm text-[#292524] leading-relaxed">
                    {grp.pros.map((p, idx) => (
                      <li key={`cp-${idx}`} className="flex items-start gap-2">
                        <span className="text-[#14532D] font-semibold shrink-0">+</span>
                        <span>{p.text}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-[#EEEAE0]">
                  <p className="text-xs font-semibold text-[#9A3412] flex items-center gap-1.5 mb-2">
                    <AlertCircle className="h-3.5 w-3.5" />
                    Trade-offs
                  </p>
                  <ul className="space-y-1.5 text-sm text-[#292524] leading-relaxed">
                    {grp.cons.map((c, idx) => (
                      <li key={`cc-${idx}`} className="flex items-start gap-2">
                        <span className="text-[#9A3412] font-semibold shrink-0">−</span>
                        <span>{c.text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
