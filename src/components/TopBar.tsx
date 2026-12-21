import type { AppView } from '../types/research';

interface TopBarProps {
  activeView: AppView;
  hasActiveBrief: boolean;
  onNavigate: (view: AppView) => void;
  onStartNew: () => void;
}

export function TopBar({
  activeView,
  hasActiveBrief,
  onNavigate,
  onStartNew,
}: TopBarProps) {
  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'new', label: 'New Brief' },
    { id: 'library', label: 'Library' },
    { id: 'compare', label: 'Compare' },
    { id: 'sources', label: 'Sources' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[#E4DFD3] bg-[#FBF9F5]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-8 px-5 sm:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate(hasActiveBrief ? 'report' : 'new')}
          className="font-serif text-[1.35rem] font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
        >
          Dossier
        </button>

        {/* Zone 2: 4 clean single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57534E]"
        >
          {navItems.map((item) => {
            const isActive =
              activeView === item.id ||
              (activeView === 'report' && item.id === 'new');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isActive
                    ? 'text-[#1C1917]'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#1E3A8A]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onStartNew}
            className="rounded-md bg-[#1C1917] px-4 py-2 text-xs font-semibold text-[#FBF9F5] whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:bg-[#1E3A8A]"
          >
            Start Research
          </button>
        </div>
      </div>
    </header>
  );
}
