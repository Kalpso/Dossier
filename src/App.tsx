import { useEffect, useRef, useState } from 'react';
import type {
  ActivityEvent,
  AppView,
  FollowUpMessage,
  ResearchBrief,
  ResearchRequestPayload,
  ResearchSource,
  StructuredSynthesis,
} from './types/research';
import { loadBriefs, saveBriefs } from './utils/storage';
import { consumeSsePost } from './utils/sse';
import { TopBar } from './components/TopBar';
import { NewBriefView } from './components/NewBriefView';
import { ReportView } from './components/ReportView';
import { LibraryView } from './components/LibraryView';
import { CompareView } from './components/CompareView';
import { SourcesView } from './components/SourcesView';

function mergeSources(
  existing: ResearchSource[],
  incoming: ResearchSource[]
): ResearchSource[] {
  const map = new Map<string, ResearchSource>();
  for (const s of existing) {
    map.set(s.url, s);
  }
  for (const s of incoming) {
    if (!map.has(s.url)) {
      map.set(s.url, { ...s, index: s.index || map.size + 1 });
    }
  }
  return Array.from(map.values()).sort((a, b) => a.index - b.index);
}

export default function App() {
  const [briefs, setBriefs] = useState<ResearchBrief[]>(() => loadBriefs());
  const [activeView, setActiveView] = useState<AppView>('new');
  const [activeBriefId, setActiveBriefId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    saveBriefs(briefs);
  }, [briefs]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const activeBrief = briefs.find((b) => b.id === activeBriefId) || null;

  const updateBrief = (
    id: string,
    updater: (prev: ResearchBrief) => ResearchBrief
  ) => {
    setBriefs((current) =>
      current.map((item) => (item.id === id ? updater(item) : item))
    );
  };

  const handleStartResearch = async (payload: ResearchRequestPayload) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const briefId = `brief-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const now = Date.now();
    const initialTitle =
      payload.options.length >= 2
        ? `${payload.options.join(' vs. ')}`
        : payload.query.length > 72
        ? payload.query.slice(0, 72).trimEnd() + '…'
        : payload.query;

    const newBrief: ResearchBrief = {
      id: briefId,
      query: payload.query,
      title: initialTitle,
      options: payload.options,
      depth: payload.depth,
      lens: payload.lens,
      status: 'streaming',
      markdown: '',
      synthesis: null,
      sources: [],
      activity: [],
      followUps: [],
      pinned: false,
      createdAt: now,
      updatedAt: now,
    };

    setBriefs((prev) => [newBrief, ...prev]);
    setActiveBriefId(briefId);
    setActiveView('report');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      await consumeSsePost(
        '/api/research/stream',
        payload,
        {
          onEvent: (eventName, data) => {
            if (eventName === 'meta') {
              const meta = data as { interactionId?: string };
              if (meta.interactionId) {
                updateBrief(briefId, (b) => ({
                  ...b,
                  interactionId: meta.interactionId,
                }));
              }
            } else if (eventName === 'activity') {
              const ev = data as Omit<ActivityEvent, 'id' | 'timestamp'>;
              const entry: ActivityEvent = {
                id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                kind: ev.kind || 'status',
                label: ev.label || 'Step',
                detail: ev.detail,
                timestamp: Date.now(),
              };
              updateBrief(briefId, (b) => ({
                ...b,
                activity: [...b.activity, entry],
              }));
            } else if (eventName === 'sources') {
              const msg = data as { sources?: ResearchSource[] };
              if (Array.isArray(msg.sources)) {
                updateBrief(briefId, (b) => ({
                  ...b,
                  sources: mergeSources(b.sources, msg.sources!),
                }));
              }
            } else if (eventName === 'delta') {
              const msg = data as { text?: string };
              if (typeof msg.text === 'string') {
                updateBrief(briefId, (b) => ({
                  ...b,
                  markdown: b.markdown + msg.text,
                  updatedAt: Date.now(),
                }));
              }
            } else if (eventName === 'phase') {
              const msg = data as { phase?: string };
              if (msg.phase === 'synthesizing') {
                updateBrief(briefId, (b) => ({
                  ...b,
                  status: 'synthesizing',
                }));
              }
            } else if (eventName === 'complete') {
              const msg = data as {
                interactionId?: string;
                sources?: ResearchSource[];
                synthesis?: StructuredSynthesis | null;
              };
              updateBrief(briefId, (b) => ({
                ...b,
                interactionId: msg.interactionId || b.interactionId,
                sources: Array.isArray(msg.sources)
                  ? mergeSources(b.sources, msg.sources)
                  : b.sources,
                synthesis: msg.synthesis ?? b.synthesis,
                title: msg.synthesis?.title || b.title,
                status: 'completed',
                updatedAt: Date.now(),
              }));
            } else if (eventName === 'error') {
              const msg = data as { message?: string };
              updateBrief(briefId, (b) => ({
                ...b,
                status: 'error',
                errorMessage: msg.message || 'Research failed.',
                updatedAt: Date.now(),
              }));
            }
          },
          onError: (message) => {
            updateBrief(briefId, (b) => ({
              ...b,
              status: 'error',
              errorMessage: message,
              updatedAt: Date.now(),
            }));
          },
        },
        controller.signal
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        updateBrief(briefId, (b) => ({
          ...b,
          status: b.markdown.trim() ? 'completed' : 'error',
          errorMessage: b.markdown.trim() ? undefined : 'Research stopped before any findings returned.',
          updatedAt: Date.now(),
        }));
      } else {
        updateBrief(briefId, (b) => ({
          ...b,
          status: 'error',
          errorMessage:
            err instanceof Error ? err.message : 'Unable to reach research server.',
          updatedAt: Date.now(),
        }));
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  };

  const handleStopStream = () => {
    abortRef.current?.abort();
  };

  const handleAskFollowUp = async (briefId: string, question: string) => {
    const target = briefs.find((b) => b.id === briefId);
    if (!target) return;

    const fuId = `fu-${Date.now()}`;
    const newFollowUp: FollowUpMessage = {
      id: fuId,
      question,
      answerMarkdown: '',
      sources: [],
      timestamp: Date.now(),
      isStreaming: true,
    };

    updateBrief(briefId, (b) => ({
      ...b,
      followUps: [...b.followUps, newFollowUp],
    }));

    try {
      await consumeSsePost('/api/research/followup', {
        previousInteractionId: target.interactionId,
        question,
        reportTitle: target.title,
        reportSummary: target.synthesis?.verdict || target.markdown.slice(0, 1500),
      }, {
        onEvent: (eventName, data) => {
          if (eventName === 'delta') {
            const msg = data as { text?: string };
            if (typeof msg.text === 'string') {
              updateBrief(briefId, (b) => ({
                ...b,
                followUps: b.followUps.map((f) =>
                  f.id === fuId
                    ? { ...f, answerMarkdown: f.answerMarkdown + msg.text }
                    : f
                ),
              }));
            }
          } else if (eventName === 'complete') {
            const msg = data as { interactionId?: string; sources?: ResearchSource[] };
            updateBrief(briefId, (b) => ({
              ...b,
              interactionId: msg.interactionId || b.interactionId,
              followUps: b.followUps.map((f) =>
                f.id === fuId
                  ? {
                      ...f,
                      sources: msg.sources || f.sources,
                      isStreaming: false,
                    }
                  : f
              ),
              updatedAt: Date.now(),
            }));
          } else if (eventName === 'error') {
            const msg = data as { message?: string };
            updateBrief(briefId, (b) => ({
              ...b,
              followUps: b.followUps.map((f) =>
                f.id === fuId
                  ? {
                      ...f,
                      answerMarkdown: msg.message || 'Unable to answer follow-up question.',
                      isStreaming: false,
                    }
                  : f
              ),
            }));
          }
        },
        onError: (message) => {
          updateBrief(briefId, (b) => ({
            ...b,
            followUps: b.followUps.map((f) =>
              f.id === fuId
                ? { ...f, answerMarkdown: message, isStreaming: false }
                : f
            ),
          }));
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Follow-up request failed.';
      updateBrief(briefId, (b) => ({
        ...b,
        followUps: b.followUps.map((f) =>
          f.id === fuId ? { ...f, answerMarkdown: msg, isStreaming: false } : f
        ),
      }));
    }
  };

  const handleTogglePin = (id: string) => {
    updateBrief(id, (b) => ({ ...b, pinned: !b.pinned }));
  };

  const handleDeleteBrief = (id: string) => {
    if (id === activeBriefId) {
      abortRef.current?.abort();
      setActiveBriefId(null);
      setActiveView('library');
    }
    setBriefs((prev) => prev.filter((b) => b.id !== id));
  };

  const handleOpenBrief = (id: string) => {
    setActiveBriefId(id);
    setActiveView('report');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (view: AppView) => {
    if (view === 'report' && !activeBrief) {
      setActiveView('new');
      return;
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#FBF9F5] text-[#1C1917] flex flex-col">
      <TopBar
        activeView={activeView}
        hasActiveBrief={Boolean(activeBrief)}
        onNavigate={handleNavigate}
        onStartNew={() => handleNavigate('new')}
      />

      {/* Mobile inline navigation row (only shown below md) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden no-print border-b border-[#E4DFD3] bg-[#FBF9F5] px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium"
      >
        {(
          [
            { id: 'new', label: 'New Brief' },
            { id: 'library', label: 'Library' },
            { id: 'compare', label: 'Compare' },
            { id: 'sources', label: 'Sources' },
          ] as Array<{ id: AppView; label: string }>
        ).map((item) => {
          const isActive =
            activeView === item.id ||
            (activeView === 'report' && item.id === 'new');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`whitespace-nowrap shrink-0 py-0.5 cursor-pointer ${
                isActive
                  ? 'text-[#1E3A8A] underline underline-offset-4'
                  : 'text-[#57534E]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="flex-1">
        {activeView === 'new' && (
          <NewBriefView
            recentBriefs={briefs}
            onSubmit={handleStartResearch}
            onOpenBrief={handleOpenBrief}
          />
        )}

        {activeView === 'report' && activeBrief && (
          <ReportView
            brief={activeBrief}
            onTogglePin={handleTogglePin}
            onDelete={handleDeleteBrief}
            onStopStream={handleStopStream}
            onAskFollowUp={handleAskFollowUp}
            onStartNew={() => handleNavigate('new')}
          />
        )}

        {activeView === 'library' && (
          <LibraryView
            briefs={briefs}
            onOpenBrief={handleOpenBrief}
            onTogglePin={handleTogglePin}
            onDeleteBrief={handleDeleteBrief}
            onStartNew={() => handleNavigate('new')}
          />
        )}

        {activeView === 'compare' && (
          <CompareView
            briefs={briefs}
            onOpenBrief={handleOpenBrief}
            onStartNew={() => handleNavigate('new')}
          />
        )}

        {activeView === 'sources' && (
          <SourcesView
            briefs={briefs}
            onOpenBrief={handleOpenBrief}
            onStartNew={() => handleNavigate('new')}
          />
        )}
      </div>

      <footer className="no-print border-t border-[#E4DFD3] bg-[#FBF9F5] mt-14">
        <div className="mx-auto max-w-[1380px] px-5 sm:px-8 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#78716C]">
          <span>Dossier — Personal Comparison &amp; Research Studio</span>
          <span>Reports and sources are stored locally in your browser.</span>
        </div>
      </footer>
    </div>
  );
}
