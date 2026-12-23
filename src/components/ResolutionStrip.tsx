import React, { useEffect, useState } from 'react';
import { ICO_SIZES, IconProject, IcoSize } from '../types/icon';
import { renderProjectToCanvas } from '../utils/folderRenderer';
import { estimateFrameBytes, formatBytes } from '../utils/icoCodec';

interface ResolutionStripProps {
  project: IconProject;
  activeSize: IcoSize;
  renderTick: number;
  onSelectSize: (size: IcoSize) => void;
  onToggleIncludeSize: (size: IcoSize) => void;
}

interface FrameMeta {
  dataUrl: string;
  byteLength: number;
  format: 'PNG' | 'BMP';
}

export const ResolutionStrip: React.FC<ResolutionStripProps> = ({
  project,
  activeSize,
  renderTick,
  onSelectSize,
  onToggleIncludeSize,
}) => {
  const [frames, setFrames] = useState<Partial<Record<IcoSize, FrameMeta>>>({});

  useEffect(() => {
    let cancelled = false;
    const work = async () => {
      const next: Partial<Record<IcoSize, FrameMeta>> = {};
      const offscreen = document.createElement('canvas');
      for (const size of ICO_SIZES) {
        renderProjectToCanvas(project, offscreen, size, false);
        const dataUrl = offscreen.toDataURL('image/png');
        const est = await estimateFrameBytes(offscreen, size, project.encodeSmallAsPng);
        next[size] = {
          dataUrl,
          byteLength: est.byteLength,
          format: est.format,
        };
      }
      if (!cancelled) setFrames(next);
    };
    work();
    return () => {
      cancelled = true;
    };
  }, [project, renderTick]);

  const totalBytes = ICO_SIZES.reduce((sum, sz) => {
    if (!project.enabledSizes.includes(sz)) return sum;
    return sum + (frames[sz]?.byteLength ?? 0) + 16;
  }, 6);

  return (
    <footer className="aero-panel flex shrink-0 items-center gap-3 rounded-xl px-3 py-2 overflow-x-auto aero-scroll">
      <div className="flex shrink-0 flex-col justify-center pr-2 border-r border-sky-900/12">
        <span className="text-xs font-semibold text-[#113152] whitespace-nowrap">
          ICO Frames
        </span>
        <span className="font-mono text-[11px] tabular-nums text-[#3f5d7b] whitespace-nowrap">
          {project.enabledSizes.length} of 7 · {formatBytes(totalBytes)}
        </span>
      </div>

      <div className="flex flex-1 items-center gap-2 min-w-max">
        {ICO_SIZES.map((size) => {
          const included = project.enabledSizes.includes(size);
          const isActive = activeSize === size;
          const hasOverride = Boolean(project.overrides[size]?.enabled);
          const meta = frames[size];
          const previewBox = Math.max(20, Math.min(46, Math.round(size * 0.52 + 12)));

          return (
            <div
              key={size}
              onClick={() => onSelectSize(size)}
              className={`group flex min-w-[104px] flex-1 items-center gap-2 rounded-lg border px-2 py-1.5 cursor-pointer transition-all ${
                isActive
                  ? 'aero-tab-active'
                  : included
                  ? 'bg-white/55 border-sky-900/12 hover:bg-white/80'
                  : 'bg-slate-200/45 border-slate-400/20 opacity-65 hover:opacity-90'
              }`}
            >
              <div className="checker-light flex h-12 w-12 shrink-0 items-center justify-center rounded border border-sky-900/15">
                {meta?.dataUrl && (
                  <img
                    src={meta.dataUrl}
                    alt={`${size}x${size} icon preview`}
                    width={previewBox}
                    height={previewBox}
                    className="object-contain"
                    style={{
                      width: previewBox,
                      height: previewBox,
                      imageRendering: size <= 32 ? 'pixelated' : 'auto',
                    }}
                  />
                )}
              </div>

              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#0d2e52]">
                    {size}px
                  </span>
                  <input
                    type="checkbox"
                    checked={included}
                    onChange={(e) => {
                      e.stopPropagation();
                      onToggleIncludeSize(size);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    title={`Include ${size}×${size} frame in exported .ico`}
                    className="h-3.5 w-3.5 accent-sky-600 cursor-pointer"
                  />
                </div>
                <span className="font-mono text-[10px] tabular-nums text-[#41607f] truncate">
                  {meta ? `${meta.format} · ${formatBytes(meta.byteLength)}` : '—'}
                </span>
                {hasOverride && (
                  <span className="text-[10px] font-semibold text-emerald-700 leading-tight">
                    Custom
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </footer>
  );
};
