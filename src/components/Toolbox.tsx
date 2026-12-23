import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Circle,
  Eraser,
  FolderOpen,
  Minus,
  MousePointer2,
  PaintBucket,
  Paintbrush,
  Pipette,
  Redo2,
  RectangleHorizontal,
  Square,
  Type,
  Undo2,
} from 'lucide-react';
import { ShapeSubTool, ToolId } from '../types/icon';

interface ToolboxProps {
  activeTool: ToolId;
  activeShapeSubtool: ShapeSubTool;
  brushColor: string;
  canUndo: boolean;
  canRedo: boolean;
  onSelectTool: (tool: ToolId) => void;
  onSelectShapeSubtool: (sub: ShapeSubTool) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSaveTemplate: () => void;
  onImportFile: () => void;
  onChangeColor: (hex: string) => void;
}

const PRIMARY_TOOLS: { id: Exclude<ToolId, ShapeSubTool>; label: string; shortcut: string; icon: React.ReactNode }[] = [
  { id: 'select', label: 'Pick / Move', shortcut: 'V', icon: <MousePointer2 className="h-4 w-4" /> },
  { id: 'brush', label: 'Brush', shortcut: 'B', icon: <Paintbrush className="h-4 w-4" /> },
  { id: 'eraser', label: 'Eraser', shortcut: 'E', icon: <Eraser className="h-4 w-4" /> },
  { id: 'fill', label: 'Flood Fill', shortcut: 'G', icon: <PaintBucket className="h-4 w-4" /> },
  { id: 'eyedropper', label: 'Eyedropper', shortcut: 'I', icon: <Pipette className="h-4 w-4" /> },
];

const SHAPE_SUBTOOLS: { id: ShapeSubTool; label: string; shortcut: string; icon: React.ReactNode }[] = [
  { id: 'rect', label: 'Rectangle', shortcut: 'R', icon: <Square className="h-4 w-4" /> },
  { id: 'roundRect', label: 'Rounded Rect', shortcut: 'U', icon: <RectangleHorizontal className="h-4 w-4" /> },
  { id: 'ellipse', label: 'Ellipse', shortcut: 'O', icon: <Circle className="h-4 w-4" /> },
  { id: 'line', label: 'Line', shortcut: 'L', icon: <Minus className="h-4 w-4 -rotate-45" /> },
];

