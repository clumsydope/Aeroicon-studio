import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  Lock,
  Plus,
  SlidersHorizontal,
  SwatchBook,
  Trash2,
  Unlock,
  Layers,
  Eraser,
} from 'lucide-react';
import {
  BadgeId,
  BlendModeOption,
  FolderStyle,
  IconLayer,
  IconProject,
  IcoSize,
  SwatchTheme,
  ToolId,
} from '../types/icon';
import {
  BADGE_OPTIONS,
  FOLDER_STYLES,
  QUICK_PALETTE_COLORS,
  SWATCH_THEMES,
  getActiveSwatch,
} from '../data/presets';

type InspectorTab = 'layers' | 'theme' | 'props';

interface InspectorPanelProps {
  project: IconProject;
  activeSize: IcoSize;
  activeTool: ToolId;
  selectedLayerId: string | null;
  customSwatches: SwatchTheme[];
  brushColor: string;
  brushSize: number;
  brushOpacity: number;
  brushHardPixel: boolean;
  fillTolerance: number;
  strokeWidth: number;
  shapeFilled: boolean;
  onSelectLayer: (id: string) => void;
  onUpdateLayer: (id: string, patch: Partial<IconLayer>, commit?: boolean) => void;
  onMoveLayerOrder: (id: string, dir: 'up' | 'down') => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onAddLayer: (kind: 'pixel' | 'badge' | 'text' | 'shape') => void;
  onTriggerImageImport: () => void;
  onSelectSwatchTheme: (theme: SwatchTheme) => void;
  onUpdateCustomSwatch: (patch: Partial<SwatchTheme>) => void;
  onSaveCustomSwatch: (name: string) => void;
  onChangeFolderStyle: (style: FolderStyle) => void;
  onChangePaperStyle: (style: 'sheets' | 'photo' | 'disc' | 'code' | 'music' | 'none') => void;
  onChangeBadge: (badgeId: BadgeId) => void;
  onSetBrushColor: (hex: string) => void;
  onSetBrushSize: (n: number) => void;
  onSetBrushOpacity: (n: number) => void;
  onSetBrushHardPixel: (v: boolean) => void;
  onSetFillTolerance: (n: number) => void;
  onSetStrokeWidth: (n: number) => void;
  onSetShapeFilled: (v: boolean) => void;
  onUpdateOverrideLayer: (
    size: IcoSize,
    layerId: string,
    patch: { visible?: boolean; offsetX?: number; offsetY?: number; scale?: number; opacity?: number },
  ) => void;
  onUpdateOverrideSmoothing: (size: IcoSize, smoothing: 'smooth' | 'pixelated') => void;
  onClearOverrideOverlay: (size: IcoSize) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  project,
  activeSize,
  activeTool,
  selectedLayerId,
  customSwatches,
  brushColor,
  brushSize,
  brushOpacity,
  brushHardPixel,
  fillTolerance,
  strokeWidth,
  shapeFilled,
  onSelectLayer,
  onUpdateLayer,
  onMoveLayerOrder,
  onDuplicateLayer,
  onDeleteLayer,
  onAddLayer,
  onTriggerImageImport,
  onSelectSwatchTheme,
  onUpdateCustomSwatch,
  onSaveCustomSwatch,
  onChangeFolderStyle,
  onChangePaperStyle,
  onChangeBadge,
  onSetBrushColor,
  onSetBrushSize,
  onSetBrushOpacity,
  onSetBrushHardPixel,
  onSetFillTolerance,
  onSetStrokeWidth,
  onSetShapeFilled,
  onUpdateOverrideLayer,
  onUpdateOverrideSmoothing,
  onClearOverrideOverlay,
}) => {
  const [tab, setTab] = useState<InspectorTab>('theme');
  const [newSwatchName, setNewSwatchName] = useState('');

  const activeSwatch = getActiveSwatch(project);
  const selectedLayer = project.layers.find((l) => l.id === selectedLayerId) ?? null;
  const folderBackLayer = project.layers.find((l) => l.type === 'folder-back');
  const folderPaperLayer = project.layers.find((l) => l.type === 'folder-paper');
  const badgeLayer = project.layers.find((l) => l.type === 'badge');
  const currentOverride = project.overrides[activeSize];
  const isOverrideOn = Boolean(currentOverride?.enabled);

  // Display layers top-to-bottom (last rendered = top of stack)
  const layersTopFirst = [...project.layers].reverse();

  return (
    <aside className="aero-panel flex w-[304px] shrink-0 flex-col overflow-hidden rounded-xl">
      {/* Tab Strip */}
      <div className="flex items-center gap-1 p-2 border-b border-sky-900/12 bg-white/40">
        <button
          type="button"
          onClick={() => setTab('theme')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold cursor-pointer ${
            tab === 'theme' ? 'aero-tab-active' : 'text-[#2b4968] hover:bg-white/55'
          }`}
        >
          <SwatchBook className="h-3.5 w-3.5" />
          Theme
        </button>
        <button
          type="button"
          onClick={() => setTab('layers')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold cursor-pointer ${
            tab === 'layers' ? 'aero-tab-active' : 'text-[#2b4968] hover:bg-white/55'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          Layers
        </button>
        <button
          type="button"
          onClick={() => setTab('props')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold cursor-pointer ${
            tab === 'props' ? 'aero-tab-active' : 'text-[#2b4968] hover:bg-white/55'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Adjust
        </button>
      </div>

      {/* Scrollable Inspector Content */}
      <div className="aero-scroll flex-1 overflow-y-auto p-3 space-y-4">
        {/* === THEME & QUICK TEMPLATE CUSTOMIZER === */}
        {tab === 'theme' && (
          <>
            {/* Preset Swatch Themes */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-[var(--aero-text)]">Color Swatch Themes</h3>
                <span className="text-[11px] text-[#446280]">{activeSwatch.name}</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[...SWATCH_THEMES, ...customSwatches].map((sw) => {
                  const selected = project.swatchThemeId === sw.id;
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      onClick={() => onSelectSwatchTheme(sw)}
                      title={sw.name}
                      className={`group flex flex-col items-center gap-1 rounded-lg p-1.5 cursor-pointer transition-all border ${
                        selected
                          ? 'bg-white/90 border-sky-500 shadow-[0_0_8px_rgba(56,164,255,0.38)]'
                          : 'bg-white/45 border-sky-900/12 hover:bg-white/75'
                      }`}
                    >
                      <span
                        className="h-7 w-full rounded-md border border-black/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.68)]"
                        style={{
                          background: `linear-gradient(180deg, ${sw.frontTop} 0%, ${sw.frontMid} 52%, ${sw.frontBottom} 100%)`,
                        }}
                      />
                      <span className="w-full truncate text-center text-[10px] font-medium text-[#1b3957]">
                        {sw.name.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Color Tweaks */}
            <div className="border-t border-sky-900/10 pt-3">
              <h3 className="text-xs font-semibold text-[#133252] mb-2">Custom Theme Colors</h3>
              <div className="grid grid-cols-3 gap-2">
                <label className="flex flex-col gap-1 text-[11px] text-[#355270]">
                  Top Gloss
                  <input
                    type="color"
                    value={activeSwatch.frontTop}
                    onChange={(e) => onUpdateCustomSwatch({ frontTop: e.target.value })}
                    className="h-7 w-full cursor-pointer rounded border border-sky-900/20 bg-white/80 p-0.5"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] text-[#355270]">
                  Body Mid
                  <input
                    type="color"
                    value={activeSwatch.frontMid}
                    onChange={(e) =>
                      onUpdateCustomSwatch({
                        frontMid: e.target.value,
                        bodyTop: e.target.value,
                        tabColor: e.target.value,
                      })
                    }
                    className="h-7 w-full cursor-pointer rounded border border-sky-900/20 bg-white/80 p-0.5"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] text-[#355270]">
                  Emblem
                  <input
                    type="color"
                    value={activeSwatch.badgeColor}
                    onChange={(e) => onUpdateCustomSwatch({ badgeColor: e.target.value })}
                    className="h-7 w-full cursor-pointer rounded border border-sky-900/20 bg-white/80 p-0.5"
                  />
                </label>
              </div>
              <div className="mt-2.5 flex items-center gap-1.5">
                <input
                  type="text"
                  value={newSwatchName}
                  onChange={(e) => setNewSwatchName(e.target.value)}
                  placeholder="Save swatch name..."
                  className="aero-inset flex-1 rounded px-2 py-1 text-xs text-[#102840] placeholder:text-[#5c7894] focus:outline-none focus:ring-1 focus:ring-sky-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (newSwatchName.trim()) {
                      onSaveCustomSwatch(newSwatchName.trim());
                      setNewSwatchName('');
                    }
                  }}
                  className="aero-btn-glass rounded px-2.5 py-1 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Save
                </button>
              </div>
            </div>

            {/* Folder Style */}
            {folderBackLayer && (
              <div className="border-t border-sky-900/10 pt-3">
                <h3 className="text-xs font-semibold text-[#133252] mb-2">Folder Silhouette</h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {FOLDER_STYLES.map((st) => {
                    const active = folderBackLayer.folder?.style === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onChangeFolderStyle(st.id)}
                        className={`rounded-md px-2.5 py-1.5 text-left text-xs font-medium cursor-pointer border transition-all ${
                          active
                            ? 'aero-tab-active'
                            : 'bg-white/50 border-sky-900/12 text-[#23415f] hover:bg-white/80'
                        }`}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Paper Inserts */}
            {folderPaperLayer && (
              <div className="border-t border-sky-900/10 pt-3">
                <h3 className="text-xs font-semibold text-[#133252] mb-2">Folder Inserts</h3>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['sheets', 'Papers'],
                      ['photo', 'Photos'],
                      ['disc', 'Disc'],
                      ['code', 'Code'],
                      ['none', 'Empty'],
                    ] as const
                  ).map(([id, label]) => {
                    const active =
                      id === 'none'
                        ? !folderPaperLayer.visible || folderPaperLayer.folder?.paperStyle === 'none'
                        : folderPaperLayer.visible && folderPaperLayer.folder?.paperStyle === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onChangePaperStyle(id)}
                        className={`rounded-md px-2 py-1 text-xs font-medium cursor-pointer border ${
                          active
                            ? 'aero-tab-active'
                            : 'bg-white/50 border-sky-900/12 text-[#23415f] hover:bg-white/80'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Emblem Badge Picker */}
            <div className="border-t border-sky-900/10 pt-3">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-[#133252]">Emblem Overlay</h3>
                {badgeLayer?.badge?.badgeId && badgeLayer.badge.badgeId !== 'none' && (
                  <span className="text-[11px] text-[#446280]">
                    {BADGE_OPTIONS.find((b) => b.id === badgeLayer.badge?.badgeId)?.label}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1 max-h-48 overflow-y-auto aero-scroll pr-1">
                {BADGE_OPTIONS.map((b) => {
                  const active = (badgeLayer?.badge?.badgeId ?? 'none') === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => onChangeBadge(b.id)}
                      className={`rounded px-1.5 py-1 text-[11px] font-medium truncate cursor-pointer border ${
                        active
                          ? 'aero-tab-active'
                          : 'bg-white/45 border-sky-900/10 text-[#264666] hover:bg-white/80'
                      }`}
                    >
                      {b.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* === LAYERS STACK & PER-RESOLUTION OVERRIDES === */}
        {tab === 'layers' && (
          <>
            {/* Quick Add Layer Bar */}
            <div className="grid grid-cols-5 gap-1">
              <button
                type="button"
                onClick={() => onAddLayer('pixel')}
                className="aero-btn-glass flex flex-col items-center justify-center rounded py-1.5 text-[10px] font-semibold cursor-pointer"
                title="Add transparent pixel paint layer"
              >
                <Plus className="h-3.5 w-3.5" />
                Paint
              </button>
              <button
                type="button"
                onClick={() => onAddLayer('badge')}
                className="aero-btn-glass flex flex-col items-center justify-center rounded py-1.5 text-[10px] font-semibold cursor-pointer"
                title="Add vector emblem badge layer"
              >
                <Plus className="h-3.5 w-3.5" />
                Badge
              </button>
              <button
                type="button"
                onClick={() => onAddLayer('text')}
                className="aero-btn-glass flex flex-col items-center justify-center rounded py-1.5 text-[10px] font-semibold cursor-pointer"
                title="Add text label layer"
              >
                <Plus className="h-3.5 w-3.5" />
                Text
              </button>
              <button
                type="button"
                onClick={() => onAddLayer('shape')}
                className="aero-btn-glass flex flex-col items-center justify-center rounded py-1.5 text-[10px] font-semibold cursor-pointer"
                title="Add shape layer"
              >
                <Plus className="h-3.5 w-3.5" />
                Shape
              </button>
              <button
                type="button"
                onClick={onTriggerImageImport}
                className="aero-btn-glass flex flex-col items-center justify-center rounded py-1.5 text-[10px] font-semibold cursor-pointer"
                title="Import PNG, SVG, JPG, or .ico file"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                Import
              </button>
            </div>

            {isOverrideOn && (
              <div className="rounded-lg border border-emerald-600/30 bg-emerald-50/80 p-2.5 text-xs text-emerald-950">
                <div className="flex items-center justify-between font-semibold mb-1.5">
                  <span>{activeSize}px Override Active</span>
                  <select
                    value={currentOverride?.smoothing ?? 'smooth'}
                    onChange={(e) =>
                      onUpdateOverrideSmoothing(
                        activeSize,
                        e.target.value as 'smooth' | 'pixelated',
                      )
                    }
                    className="rounded border border-emerald-700/25 bg-white/90 px-1.5 py-0.5 text-[11px] font-medium"
                  >
                    <option value="smooth">Smooth</option>
                    <option value="pixelated">Crisp Pixel</option>
                  </select>
                </div>
                <p className="text-[11px] text-emerald-800 leading-snug">
                  Visibility toggles and offset nudges below apply only to {activeSize}×{activeSize}.
                </p>
                {currentOverride?.pixelOverlayDataUrl && (
                  <button
                    type="button"
                    onClick={() => onClearOverrideOverlay(activeSize)}
                    className="mt-2 inline-flex items-center gap-1 rounded bg-white/80 px-2 py-1 text-[11px] font-medium text-emerald-900 border border-emerald-600/25 hover:bg-white cursor-pointer"
                  >
                    <Eraser className="h-3 w-3" />
                    Clear {activeSize}px retouch layer
                  </button>
                )}
              </div>
            )}

            {/* Ordered Layer List */}
            <div className="space-y-1.5">
              {layersTopFirst.map((layer) => {
                const isSelected = layer.id === selectedLayerId;
                const layerOv = isOverrideOn ? currentOverride?.layers[layer.id] : undefined;
                const shown = layerOv?.visible ?? layer.visible;

                return (
                  <div
                    key={layer.id}
                    onClick={() => onSelectLayer(layer.id)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-sky-100/90 border-sky-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]'
                        : 'bg-white/55 border-sky-900/12 hover:bg-white/80'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isOverrideOn) {
                          onUpdateOverrideLayer(activeSize, layer.id, { visible: !shown });
                        } else {
                          onUpdateLayer(layer.id, { visible: !layer.visible });
                        }
                      }}
                      className={`p-1 rounded cursor-pointer ${
                        shown ? 'text-[#12457a]' : 'text-slate-400'
                      }`}
                      title={isOverrideOn ? `Toggle visibility for ${activeSize}px` : 'Toggle layer visibility'}
                    >
                      {shown ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div
                        className={`truncate text-xs font-semibold ${
                          shown ? 'text-[#102c4a]' : 'text-slate-400 line-through'
                        }`}
                      >
                        {layer.name}
                      </div>
                      <div className="text-[10px] text-[#4c6985] font-mono tabular-nums">
                        {layer.type} · {Math.round(layer.opacity * 100)}%
                        {layerOv ? ' · overridden' : ''}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateLayer(layer.id, { locked: !layer.locked });
                      }}
                      className="p-1 text-[#4b6a89] hover:text-[#102c4a] cursor-pointer"
                      title={layer.locked ? 'Unlock layer' : 'Lock layer'}
                    >
                      {layer.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Selected Layer Actions */}
            {selectedLayer && (
              <div className="border-t border-sky-900/10 pt-3 space-y-2.5">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onMoveLayerOrder(selectedLayer.id, 'up')}
                    className="aero-btn-glass flex-1 flex items-center justify-center rounded py-1 text-xs cursor-pointer"
                    title="Move layer forward"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveLayerOrder(selectedLayer.id, 'down')}
                    className="aero-btn-glass flex-1 flex items-center justify-center rounded py-1 text-xs cursor-pointer"
                    title="Move layer backward"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateLayer(selectedLayer.id)}
                    className="aero-btn-glass flex-1 flex items-center justify-center rounded py-1 text-xs cursor-pointer"
                    title="Duplicate layer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteLayer(selectedLayer.id)}
                    className="aero-btn-glass flex-1 flex items-center justify-center rounded py-1 text-xs text-rose-700 cursor-pointer"
                    title="Delete layer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Layer Rename */}
                <label className="block text-[11px] text-[#355270]">
                  Layer Name
                  <input
                    type="text"
                    value={selectedLayer.name}
                    onChange={(e) => onUpdateLayer(selectedLayer.id, { name: e.target.value }, false)}
                    className="aero-inset mt-1 w-full rounded px-2 py-1 text-xs text-[#102840]"
                  />
                </label>

                {/* Opacity + Blend Mode */}
                <label className="block text-[11px] text-[#355270]">
                  <span className="flex justify-between">
                    <span>Opacity</span>
                    <span className="font-mono tabular-nums">
                      {Math.round(selectedLayer.opacity * 100)}%
                    </span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(selectedLayer.opacity * 100)}
                    onChange={(e) =>
                      onUpdateLayer(selectedLayer.id, { opacity: Number(e.target.value) / 100 }, false)
                    }
                    className="aero-range mt-1 w-full"
                  />
                </label>

                <label className="block text-[11px] text-[#355270]">
                  Blend Mode
                  <select
                    value={selectedLayer.blendMode}
                    onChange={(e) =>
                      onUpdateLayer(selectedLayer.id, {
                        blendMode: e.target.value as BlendModeOption,
                      })
                    }
                    className="aero-inset mt-1 w-full rounded px-2 py-1 text-xs text-[#102840]"
                  >
                    <option value="source-over">Normal</option>
                    <option value="multiply">Multiply</option>
                    <option value="screen">Screen</option>
                    <option value="overlay">Overlay</option>
                    <option value="darken">Darken</option>
                    <option value="lighten">Lighten</option>
                  </select>
                </label>
              </div>
            )}
          </>
        )}

        {/* === TOOL & LAYER PROPERTIES === */}
        {tab === 'props' && (
          <>
            {/* Active Drawing Color & Quick Swatches */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <h3 className="text-xs font-semibold text-[#133252]">Active Color</h3>
                <span className="font-mono text-[11px] uppercase text-[#41607f]">{brushColor}</span>
              </div>
              <div className="flex items-center gap-2 mb-2">
                <input
                  type="color"
                  value={brushColor}
                  onChange={(e) => onSetBrushColor(e.target.value)}
                  className="h-9 w-12 cursor-pointer rounded border border-sky-900/25 bg-white p-0.5"
                />
                <div className="grid flex-1 grid-cols-7 gap-1">
                  {QUICK_PALETTE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onSetBrushColor(c)}
                      title={c}
                      className={`h-4 w-full rounded border cursor-pointer ${
                        brushColor.toLowerCase() === c.toLowerCase()
                          ? 'border-sky-600 ring-1 ring-sky-400 scale-110'
                          : 'border-black/20'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <label className="block text-[11px] text-[#355270] mt-2">
                <span className="flex justify-between">
                  <span>Brush / Eraser Size</span>
                  <span className="font-mono tabular-nums">{brushSize}px</span>
                </span>
                <input
                  type="range"
                  min={1}
                  max={48}
                  value={brushSize}
                  onChange={(e) => onSetBrushSize(Number(e.target.value))}
                  className="aero-range mt-1 w-full"
                />
              </label>

              <label className="block text-[11px] text-[#355270] mt-2">
                <span className="flex justify-between">
                  <span>Stroke Alpha Opacity</span>
                  <span className="font-mono tabular-nums">{Math.round(brushOpacity * 100)}%</span>
                </span>
                <input
                  type="range"
                  min={5}
                  max={100}
                  value={Math.round(brushOpacity * 100)}
                  onChange={(e) => onSetBrushOpacity(Number(e.target.value) / 100)}
                  className="aero-range mt-1 w-full"
                />
              </label>

              <div className="mt-2.5 flex items-center justify-between text-xs text-[#224161]">
                <span>Hard Pixel Edge</span>
                <input
                  type="checkbox"
                  checked={brushHardPixel}
                  onChange={(e) => onSetBrushHardPixel(e.target.checked)}
                  className="h-4 w-4 accent-sky-600 cursor-pointer"
                />
              </div>

              {(activeTool === 'fill') && (
                <label className="block text-[11px] text-[#355270] mt-2">
                  <span className="flex justify-between">
                    <span>Fill Tolerance</span>
                    <span className="font-mono tabular-nums">{fillTolerance}</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={120}
                    value={fillTolerance}
                    onChange={(e) => onSetFillTolerance(Number(e.target.value))}
                    className="aero-range mt-1 w-full"
                  />
                </label>
              )}

              {(activeTool === 'line' ||
                activeTool === 'rect' ||
                activeTool === 'roundRect' ||
                activeTool === 'ellipse') && (
                <div className="mt-2.5 space-y-2">
                  <label className="block text-[11px] text-[#355270]">
                    <span className="flex justify-between">
                      <span>Shape Stroke Width</span>
                      <span className="font-mono tabular-nums">{strokeWidth}px</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={24}
                      value={strokeWidth}
                      onChange={(e) => onSetStrokeWidth(Number(e.target.value))}
                      className="aero-range mt-1 w-full"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs text-[#224161]">
                    <span>Fill Shape Interior</span>
                    <input
                      type="checkbox"
                      checked={shapeFilled}
                      onChange={(e) => onSetShapeFilled(e.target.checked)}
                      className="h-4 w-4 accent-sky-600 cursor-pointer"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* Selected Layer Transform & Type Controls */}
            {selectedLayer && (
              <div className="border-t border-sky-900/10 pt-3 space-y-2.5">
                <h3 className="text-xs font-semibold text-[#133252]">
                  {isOverrideOn ? `${activeSize}px Override Nudge` : 'Layer Transform'}
                </h3>

                {isOverrideOn ? (
                  <div className="space-y-2">
                    <label className="block text-[11px] text-[#355270]">
                      <span className="flex justify-between">
                        <span>Offset X ({activeSize}px)</span>
                        <span className="font-mono tabular-nums">
                          {currentOverride?.layers[selectedLayer.id]?.offsetX ?? 0}px
                        </span>
                      </span>
                      <input
                        type="range"
                        min={-Math.round(activeSize / 2)}
                        max={Math.round(activeSize / 2)}
                        value={currentOverride?.layers[selectedLayer.id]?.offsetX ?? 0}
                        onChange={(e) =>
                          onUpdateOverrideLayer(activeSize, selectedLayer.id, {
                            offsetX: Number(e.target.value),
                          })
                        }
                        className="aero-range mt-1 w-full"
                      />
                    </label>
                    <label className="block text-[11px] text-[#355270]">
                      <span className="flex justify-between">
                        <span>Offset Y ({activeSize}px)</span>
                        <span className="font-mono tabular-nums">
                          {currentOverride?.layers[selectedLayer.id]?.offsetY ?? 0}px
                        </span>
                      </span>
                      <input
                        type="range"
                        min={-Math.round(activeSize / 2)}
                        max={Math.round(activeSize / 2)}
                        value={currentOverride?.layers[selectedLayer.id]?.offsetY ?? 0}
                        onChange={(e) =>
                          onUpdateOverrideLayer(activeSize, selectedLayer.id, {
                            offsetY: Number(e.target.value),
                          })
                        }
                        className="aero-range mt-1 w-full"
                      />
                    </label>
                    <label className="block text-[11px] text-[#355270]">
                      <span className="flex justify-between">
                        <span>Scale Multiplier</span>
                        <span className="font-mono tabular-nums">
                          {(currentOverride?.layers[selectedLayer.id]?.scale ?? 1).toFixed(2)}×
                        </span>
                      </span>
                      <input
                        type="range"
                        min={40}
                        max={180}
                        value={Math.round(
                          (currentOverride?.layers[selectedLayer.id]?.scale ?? 1) * 100,
                        )}
                        onChange={(e) =>
                          onUpdateOverrideLayer(activeSize, selectedLayer.id, {
                            scale: Number(e.target.value) / 100,
                          })
                        }
                        className="aero-range mt-1 w-full"
                      />
                    </label>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <label className="block text-[11px] text-[#355270]">
                      <span className="flex justify-between">
                        <span>Position X</span>
                        <span className="font-mono tabular-nums">
                          {Math.round(selectedLayer.transform.x)}px
                        </span>
                      </span>
                      <input
                        type="range"
                        min={-120}
                        max={120}
                        value={Math.round(selectedLayer.transform.x)}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            transform: { ...selectedLayer.transform, x: Number(e.target.value) },
                          })
                        }
                        className="aero-range mt-1 w-full"
                      />
                    </label>
                    <label className="block text-[11px] text-[#355270]">
                      <span className="flex justify-between">
                        <span>Position Y</span>
                        <span className="font-mono tabular-nums">
                          {Math.round(selectedLayer.transform.y)}px
                        </span>
                      </span>
                      <input
                        type="range"
                        min={-120}
                        max={120}
                        value={Math.round(selectedLayer.transform.y)}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            transform: { ...selectedLayer.transform, y: Number(e.target.value) },
                          })
                        }
                        className="aero-range mt-1 w-full"
                      />
                    </label>
                    <label className="block text-[11px] text-[#355270]">
                      <span className="flex justify-between">
                        <span>Scale</span>
                        <span className="font-mono tabular-nums">
                          {Math.round(selectedLayer.transform.scaleX * 100)}%
                        </span>
                      </span>
                      <input
                        type="range"
                        min={20}
                        max={220}
                        value={Math.round(selectedLayer.transform.scaleX * 100)}
                        onChange={(e) => {
                          const s = Number(e.target.value) / 100;
                          onUpdateLayer(selectedLayer.id, {
                            transform: { ...selectedLayer.transform, scaleX: s, scaleY: s },
                          });
                        }}
                        className="aero-range mt-1 w-full"
                      />
                    </label>
                    <label className="block text-[11px] text-[#355270]">
                      <span className="flex justify-between">
                        <span>Rotation</span>
                        <span className="font-mono tabular-nums">
                          {Math.round(selectedLayer.transform.rotation)}°
                        </span>
                      </span>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        value={Math.round(selectedLayer.transform.rotation)}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            transform: {
                              ...selectedLayer.transform,
                              rotation: Number(e.target.value),
                            },
                          })
                        }
                        className="aero-range mt-1 w-full"
                      />
                    </label>
                  </div>
                )}

                {/* Badge-specific controls */}
                {selectedLayer.type === 'badge' && selectedLayer.badge && (
                  <div className="border-t border-sky-900/10 pt-2.5 space-y-2">
                    <h4 className="text-xs font-semibold text-[#133252]">Emblem Finish</h4>
                    <div className="grid grid-cols-3 gap-1">
                      {(['aero', 'frosted', 'flat'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            onUpdateLayer(selectedLayer.id, {
                              badge: { ...selectedLayer.badge!, embossStyle: st },
                            })
                          }
                          className={`rounded py-1 text-[11px] font-medium capitalize cursor-pointer border ${
                            selectedLayer.badge!.embossStyle === st
                              ? 'aero-tab-active'
                              : 'bg-white/50 border-sky-900/12'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                    <label className="block text-[11px] text-[#355270]">
                      <span className="flex justify-between">
                        <span>Emblem Size</span>
                        <span className="font-mono tabular-nums">
                          {Math.round((selectedLayer.badge.sizeRatio ?? 0.34) * 100)}%
                        </span>
                      </span>
                      <input
                        type="range"
                        min={18}
                        max={70}
                        value={Math.round((selectedLayer.badge.sizeRatio ?? 0.34) * 100)}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            badge: {
                              ...selectedLayer.badge!,
                              sizeRatio: Number(e.target.value) / 100,
                            },
                          })
                        }
                        className="aero-range mt-1 w-full"
                      />
                    </label>
                  </div>
                )}

                {/* Text-specific controls */}
                {selectedLayer.type === 'text' && selectedLayer.text && (
                  <div className="border-t border-sky-900/10 pt-2.5 space-y-2">
                    <h4 className="text-xs font-semibold text-[#133252]">Text Content</h4>
                    <input
                      type="text"
                      value={selectedLayer.text.text}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, {
                          text: { ...selectedLayer.text!, text: e.target.value },
                        })
                      }
                      className="aero-inset w-full rounded px-2 py-1 text-xs text-[#102840]"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={selectedLayer.text.color}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            text: { ...selectedLayer.text!, color: e.target.value },
                          })
                        }
                        className="h-7 w-10 rounded border border-sky-900/20 bg-white p-0.5 cursor-pointer"
                      />
                      <input
                        type="range"
                        min={12}
                        max={96}
                        value={selectedLayer.text.fontSize}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            text: { ...selectedLayer.text!, fontSize: Number(e.target.value) },
                          })
                        }
                        className="aero-range flex-1"
                      />
                    </div>
                  </div>
                )}

                {/* Folder Back/Front open angle & tab side */}
                {(selectedLayer.type === 'folder-back' ||
                  selectedLayer.type === 'folder-front') &&
                  selectedLayer.folder && (
                    <div className="border-t border-sky-900/10 pt-2.5 space-y-2">
                      <label className="block text-[11px] text-[#355270]">
                        <span className="flex justify-between">
                          <span>Folder Openness</span>
                          <span className="font-mono tabular-nums">
                            {Math.round((selectedLayer.folder.openAngle ?? 0.5) * 100)}%
                          </span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={Math.round((selectedLayer.folder.openAngle ?? 0.5) * 100)}
                          onChange={(e) => {
                            const val = Number(e.target.value) / 100;
                            project.layers.forEach((l) => {
                              if (
                                l.folder &&
                                (l.type === 'folder-back' ||
                                  l.type === 'folder-front' ||
                                  l.type === 'folder-paper')
                              ) {
                                onUpdateLayer(l.id, { folder: { ...l.folder, openAngle: val } });
                              }
                            });
                          }}
                          className="aero-range mt-1 w-full"
                        />
                      </label>
                    </div>
                  )}
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
};
