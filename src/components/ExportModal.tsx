import React, { useEffect, useState } from 'react';
import { Download, FileJson, ImageDown, X } from 'lucide-react';
import { EncodedFrameInfo, ICO_SIZES, IconProject } from '../types/icon';
import { renderProjectToCanvas } from '../utils/folderRenderer';
import {
  downloadBlob,
  encodeIco,
  estimateFrameBytes,
  formatBytes,
} from '../utils/icoCodec';

interface ExportModalProps {
  project: IconProject;
  isOpen: boolean;
  onClose: () => void;
  onToggleIncludeSize: (size: (typeof ICO_SIZES)[number]) => void;
  onToggleEncodeSmallAsPng: (val: boolean) => void;
  onExportComplete: (message: string) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  project,
  isOpen,
  onClose,
  onToggleIncludeSize,
  onToggleEncodeSmallAsPng,
  onExportComplete,
}) => {
  const [filename, setFilename] = useState(() =>
    (project.name || 'custom-folder').toLowerCase().replace(/[^a-z0-9-_]+/g, '-'),
  );
  const [frameInfos, setFrameInfos] = useState<EncodedFrameInfo[]>([]);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setFilename((project.name || 'custom-folder').toLowerCase().replace(/[^a-z0-9-_]+/g, '-'));
    let cancelled = false;
    const calc = async () => {
      const c = document.createElement('canvas');
      const infos: EncodedFrameInfo[] = [];
      for (const size of ICO_SIZES) {
        renderProjectToCanvas(project, c, size, false);
        const est = await estimateFrameBytes(c, size, project.encodeSmallAsPng);
        infos.push({
          size,
          format: est.format,
          byteLength: est.byteLength,
          hasOverride: Boolean(project.overrides[size]?.enabled),
          included: project.enabledSizes.includes(size),
        });
      }
      if (!cancelled) setFrameInfos(infos);
    };
    calc();
    return () => {
      cancelled = true;
    };
  }, [isOpen, project]);

  if (!isOpen) return null;

  const includedCount = frameInfos.filter((f) => f.included).length;
  const totalBytes = frameInfos
    .filter((f) => f.included)
    .reduce((sum, f) => sum + f.byteLength + 16, 6);

  const handleDownloadIco = async () => {
    if (project.enabledSizes.length === 0) return;
    setIsExporting(true);
    try {
      const frames = project.enabledSizes.map((size) => {
        const c = document.createElement('canvas');
        renderProjectToCanvas(project, c, size, false);
        return {
          size,
          canvas: c,
          usePng: size >= 256 || project.encodeSmallAsPng,
        };
      });
      const { blob } = await encodeIco(frames);
      const safeName = (filename.trim() || 'folder-icon').replace(/\.ico$/i, '');
      downloadBlob(blob, `${safeName}.ico`);
      onExportComplete(`Exported ${safeName}.ico (${frames.length} resolutions, ${formatBytes(blob.size)})`);
      onClose();
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadPng256 = () => {
    const c = document.createElement('canvas');
    renderProjectToCanvas(project, c, 256, false);
    c.toBlob((blob) => {
      if (!blob) return;
      const safeName = (filename.trim() || 'folder-icon').replace(/\.png$/i, '');
      downloadBlob(blob, `${safeName}-256.png`);
      onExportComplete(`Exported ${safeName}-256.png with alpha transparency`);
    }, 'image/png');
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], {
      type: 'application/json',
    });
    const safeName = (filename.trim() || 'folder-icon').replace(/\.json$/i, '');
    downloadBlob(blob, `${safeName}.aeroicon.json`);
    onExportComplete(`Saved editable project ${safeName}.aeroicon.json`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#09233e]/45 backdrop-blur-sm p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-modal-title"
        className="aero-window w-full max-w-lg rounded-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-sky-900/15 bg-white/55 px-5 py-3.5">
          <div>
            <h2 id="export-modal-title" className="font-display text-lg font-bold text-[#0c2d50]">
              Export Multi-Resolution .ico
            </h2>
            <p className="text-xs text-[#41607f] tabular-nums">
              {includedCount} frames included · Estimated total {formatBytes(totalBytes)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="aero-btn-glass rounded-md p-1.5 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <label className="block text-xs font-semibold text-[#163657]">
            File Name
            <div className="mt-1 flex items-center">
              <input
                type="text"
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
                className="aero-inset flex-1 rounded-l-md px-3 py-1.5 text-sm text-[#0f2944] font-mono"
              />
              <span className="border border-l-0 border-sky-900/20 bg-sky-100/75 px-3 py-1.5 rounded-r-md font-mono text-sm text-[#244668]">
                .ico
              </span>
            </div>
          </label>

          {/* Encoding Strategy */}
          <label className="flex items-start gap-2.5 rounded-lg border border-sky-900/12 bg-white/60 p-3 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={project.encodeSmallAsPng}
              onChange={(e) => onToggleEncodeSmallAsPng(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-sky-600"
            />
            <span>
              <strong className="text-[#102d4c]">Compress smaller frames as PNG</strong>
              <span className="block text-[#486684] mt-0.5">
                Leave unchecked for classic 32-bit BGRA BMP + AND mask compatibility across all Windows versions (256×256 is always PNG-compressed for Vista/7/10/11).
              </span>
            </span>
          </label>

          {/* Frame-by-frame table */}
          <div className="overflow-hidden rounded-lg border border-sky-900/15 bg-white/75">
            <div className="grid grid-cols-12 border-b border-sky-900/12 bg-sky-50/85 px-3 py-1.5 text-[11px] font-semibold text-[#2e4d6c]">
              <span className="col-span-4">Resolution</span>
              <span className="col-span-3">Encoding</span>
              <span className="col-span-3">Source</span>
              <span className="col-span-2 text-right">Size</span>
            </div>
            {frameInfos.map((f) => (
              <label
                key={f.size}
                className="grid grid-cols-12 items-center border-t border-sky-900/8 px-3 py-1.5 text-xs hover:bg-sky-50/70 cursor-pointer"
              >
                <span className="col-span-4 flex items-center gap-2 font-mono font-medium text-[#102c4b] tabular-nums">
                  <input
                    type="checkbox"
                    checked={f.included}
                    onChange={() => onToggleIncludeSize(f.size)}
                    className="h-3.5 w-3.5 accent-sky-600"
                  />
                  {f.size} × {f.size}
                </span>
                <span className="col-span-3 font-mono text-[11px] text-[#3f5e7d]">
                  {f.format} · 32bpp
                </span>
                <span
                  className={`col-span-3 text-[11px] font-medium ${
                    f.hasOverride ? 'text-emerald-700' : 'text-[#4c6985]'
                  }`}
                >
                  {f.hasOverride ? 'Custom Override' : 'Master'}
                </span>
                <span className="col-span-2 text-right font-mono text-[11px] tabular-nums text-[#2d4c6b]">
                  {formatBytes(f.byteLength)}
                </span>
              </label>
            ))}
          </div>

          {/* Export Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPng256}
                className="aero-btn-glass flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                <ImageDown className="h-3.5 w-3.5" />
                256px PNG
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="aero-btn-glass flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                <FileJson className="h-3.5 w-3.5" />
                Project JSON
              </button>
            </div>

            <button
              type="button"
              onClick={handleDownloadIco}
              disabled={isExporting || includedCount === 0}
              className="aero-btn-primary flex items-center gap-2 rounded-md px-5 py-2 text-sm font-semibold disabled:opacity-45 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              {isExporting ? 'Building .ico...' : 'Download .ico'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
