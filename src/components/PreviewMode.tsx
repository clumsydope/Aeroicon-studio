import React, { useMemo, useState } from 'react';
import { Monitor, Folder } from 'lucide-react';
import { ICO_SIZES, IconProject, IcoSize } from '../types/icon';
import { AERO_MEADOW_URL, AERO_WALLPAPER_URL } from '../data/presets';
import { renderProjectDataUrl } from '../utils/folderRenderer';

interface PreviewModeProps {
  project: IconProject;
  renderTick: number;
  onJumpToSize: (size: IcoSize) => void;
}

type BackdropId = 'aurora' | 'meadow' | 'bauhaus' | 'plasma' | 'night' | 'light';

export const PreviewMode: React.FC<PreviewModeProps> = ({
  project,
  renderTick,
  onJumpToSize,
}) => {
  const [backdrop, setBackdrop] = useState<BackdropId>('aurora');
  const [folderLabel, setFolderLabel] = useState(project.name || 'My Folder');
  const [showOutline, setShowOutline] = useState(false);

  const rendered = useMemo(() => {
    const withOv: Partial<Record<IcoSize, string>> = {};
    const masterOnly: Partial<Record<IcoSize, string>> = {};
    for (const s of ICO_SIZES) {
      withOv[s] = renderProjectDataUrl(project, s, false);
      masterOnly[s] = renderProjectDataUrl(project, s, true);
    }
    return { withOv, masterOnly, _t: renderTick };
  }, [project, renderTick]);

  const overriddenSizes = ICO_SIZES.filter((s) => Boolean(project.overrides[s]?.enabled));

  const backdropStyle: React.CSSProperties =
    backdrop === 'aurora'
      ? { backgroundImage: `url(${AERO_WALLPAPER_URL})`, backgroundSize: 'cover', backgroundPosition: 'center' }
      : backdrop === 'meadow'
      ? { backgroundImage: `url(${AERO_MEADOW_URL})`, backgroundSize: 'cover', backgroundPosition: 'center' }
      : backdrop === 'bauhaus'
      ? {
          backgroundColor: '#f4efe6',
          backgroundImage: 'radial-gradient(#d8cfbe 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }
      : backdrop === 'plasma'
      ? { background: 'linear-gradient(180deg, #eff0f1 0%, #dfe3e7 100%)' }
      : backdrop === 'night'
      ? { background: 'linear-gradient(160deg, #102030 0%, #1d354f 52%, #0c1724 100%)' }
      : { background: 'linear-gradient(180deg, #f4f8fc 0%, #e4eef7 100%)' };

  const desktopTextClass =
    backdrop === 'light' || backdrop === 'bauhaus' || backdrop === 'plasma'
      ? 'text-slate-900'
      : 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]';

  const outlineClass = showOutline ? 'ring-1 ring-rose-500/80 ring-dashed' : '';

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-3 overflow-hidden p-3">
      {/* Preview Toolbar */}
      <div className="aero-panel flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-2.5">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-lg font-bold text-[#0e2f52]">
            Windows 7 Preview Mode
          </h1>
          <label className="flex items-center gap-1.5 text-xs text-[#365472]">
            Folder Label
            <input
              type="text"
              value={folderLabel}
              onChange={(e) => setFolderLabel(e.target.value)}
              className="aero-inset w-36 rounded px-2 py-1 text-xs text-[#102943]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-md bg-white/50 p-0.5 border border-sky-900/12">
            {(
              [
                ['aurora', 'Aero Aurora'],
                ['meadow', 'Meadow'],
                ['bauhaus', 'Warm Paper'],
                ['plasma', 'Breeze Gray'],
                ['night', 'Dark Night'],
                ['light', 'White'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setBackdrop(id)}
                className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  backdrop === id ? 'aero-tab-active' : 'text-[#284868] hover:bg-white/60'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-1.5 text-xs text-[#224161] cursor-pointer">
            <input
              type="checkbox"
              checked={showOutline}
              onChange={(e) => setShowOutline(e.target.checked)}
              className="h-3.5 w-3.5 accent-sky-600"
            />
            Alpha Bounds
          </label>
        </div>
      </div>

      {/* Scrollable Preview Grid */}
      <div className="aero-scroll grid flex-1 grid-cols-1 lg:grid-cols-12 gap-3 overflow-y-auto pr-0.5">
        {/* Desktop Wallpaper Mockup */}
        <section className="aero-panel flex flex-col overflow-hidden rounded-xl lg:col-span-7">
          <div className="flex items-center gap-2 border-b border-sky-900/12 bg-white/50 px-3.5 py-2 text-xs font-semibold text-[#133252]">
            <Monitor className="h-3.5 w-3.5" />
            Desktop Wallpaper &amp; Superbar Taskbar
          </div>
          <div
            className="relative flex flex-1 min-h-[300px] flex-col justify-between p-6"
            style={backdropStyle}
          >
            {/* Desktop icons row */}
            <div className="flex flex-wrap items-start gap-8">
              <div className="flex w-28 flex-col items-center gap-1.5 rounded p-2 hover:bg-white/20 transition-colors">
                <img
                  src={rendered.withOv[64]}
                  alt="Desktop large icon"
                  className={`h-16 w-16 object-contain ${outlineClass}`}
                />
                <span className={`text-center text-xs font-medium leading-tight ${desktopTextClass}`}>
                  {folderLabel}
                </span>
              </div>

              <div className="flex w-24 flex-col items-center gap-1.5 rounded bg-sky-300/30 p-2 ring-1 ring-white/55">
                <img
                  src={rendered.withOv[48]}
                  alt="Desktop selected icon"
                  className={`h-12 w-12 object-contain ${outlineClass}`}
                />
                <span className={`text-center text-xs font-medium leading-tight ${desktopTextClass}`}>
                  Selected
                </span>
              </div>

              <div className="flex w-20 flex-col items-center gap-1.5 rounded p-2">
                <img
                  src={rendered.withOv[32]}
                  alt="Desktop small icon"
                  className={`h-8 w-8 object-contain ${outlineClass}`}
                  style={{ imageRendering: 'pixelated' }}
                />
                <span className={`text-center text-[11px] font-medium leading-tight ${desktopTextClass}`}>
                  Classic 32px
                </span>
              </div>
            </div>

            {/* Extra Large 256px Showcase */}
            <div className="self-end flex flex-col items-center gap-1 mt-4">
              <img
                src={rendered.withOv[256]}
                alt="Extra large 256px icon"
                className={`h-32 w-32 object-contain ${outlineClass}`}
              />
              <span className={`text-xs font-mono ${desktopTextClass}`}>256px Vista/7</span>
            </div>

            {/* Authentic Windows 7 Aero Glass Taskbar Mock */}
            <div className="-mx-6 -mb-6 mt-4 flex h-11 items-center gap-3 px-4 border-t border-white/55 bg-sky-900/45 backdrop-blur-md">
              <div className="h-7 w-7 rounded-full bg-gradient-to-b from-sky-300 via-sky-500 to-blue-800 border border-white/75 shadow-[0_0_10px_rgba(94,199,255,0.7)]" />
              <div className="flex items-center gap-2 rounded bg-white/22 px-2.5 py-1 border border-white/40">
                <img
                  src={rendered.withOv[24]}
                  alt="Taskbar pinned 24px"
                  className="h-6 w-6 object-contain"
                />
                <span className="text-xs font-medium text-white drop-shadow-sm">{folderLabel}</span>
              </div>
              <div className="ml-auto flex items-center gap-2">
                <img
                  src={rendered.withOv[16]}
                  alt="System tray 16px"
                  className="h-4 w-4 object-contain"
                  style={{ imageRendering: 'pixelated' }}
                />
                <span className="font-mono text-[11px] text-white/95 tabular-nums">5:42 PM</span>
              </div>
            </div>
          </div>
        </section>

        {/* Windows Explorer Views Mockup */}
        <section className="aero-panel flex flex-col overflow-hidden rounded-xl lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-sky-900/12 bg-white/50 px-3.5 py-2 text-xs font-semibold text-[#133252]">
            <Folder className="h-3.5 w-3.5" />
            Windows Explorer List &amp; Tile Views
          </div>
          <div className="flex flex-1 flex-col gap-4 bg-white/92 p-4">
            {/* Explorer Large Tiles */}
            <div>
              <h3 className="text-[11px] font-semibold text-[#476482] mb-2">Tiles View (48px)</h3>
              <div className="flex items-center gap-3 rounded-md border border-sky-300/60 bg-sky-50/70 p-2.5">
                <img
                  src={rendered.withOv[48]}
                  alt="Explorer tile 48px"
                  className={`h-12 w-12 object-contain ${outlineClass}`}
                />
                <div>
                  <div className="text-sm font-medium text-slate-900">{folderLabel}</div>
                  <div className="text-xs text-slate-500">File folder · Multi-resolution .ico</div>
                </div>
              </div>
            </div>

            {/* Explorer Details List (16px & 24px) */}
            <div>
              <h3 className="text-[11px] font-semibold text-[#476482] mb-2">Details List (16px)</h3>
              <div className="rounded border border-slate-200 overflow-hidden">
                <div className="grid grid-cols-12 bg-slate-50 border-b border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                  <span className="col-span-6">Name</span>
                  <span className="col-span-3">Type</span>
                  <span className="col-span-3 text-right">Modified</span>
                </div>
                <div className="grid grid-cols-12 items-center bg-sky-100/75 px-2.5 py-1.5 text-xs text-slate-900">
                  <span className="col-span-6 flex items-center gap-2 font-medium truncate">
                    <img
                      src={rendered.withOv[16]}
                      alt="Details 16px"
                      className="h-4 w-4 shrink-0"
                      style={{ imageRendering: 'pixelated' }}
                    />
                    {folderLabel}
                  </span>
                  <span className="col-span-3 text-slate-600">File folder</span>
                  <span className="col-span-3 text-right font-mono text-[11px] text-slate-500 tabular-nums">
                    Today
                  </span>
                </div>
                <div className="grid grid-cols-12 items-center px-2.5 py-1.5 text-xs text-slate-800 border-t border-slate-100">
                  <span className="col-span-6 flex items-center gap-2 truncate">
                    <img
                      src={rendered.withOv[16]}
                      alt="Details 16px row 2"
                      className="h-4 w-4 shrink-0"
                      style={{ imageRendering: 'pixelated' }}
                    />
                    Archive Copy
                  </span>
                  <span className="col-span-3 text-slate-500">File folder</span>
                  <span className="col-span-3 text-right font-mono text-[11px] text-slate-400 tabular-nums">
                    Yesterday
                  </span>
                </div>
              </div>
            </div>

            {/* All 7 Standard Sizes At Actual 1:1 Pixel Scale */}
            <div>
              <h3 className="text-[11px] font-semibold text-[#476482] mb-2">
                Actual 1:1 Scale Across Included Frames
              </h3>
              <div className="flex flex-wrap items-end gap-4 rounded-lg border border-sky-900/10 bg-slate-50/70 p-3">
                {ICO_SIZES.filter((s) => s <= 128).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => onJumpToSize(sz)}
                    title={`Inspect ${sz}×${sz} in Editor`}
                    className="flex flex-col items-center gap-1 cursor-pointer hover:opacity-80"
                  >
                    <img
                      src={rendered.withOv[sz]}
                      alt={`${sz}px actual`}
                      style={{
                        width: sz,
                        height: sz,
                        imageRendering: sz <= 32 ? 'pixelated' : 'auto',
                      }}
                    />
                    <span className="font-mono text-[10px] text-slate-600 tabular-nums">
                      {sz}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Master vs Per-Resolution Override Comparison */}
        <section className="aero-panel lg:col-span-12 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-display text-sm font-bold text-[#123354]">
                Master vs. Per-Resolution Overrides
              </h2>
              <p className="text-xs text-[#43617e]">
                {overriddenSizes.length === 0
                  ? 'All 7 sizes currently render automatically from the Master composition. Toggle Override in the Editor to customize any frame.'
                  : `${overriddenSizes.length} frame(s) have custom manual overrides applied.`}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {ICO_SIZES.map((sz) => {
              const hasOv = Boolean(project.overrides[sz]?.enabled);
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => onJumpToSize(sz)}
                  className={`flex flex-col items-center gap-2 rounded-lg border p-2.5 cursor-pointer transition-all ${
                    hasOv
                      ? 'bg-emerald-50/75 border-emerald-500/45 hover:bg-emerald-50'
                      : 'bg-white/60 border-sky-900/12 hover:bg-white/90'
                  }`}
                >
                  <div className="flex items-center justify-between w-full text-[11px]">
                    <span className="font-mono font-semibold tabular-nums text-[#0d2f52]">
                      {sz}px
                    </span>
                    <span
                      className={`text-[10px] font-semibold ${
                        hasOv ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {hasOv ? 'Override' : 'Master'}
                    </span>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <div className="checker-light flex h-12 w-12 items-center justify-center rounded border border-sky-900/15">
                      <img
                        src={rendered.withOv[sz]}
                        alt={`${sz}px final`}
                        className="h-9 w-9 object-contain"
                        style={{ imageRendering: sz <= 32 ? 'pixelated' : 'auto' }}
                      />
                    </div>
                  </div>
                  {hasOv && (
                    <div className="flex items-center gap-1 text-[10px] text-emerald-800">
                      <span>vs Master</span>
                      <img
                        src={rendered.masterOnly[sz]}
                        alt={`${sz}px master`}
                        className="h-4 w-4 object-contain opacity-75"
                      />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