export const Toolbox: React.FC<ToolboxProps> = ({
  activeTool,
  activeShapeSubtool,
  brushColor,
  canUndo,
  canRedo,
  onSelectTool,
  onSelectShapeSubtool,
  onUndo,
  onRedo,
  onSaveTemplate,
  onImportFile,
  onChangeColor,
}) => {
  const [flyoutOpen, setFlyoutOpen] = useState(false);
  const shapeGroupRef = useRef<HTMLDivElement | null>(null);

  const isShapeActive =
    activeTool === 'rect' ||
    activeTool === 'roundRect' ||
    activeTool === 'ellipse' ||
    activeTool === 'line';

  const currentShapeMeta =
    SHAPE_SUBTOOLS.find((s) => s.id === activeShapeSubtool) ?? SHAPE_SUBTOOLS[0];

  // Close flyout on outside click
  useEffect(() => {
    if (!flyoutOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (shapeGroupRef.current && !shapeGroupRef.current.contains(e.target as Node)) {
        setFlyoutOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [flyoutOpen]);

  return (
    <aside className="aero-panel relative z-20 flex w-[56px] shrink-0 flex-col items-center justify-between rounded-xl py-2.5 px-1.5">
      <div className="flex flex-col items-center gap-1">
        {PRIMARY_TOOLS.map((tool) => {
          const active = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => onSelectTool(tool.id)}
              title={`${tool.label} (${tool.shortcut})`}
              aria-label={tool.label}
              className={`flex h-9 w-9 items-center justify-center rounded-lg cursor-pointer transition-all ${
                active
                  ? 'aero-tab-active text-[var(--aero-accent-deep)]'
                  : 'text-[var(--aero-text)] opacity-80 hover:opacity-100 hover:bg-white/70'
              }`}
            >
              {tool.icon}
            </button>
          );
        })}

        {/* Merged Shape & Line Tool with Corner Flyout Arrow */}
        <div ref={shapeGroupRef} className="relative">
          <button
            type="button"
            onClick={() => {
              if (isShapeActive) {
                setFlyoutOpen((v) => !v);
              } else {
                onSelectTool(activeShapeSubtool);
              }
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              setFlyoutOpen((v) => !v);
            }}
            title={`${currentShapeMeta.label} (${currentShapeMeta.shortcut}) — Click corner arrow for shapes & line`}
            aria-label={`Shape tool: ${currentShapeMeta.label}`}
            className={`relative flex h-9 w-9 items-center justify-center rounded-lg cursor-pointer transition-all ${
              isShapeActive
                ? 'aero-tab-active text-[var(--aero-accent-deep)]'
                : 'text-[var(--aero-text)] opacity-80 hover:opacity-100 hover:bg-white/70'
            }`}
          >
            {currentShapeMeta.icon}
            {/* Crisp corner triangle arrow affordance */}
            <span
              onClick={(e) => {
                e.stopPropagation();
                onSelectTool(activeShapeSubtool);
                setFlyoutOpen((v) => !v);
              }}
              aria-hidden="true"
              className="absolute bottom-1 right-1 h-0 w-0 cursor-pointer border-b-[5px] border-l-[5px] border-b-current border-l-transparent opacity-75 hover:opacity-100"
            />
          </button>

          {flyoutOpen && (
            <div
              role="menu"
              aria-label="Shape subtools"
              className="aero-window absolute left-full top-0 z-40 ml-2 flex w-40 flex-col gap-0.5 rounded-lg p-1.5"
            >
              {SHAPE_SUBTOOLS.map((sub) => {
                const selected = activeShapeSubtool === sub.id && isShapeActive;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onSelectShapeSubtool(sub.id);
                      onSelectTool(sub.id);
                      setFlyoutOpen(false);
                    }}
                    className={`flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                      selected
                        ? 'aero-tab-active'
                        : 'text-[var(--aero-text)] hover:bg-white/70'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      {sub.icon}
                      {sub.label}
                    </span>
                    <span className="font-mono text-[10px] opacity-65">{sub.shortcut}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Text Tool */}
        <button
          type="button"
          onClick={() => onSelectTool('text')}
          title="Text Tool (T)"
          aria-label="Text Tool"
          className={`flex h-9 w-9 items-center justify-center rounded-lg cursor-pointer transition-all ${
            activeTool === 'text'
              ? 'aero-tab-active text-[var(--aero-accent-deep)]'
              : 'text-[var(--aero-text)] opacity-80 hover:opacity-100 hover:bg-white/70'
          }`}
        >
          <Type className="h-4 w-4" />
        </button>

        {/* Active Color Well */}
        <div className="mt-1.5 pt-2 border-t border-black/12 flex flex-col items-center">
          <label
            title={`Active color (${brushColor})`}
            className="h-7 w-7 cursor-pointer rounded-md border border-black/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_1px_3px_rgba(12,48,88,0.18)] overflow-hidden"
            style={{ backgroundColor: brushColor }}
          >
            <input
              type="color"
              value={brushColor}
              onChange={(e) => onChangeColor(e.target.value)}
              className="opacity-0 h-full w-full cursor-pointer"
            />
          </label>
        </div>
      </div>

      {/* History & Quick File Actions */}
      <div className="flex flex-col items-center gap-1 pt-2 border-t border-black/12">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--aero-text)] hover:bg-white/75 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
        >
          <Undo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo (Ctrl+Y)"
          aria-label="Redo"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--aero-text)] hover:bg-white/75 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
        >
          <Redo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onImportFile}
          title="Import PNG, SVG, JPG, or .ico"
          aria-label="Import file"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--aero-text)] hover:bg-white/75 cursor-pointer"
        >
          <FolderOpen className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onSaveTemplate}
          title="Save current icon to My Templates"
          aria-label="Save as template"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-emerald-700 hover:bg-emerald-50/80 cursor-pointer"
        >
          <BookmarkPlus className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
};
