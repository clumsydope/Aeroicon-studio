import React from 'react';
import { Download } from 'lucide-react';
import { AppView } from '../types/icon';

interface TopBarProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  onOpenExport: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'editor', label: 'Editor' },
  { id: 'templates', label: 'Templates' },
  { id: 'preview', label: 'Preview' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  onChangeView,
  onOpenExport,
}) => {
  return (
    <header className="aero-topbar relative z-20 flex h-14 shrink-0 items-center justify-between gap-8 px-5">
      {/* Zone 1: Single brand wordmark */}
      <button
        type="button"
        onClick={() => onChangeView('editor')}
        className="font-display flex items-center gap-2.5 text-lg font-bold tracking-tight text-[var(--aero-text)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-500 rounded-md"
      >
        AeroIcon Studio
      </button>

      {/* Zone 2: Clean primary navigation */}
      <nav
        aria-label="Primary workspace views"
        className="flex items-center gap-1.5 rounded-lg bg-white/45 p-1 border border-black/10 shadow-[inset_0_1px_2px_rgba(16,56,96,0.06)]"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeView(item.id)}
              className={`px-4 py-1.5 text-sm font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                isActive
                  ? 'aero-tab-active'
                  : 'text-[var(--aero-text-muted)] hover:text-[var(--aero-text)] hover:bg-white/55 border border-transparent'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenExport}
          className="aero-btn-primary flex items-center gap-2 rounded-md px-4 py-1.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-4 w-4" />
          Export .ico
        </button>
      </div>
    </header>
  );
};
