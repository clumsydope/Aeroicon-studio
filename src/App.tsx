import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  AppView,
  BadgeId,
  CheckerMode,
  FolderStyle,
  ICO_SIZES,
  IconLayer,
  IconProject,
  IcoSize,
  LayerTransform,
  PresetTemplate,
  SavedTemplate,
  ShapeSubTool,
  SwatchTheme,
  TextLayerData,
  ToolId,
  UiThemeId,
} from './types/icon';
import {
  AERO_WALLPAPER_URL,
  SWATCH_THEMES,
  cloneLayers,
  createInitialProject,
  getActiveSwatch,
} from './data/presets';
import {
  preloadProjectImages,
  renderProjectDataUrl,
} from './utils/folderRenderer';
import { blobToDataUrl, decodeIco } from './utils/icoCodec';
import {
  loadActiveProject,
  loadCustomSwatches,
  loadSavedTemplates,
  saveActiveProject,
  saveCustomSwatches,
  saveSavedTemplates,
} from './utils/storage';
import { TopBar } from './components/TopBar';
import { Toolbox } from './components/Toolbox';
import { CanvasStage } from './components/CanvasStage';
import { InspectorPanel } from './components/InspectorPanel';
import { ResolutionStrip } from './components/ResolutionStrip';
import { TemplatesGallery } from './components/TemplatesGallery';
import { PreviewMode } from './components/PreviewMode';
import { ExportModal } from './components/ExportModal';

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function cloneProject(p: IconProject): IconProject {
  return {
    ...p,
    customSwatch: p.customSwatch ? { ...p.customSwatch } : undefined,
    layers: cloneLayers(p.layers),
    enabledSizes: [...p.enabledSizes],
    overrides: Object.fromEntries(
      Object.entries(p.overrides).map(([k, v]) => [
        k,
        v
          ? {
              ...v,
              layers: Object.fromEntries(
                Object.entries(v.layers).map(([lid, lo]) => [lid, { ...lo }]),
              ),
            }
          : undefined,
      ]),
    ) as IconProject['overrides'],
  };
}

export default function App() {
  const [view, setView] = useState<AppView>('editor');
  const [uiTheme, setUiTheme] = useState<UiThemeId>(() => {
    try {
      const saved = localStorage.getItem('aeroicon_ui_theme_v1');
      if (saved === 'bauhaus' || saved === 'plasma' || saved === 'aero') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'aero';
  });
  const [project, setProject] = useState<IconProject>(() => createInitialProject());
  const [history, setHistory] = useState<{ past: IconProject[]; future: IconProject[] }>({
    past: [],
    future: [],
  });
  const [activeSize, setActiveSize] = useState<IcoSize>(256);
  const [activeTool, setActiveTool] = useState<ToolId>('select');
  const [activeShapeSubtool, setActiveShapeSubtool] = useState<ShapeSubTool>('roundRect');
  const [autoSelect, setAutoSelect] = useState(true);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [savedTemplates, setSavedTemplates] = useState<SavedTemplate[]>([]);
  const [customSwatches, setCustomSwatches] = useState<SwatchTheme[]>([]);

  // Tool options
  const [brushColor, setBrushColor] = useState('#1d74cc');
  const [brushSize, setBrushSize] = useState(10);
  const [brushOpacity, setBrushOpacity] = useState(1);
  const [brushHardPixel, setBrushHardPixel] = useState(false);
  const [fillTolerance, setFillTolerance] = useState(28);
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [shapeFilled, setShapeFilled] = useState(true);

  // Canvas view settings
  const [zoom, setZoom] = useState(110);
  const [showGrid, setShowGrid] = useState(true);
  const [checkerMode, setCheckerMode] = useState<CheckerMode>('light');
  const [renderTick, setRenderTick] = useState(0);
  const [textFocusTick, setTextFocusTick] = useState(0);

  // Modals & notifications
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [saveTemplateName, setSaveTemplateName] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const dragSnapshotRef = useRef<IconProject | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const handleChangeUiTheme = useCallback(
    (nextTheme: UiThemeId) => {
      setUiTheme(nextTheme);
      try {
        localStorage.setItem('aeroicon_ui_theme_v1', nextTheme);
      } catch {
        // Ignore storage errors
      }
      const label =
        nextTheme === 'bauhaus'
          ? 'Bauhaus Material'
          : nextTheme === 'plasma'
          ? 'KDE Plasma Breeze Light'
          : 'Windows 7 Frutiger Aero';
      showToast(`Switched workspace to ${label}`);
    },
    [showToast],
  );

  // Load persisted state from IndexedDB on boot
  useEffect(() => {
    let active = true;
    (async () => {
      const [storedProj, storedTpls, storedSwatches] = await Promise.all([
        loadActiveProject(),
        loadSavedTemplates(),
        loadCustomSwatches(),
      ]);
      if (!active) return;
      if (storedProj && Array.isArray(storedProj.layers) && storedProj.layers.length > 0) {
        await preloadProjectImages(storedProj);
        setProject(storedProj);
        setSelectedLayerId(storedProj.layers[storedProj.layers.length - 1]?.id ?? null);
      } else {
        setSelectedLayerId((prev) => prev ?? project.layers[project.layers.length - 1]?.id ?? null);
      }
      setSavedTemplates(storedTpls);
      setCustomSwatches(storedSwatches);
      setHydrated(true);
      setRenderTick((t) => t + 1);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Auto-save active project locally when updated
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      saveActiveProject(project);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [project, hydrated]);

  // Helper to commit a project state mutation with undo history
  const commitProject = useCallback(
    (updater: (prev: IconProject) => IconProject, recordHistory = true) => {
      setProject((prev) => {
        const next = updater(cloneProject(prev));
        next.updatedAt = Date.now();
        if (recordHistory) {
          setHistory((h) => ({
            past: [...h.past.slice(-29), cloneProject(prev)],
            future: [],
          }));
        }
        return next;
      });
      setRenderTick((t) => t + 1);
    },
    [],
  );

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.past.length === 0) return h;
      const previous = h.past[h.past.length - 1];
      setProject((current) => {
        preloadProjectImages(previous).then(() => setRenderTick((t) => t + 1));
        return previous;
      });
      return {
        past: h.past.slice(0, -1),
        future: [cloneProject(project), ...h.future.slice(0, 29)],
      };
    });
  }, [project]);

  const handleRedo = useCallback(() => {
    setHistory((h) => {
      if (h.future.length === 0) return h;
      const next = h.future[0];
      setProject(() => {
        preloadProjectImages(next).then(() => setRenderTick((t) => t + 1));
        return next;
      });
      return {
        past: [...h.past.slice(-29), cloneProject(project)],
        future: h.future.slice(1),
      };
    });
  }, [project]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (view !== 'editor') return;
      const key = e.key.toLowerCase();
      if (key === 'v') setActiveTool('select');
      else if (key === 'b') setActiveTool('brush');
      else if (key === 'e') setActiveTool('eraser');
      else if (key === 'g') setActiveTool('fill');
      else if (key === 'i') setActiveTool('eyedropper');
      else if (key === 'l') {
        setActiveShapeSubtool('line');
        setActiveTool('line');
      } else if (key === 'r') {
        setActiveShapeSubtool('rect');
        setActiveTool('rect');
      } else if (key === 'u') {
        setActiveShapeSubtool('roundRect');
        setActiveTool('roundRect');
      } else if (key === 'o') {
        setActiveShapeSubtool('ellipse');
        setActiveTool('ellipse');
      } else if (key === 't') setActiveTool('text');
      else if (key === '[') setBrushSize((s) => Math.max(1, s - 2));
      else if (key === ']') setBrushSize((s) => Math.min(48, s + 2));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [view, handleUndo, handleRedo]);

  // Layer actions
  const handleUpdateLayer = (id: string, patch: Partial<IconLayer>, commit = true) => {
    commitProject((p) => {
      p.layers = p.layers.map((l) => (l.id === id ? { ...l, ...patch } : l));
      return p;
    }, commit);
  };

  const handleMoveLayerOrder = (id: string, dir: 'up' | 'down') => {
    commitProject((p) => {
      const idx = p.layers.findIndex((l) => l.id === id);
      if (idx === -1) return p;
      const swap = dir === 'up' ? idx + 1 : idx - 1;
      if (swap < 0 || swap >= p.layers.length) return p;
      const copy = [...p.layers];
      [copy[idx], copy[swap]] = [copy[swap], copy[idx]];
      p.layers = copy;
      return p;
    });
  };

  const handleDuplicateLayer = (id: string) => {
    const newId = makeId('layer');
    commitProject((p) => {
      const idx = p.layers.findIndex((l) => l.id === id);
      if (idx === -1) return p;
      const dup = cloneLayers([p.layers[idx]])[0];
      dup.id = newId;
      dup.name = `${dup.name} Copy`;
      dup.transform.x += 6;
      dup.transform.y += 6;
      p.layers.splice(idx + 1, 0, dup);
      return p;
    });
    setSelectedLayerId(newId);
    showToast('Duplicated layer');
  };

  const handleDeleteLayer = (id: string) => {
    commitProject((p) => {
      p.layers = p.layers.filter((l) => l.id !== id);
      return p;
    });
    setSelectedLayerId((prev) => {
      if (prev !== id) return prev;
      const remaining = project.layers.filter((l) => l.id !== id);
      return remaining[remaining.length - 1]?.id ?? null;
    });
  };

  const handleAddLayer = (kind: 'pixel' | 'badge' | 'text' | 'shape') => {
    const id = makeId(kind);
    const layer: IconLayer =
      kind === 'pixel'
        ? {
            id,
            name: 'Paint Layer',
            type: 'pixel',
            visible: true,
            locked: false,
            opacity: 1,
            blendMode: 'source-over',
            transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 },
            raster: { dataUrl: '' },
          }
        : kind === 'badge'
        ? {
            id,
            name: 'Emblem Overlay',
            type: 'badge',
            visible: true,
            locked: false,
            opacity: 1,
            blendMode: 'source-over',
            transform: { x: 46, y: 46, scaleX: 1, scaleY: 1, rotation: 0 },
            badge: {
              badgeId: 'spark',
              useThemeColors: false,
              fillColor: brushColor,
              accentColor: '#ffffff',
              sizeRatio: 0.24,
              embossStyle: 'frosted',
              dropShadow: true,
              outlineWidth: 2,
            },
          }
        : kind === 'text'
        ? {
            id,
            name: 'Text Label',
            type: 'text',
            visible: true,
            locked: false,
            opacity: 1,
            blendMode: 'source-over',
            transform: { x: 0, y: 38, scaleX: 1, scaleY: 1, rotation: 0 },
            text: {
              text: 'WIN',
              fontFamily: 'Outfit',
              fontSize: 36,
              fontWeight: 700,
              color: '#ffffff',
              strokeColor: 'rgba(10, 40, 74, 0.72)',
              strokeWidth: 2,
              shadow: true,
            },
          }
        : {
            id,
            name: 'Gloss Shape',
            type: 'shape',
            visible: true,
            locked: false,
            opacity: 0.85,
            blendMode: 'source-over',
            transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 },
            shape: {
              kind: 'roundRect',
              x1: 72,
              y1: 112,
              x2: 184,
              y2: 182,
              fillColor: brushColor,
              strokeColor: '#ffffff',
              strokeWidth: 3,
              filled: true,
              cornerRadius: 16,
            },
          };

    commitProject((p) => {
      p.layers.push(layer);
      return p;
    });
    setSelectedLayerId(id);
    if (kind === 'pixel') setActiveTool('brush');
  };

  const handleEnsurePixelLayerAndDraw = (): string => {
    const id = makeId('pixel');
    const newLayer: IconLayer = {
      id,
      name: 'Paint Layer',
      type: 'pixel',
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'source-over',
      transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 },
      raster: { dataUrl: '' },
    };
    setProject((prev) => ({
      ...prev,
      layers: [...prev.layers, newLayer],
    }));
    setSelectedLayerId(id);
    return id;
  };

  const handleCommitLayerRaster = async (layerId: string, dataUrl: string) => {
    const img = new Image();
    img.src = dataUrl;
    await new Promise<void>((res) => {
      if (img.complete) res();
      else img.onload = () => res();
    });
    await preloadProjectImages({
      ...project,
      layers: [{ ...createInitialProject().layers[0], raster: { dataUrl } }],
    });
    commitProject((p) => {
      p.layers = p.layers.map((l) => (l.id === layerId ? { ...l, raster: { dataUrl } } : l));
      return p;
    });
  };

  const handleCommitPixelOverlay = async (size: IcoSize, dataUrl: string) => {
    await preloadProjectImages({
      ...project,
      overrides: { [size]: { enabled: true, smoothing: 'pixelated', layers: {}, pixelOverlayDataUrl: dataUrl } },
    });
    commitProject((p) => {
      const prev = p.overrides[size] ?? {
        enabled: true,
        smoothing: size <= 32 ? 'pixelated' : 'smooth',
        layers: {},
      };
      p.overrides[size] = { ...prev, enabled: true, pixelOverlayDataUrl: dataUrl };
      return p;
    });
  };

  const handleCreateShapeLayer = (
    kind: 'line' | 'rect' | 'roundRect' | 'ellipse',
    x1: number,
    y1: number,
    x2: number,
    y2: number,
  ) => {
    const id = makeId('shape');
    commitProject((p) => {
      p.layers.push({
        id,
        name: kind === 'line' ? 'Line' : kind === 'ellipse' ? 'Ellipse' : 'Rectangle',
        type: 'shape',
        visible: true,
        locked: false,
        opacity: brushOpacity,
        blendMode: 'source-over',
        transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 },
        shape: {
          kind,
          x1,
          y1,
          x2,
          y2,
          fillColor: brushColor,
          strokeColor: brushColor,
          strokeWidth,
          filled: shapeFilled,
          cornerRadius: kind === 'roundRect' ? 14 : 0,
        },
      });
      return p;
    });
    setSelectedLayerId(id);
  };

  const handleSelectShapeSubtool = (sub: ShapeSubTool) => {
    setActiveShapeSubtool(sub);
    setActiveTool(sub);
  };

  const handleCreateTextAt = (x: number, y: number) => {
    const id = makeId('text');
    commitProject((p) => {
      p.layers.push({
        id,
        name: 'Text Label',
        type: 'text',
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: 'source-over',
        transform: { x: x - 128, y: y - 128, scaleX: 1, scaleY: 1, rotation: 0 },
        text: {
          text: 'Text',
          fontFamily: 'Outfit',
          fontSize: 34,
          fontWeight: 700,
          italic: false,
          underline: false,
          color: brushColor,
          strokeColor: '#ffffff',
          strokeWidth: 2,
          shadow: true,
        },
      });
      return p;
    });
    setSelectedLayerId(id);
    setActiveTool('select');
    setTextFocusTick((t) => t + 1);
  };

  const handleUpdateTextLayer = (layerId: string, patch: Partial<TextLayerData>) => {
    commitProject((p) => {
      p.layers = p.layers.map((l) =>
        l.id === layerId && l.type === 'text' && l.text
          ? { ...l, text: { ...l.text, ...patch } }
          : l,
      );
      return p;
    }, false);
  };

  const handleTransformLayer = (
    layerId: string,
    patch: Partial<LayerTransform>,
    commit: boolean,
  ) => {
    if (commit) {
      if (dragSnapshotRef.current) {
        const snap = dragSnapshotRef.current;
        dragSnapshotRef.current = null;
        setHistory((h) => ({ past: [...h.past.slice(-29), snap], future: [] }));
      }
      return;
    }
    if (!dragSnapshotRef.current) {
      dragSnapshotRef.current = cloneProject(project);
    }
    setProject((p) => {
      const next = cloneProject(p);
      const layer = next.layers.find((l) => l.id === layerId);
      if (layer && !layer.locked) {
        layer.transform = { ...layer.transform, ...patch };
      }
      return next;
    });
    setRenderTick((t) => t + 1);
  };

  const handleMoveSelectedLayer = (
    dxMaster: number,
    dyMaster: number,
    commit: boolean,
    targetLayerId?: string,
  ) => {
    const id = targetLayerId ?? selectedLayerId;
    if (!id) return;
    if (commit) {
      if (dragSnapshotRef.current) {
        const snap = dragSnapshotRef.current;
        dragSnapshotRef.current = null;
        setHistory((h) => ({ past: [...h.past.slice(-29), snap], future: [] }));
      }
      return;
    }
    if (!dragSnapshotRef.current) {
      dragSnapshotRef.current = cloneProject(project);
    }
    const ov = project.overrides[activeSize];
    if (ov?.enabled) {
      const ratio = activeSize / 256;
      setProject((p) => {
        const next = cloneProject(p);
        const curOv = next.overrides[activeSize]!;
        const lo = curOv.layers[id] ?? {};
        curOv.layers[id] = {
          ...lo,
          offsetX: (lo.offsetX ?? 0) + dxMaster * ratio,
          offsetY: (lo.offsetY ?? 0) + dyMaster * ratio,
        };
        return next;
      });
    } else {
      setProject((p) => {
        const next = cloneProject(p);
        const layer = next.layers.find((l) => l.id === id);
        if (layer && !layer.locked) {
          layer.transform.x += dxMaster;
          layer.transform.y += dyMaster;
        }
        return next;
      });
    }
    setRenderTick((t) => t + 1);
  };

  // Theme & folder template controls
  const handleSelectSwatchTheme = (theme: SwatchTheme) => {
    commitProject((p) => {
      if (theme.isCustom) {
        p.swatchThemeId = 'custom';
        p.customSwatch = { ...theme };
      } else {
        p.swatchThemeId = theme.id;
        p.customSwatch = undefined;
      }
      return p;
    });
  };

  const handleUpdateCustomSwatch = (patch: Partial<SwatchTheme>) => {
    commitProject((p) => {
      const base = getActiveSwatch(p);
      p.swatchThemeId = 'custom';
      p.customSwatch = { ...base, ...patch, id: 'custom', name: 'Custom Theme', isCustom: true };
      return p;
    }, false);
  };

  const handleSaveCustomSwatch = async (name: string) => {
    const current = getActiveSwatch(project);
    const saved: SwatchTheme = {
      ...current,
      id: makeId('swatch'),
      name,
      isCustom: true,
    };
    const next = [...customSwatches, saved];
    setCustomSwatches(next);
    await saveCustomSwatches(next);
    commitProject((p) => {
      p.swatchThemeId = saved.id;
      p.customSwatch = saved;
      return p;
    });
    showToast(`Saved swatch theme "${name}"`);
  };

  const handleChangeFolderStyle = (style: FolderStyle) => {
    commitProject((p) => {
      p.layers = p.layers.map((l) =>
        l.folder &&
        (l.type === 'folder-back' || l.type === 'folder-front' || l.type === 'folder-paper')
          ? { ...l, folder: { ...l.folder, style } }
          : l,
      );
      return p;
    });
  };

  const handleChangePaperStyle = (
    paperStyle: 'sheets' | 'photo' | 'disc' | 'code' | 'music' | 'none',
  ) => {
    commitProject((p) => {
      p.layers = p.layers.map((l) =>
        l.type === 'folder-paper' && l.folder
          ? {
              ...l,
              visible: paperStyle !== 'none',
              folder: { ...l.folder, paperStyle },
            }
          : l,
      );
      return p;
    });
  };

  const handleChangeBadge = (badgeId: BadgeId) => {
    commitProject((p) => {
      const existing = p.layers.find((l) => l.type === 'badge');
      if (badgeId === 'none') {
        if (existing) p.layers = p.layers.filter((l) => l.id !== existing.id);
      } else if (existing && existing.badge) {
        p.layers = p.layers.map((l) =>
          l.id === existing.id
            ? { ...l, name: `Emblem (${badgeId})`, badge: { ...l.badge!, badgeId } }
            : l,
        );
      } else {
        const id = makeId('badge');
        p.layers.push({
          id,
          name: `Emblem (${badgeId})`,
          type: 'badge',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'source-over',
          transform: { x: 0, y: 18, scaleX: 1, scaleY: 1, rotation: 0 },
          badge: {
            badgeId,
            useThemeColors: true,
            sizeRatio: 0.34,
            dropShadow: true,
            embossStyle: 'aero',
            outlineWidth: 2,
          },
        });
      }
      return p;
    });
  };

  // Per-resolution overrides
  const handleToggleOverrideForSize = (size: IcoSize) => {
    commitProject((p) => {
      const cur = p.overrides[size];
      if (cur?.enabled) {
        p.overrides[size] = { ...cur, enabled: false };
      } else {
        p.overrides[size] = {
          enabled: true,
          smoothing: cur?.smoothing ?? (size <= 32 ? 'pixelated' : 'smooth'),
          layers: cur?.layers ?? {},
          pixelOverlayDataUrl: cur?.pixelOverlayDataUrl,
        };
      }
      return p;
    });
  };

  const handleResetOverrideForSize = (size: IcoSize) => {
    commitProject((p) => {
      delete p.overrides[size];
      return p;
    });
    showToast(`Reset ${size}×${size} back to Master composition`);
  };

  const handleUpdateOverrideLayer = (
    size: IcoSize,
    layerId: string,
    patch: { visible?: boolean; offsetX?: number; offsetY?: number; scale?: number; opacity?: number },
  ) => {
    commitProject((p) => {
      const ov = p.overrides[size] ?? {
        enabled: true,
        smoothing: size <= 32 ? 'pixelated' : 'smooth',
        layers: {},
      };
      ov.enabled = true;
      ov.layers[layerId] = { ...(ov.layers[layerId] ?? {}), ...patch };
      p.overrides[size] = ov;
      return p;
    }, false);
  };

  const handleUpdateOverrideSmoothing = (size: IcoSize, smoothing: 'smooth' | 'pixelated') => {
    commitProject((p) => {
      const ov = p.overrides[size];
      if (ov) ov.smoothing = smoothing;
      return p;
    });
  };

  const handleClearOverrideOverlay = (size: IcoSize) => {
    commitProject((p) => {
      const ov = p.overrides[size];
      if (ov) ov.pixelOverlayDataUrl = undefined;
      return p;
    });
    showToast(`Cleared ${size}px pixel retouch overlay`);
  };

  const handleToggleIncludeSize = (size: IcoSize) => {
    commitProject((p) => {
      if (p.enabledSizes.includes(size)) {
        if (p.enabledSizes.length <= 1) return p;
        p.enabledSizes = p.enabledSizes.filter((s) => s !== size);
      } else {
        p.enabledSizes = [...p.enabledSizes, size].sort((a, b) => a - b);
      }
      return p;
    });
  };

  // File import (PNG, SVG, JPG, WebP, ICO, JSON)
  const handleImportFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';

    try {
      if (ext === 'json') {
        const text = await file.text();
        const parsed = JSON.parse(text) as IconProject;
        if (!Array.isArray(parsed.layers)) throw new Error('Invalid project JSON');
        await preloadProjectImages(parsed);
        commitProject(() => parsed);
        setSelectedLayerId(parsed.layers[parsed.layers.length - 1]?.id ?? null);
        setView('editor');
        showToast(`Loaded project "${parsed.name}"`);
        return;
      }

      if (ext === 'ico') {
        const buffer = await file.arrayBuffer();
        const frames = await decodeIco(buffer);
        if (frames.length === 0) throw new Error('No readable frames found inside .ico file');
        const largest = frames[0];
        const newLayer: IconLayer = {
          id: makeId('ico'),
          name: file.name.replace(/\.ico$/i, ''),
          type: 'image',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'source-over',
          transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 },
          raster: { dataUrl: largest.dataUrl },
        };
        const nextOverrides: IconProject['overrides'] = {};
        for (const f of frames) {
          if (ICO_SIZES.includes(f.width as IcoSize) && f.width !== largest.width) {
            nextOverrides[f.width as IcoSize] = {
              enabled: true,
              smoothing: f.width <= 32 ? 'pixelated' : 'smooth',
              layers: { [newLayer.id]: { visible: false } },
              pixelOverlayDataUrl: f.dataUrl,
            };
          }
        }
        const importedProject: IconProject = {
          id: makeId('proj'),
          name: file.name.replace(/\.ico$/i, ''),
          swatchThemeId: 'aero-sky',
          layers: [newLayer],
          enabledSizes: [...ICO_SIZES],
          encodeSmallAsPng: false,
          overrides: nextOverrides,
          updatedAt: Date.now(),
        };
        await preloadProjectImages(importedProject);
        commitProject(() => importedProject);
        setSelectedLayerId(newLayer.id);
        setView('editor');
        showToast(`Imported ${frames.length} frame(s) from ${file.name}`);
        return;
      }

      // Image import (PNG, SVG, JPG, WebP)
      const dataUrl = await blobToDataUrl(file);
      const id = makeId('img');
      await preloadProjectImages({
        ...project,
        layers: [{ ...createInitialProject().layers[0], raster: { dataUrl } }],
      });
      commitProject((p) => {
        p.layers.push({
          id,
          name: file.name.replace(/\.[^.]+$/, ''),
          type: 'image',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'source-over',
          transform: { x: 0, y: 0, scaleX: 0.72, scaleY: 0.72, rotation: 0 },
          raster: { dataUrl },
        });
        return p;
      });
      setSelectedLayerId(id);
      setView('editor');
      showToast(`Added "${file.name}" as transparent layer`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to import file');
    }
  };

  // Templates Gallery actions
  const handleLoadPreset = (tpl: PresetTemplate, swatchOverrideId?: string) => {
    const themeId = swatchOverrideId || tpl.swatchThemeId;
    const customMatch = customSwatches.find((s) => s.id === themeId);
    const presetMatch = SWATCH_THEMES.find((s) => s.id === themeId);
    commitProject(() => ({
      id: makeId('proj'),
      name: tpl.name,
      swatchThemeId: customMatch ? 'custom' : presetMatch ? presetMatch.id : 'aero-sky',
      customSwatch: customMatch ? { ...customMatch } : undefined,
      layers: cloneLayers(tpl.layers),
      enabledSizes: [...ICO_SIZES],
      encodeSmallAsPng: project.encodeSmallAsPng,
      overrides: {},
      updatedAt: Date.now(),
    }));
    setSelectedLayerId(tpl.layers[tpl.layers.length - 1]?.id ?? null);
    setActiveSize(256);
    setView('editor');
    showToast(`Opened template "${tpl.name}"`);
  };

  const handleLoadSaved = async (saved: SavedTemplate) => {
    await preloadProjectImages(saved.project);
    commitProject(() => cloneProject(saved.project));
    setSelectedLayerId(saved.project.layers[saved.project.layers.length - 1]?.id ?? null);
    setView('editor');
    showToast(`Opened saved template "${saved.name}"`);
  };

  const handleConfirmSaveTemplate = async () => {
    const name = saveTemplateName.trim() || project.name || 'Custom Folder';
    const thumb = renderProjectDataUrl(project, 128, false);
    const entry: SavedTemplate = {
      id: makeId('saved'),
      name,
      category: 'My Templates',
      project: cloneProject({ ...project, name }),
      thumbnailDataUrl: thumb,
      createdAt: Date.now(),
    };
    const next = [entry, ...savedTemplates];
    setSavedTemplates(next);
    await saveSavedTemplates(next);
    setSaveDialogOpen(false);
    setSaveTemplateName('');
    showToast(`Saved "${name}" to My Templates`);
  };

  const handleDeleteSaved = async (id: string) => {
    const next = savedTemplates.filter((s) => s.id !== id);
    setSavedTemplates(next);
    await saveSavedTemplates(next);
    showToast('Removed saved template');
  };

  const handleDuplicateSaved = async (saved: SavedTemplate) => {
    const copy: SavedTemplate = {
      ...saved,
      id: makeId('saved'),
      name: `${saved.name} Copy`,
      createdAt: Date.now(),
      project: cloneProject(saved.project),
    };
    const next = [copy, ...savedTemplates];
    setSavedTemplates(next);
    await saveSavedTemplates(next);
    showToast(`Duplicated "${saved.name}"`);
  };

  return (
    <div
      data-theme={uiTheme}
      className={`relative flex h-screen w-screen flex-col overflow-hidden transition-colors duration-200 ${
        uiTheme === 'bauhaus'
          ? 'studio-bg-bauhaus'
          : uiTheme === 'plasma'
          ? 'studio-bg-plasma'
          : ''
      }`}
      style={
        uiTheme === 'aero'
          ? {
              backgroundImage: `url(${AERO_WALLPAPER_URL})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }
          : undefined
      }
    >
      {/* Hidden file inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".png,.svg,.jpg,.jpeg,.webp,.ico,.json"
        className="hidden"
        onChange={(e) => {
          handleImportFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={jsonInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={(e) => {
          handleImportFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Persistent Windows 7 Aero Glass Top Bar */}
      <TopBar
        activeView={view}
        onChangeView={setView}
        onOpenExport={() => setIsExportOpen(true)}
      />

      {/* Main Workspace Switcher */}
      <main className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
        {view === 'editor' && (
          <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 overflow-hidden">
            {/* Project Name & Workspace Theme Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-1">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={project.name}
                  onChange={(e) =>
                    setProject((p) => ({ ...p, name: e.target.value, updatedAt: Date.now() }))
                  }
                  aria-label="Project name"
                  className="aero-inset rounded-md px-2.5 py-1 text-sm font-semibold text-[var(--aero-text)] focus:outline-none focus:ring-1 focus:ring-sky-500"
                />
                <span className="text-xs text-[var(--aero-text)] opacity-80 font-medium">
                  Saved offline locally
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div
                  role="group"
                  aria-label="Editor workspace theme"
                  className="flex items-center gap-1 rounded-md bg-white/50 p-0.5 border border-black/15"
                >
                  {(
                    [
                      ['aero', 'Aero'],
                      ['bauhaus', 'Bauhaus'],
                      ['plasma', 'Plasma'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleChangeUiTheme(id)}
                      className={`rounded px-2.5 py-0.5 text-xs font-semibold cursor-pointer whitespace-nowrap transition-all ${
                        uiTheme === id
                          ? 'aero-tab-active'
                          : 'text-[var(--aero-text)] opacity-75 hover:opacity-100 hover:bg-white/60'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="hidden md:flex items-center gap-1.5 text-xs text-[var(--aero-text)] opacity-85 font-medium">
                  <span>Tool:</span>
                  <span className="capitalize font-semibold">{activeTool}</span>
                </div>
              </div>
            </div>

            {/* 3-Column Studio */}
            <div className="flex min-h-0 flex-1 gap-3 overflow-hidden">
              <Toolbox
                activeTool={activeTool}
                activeShapeSubtool={activeShapeSubtool}
                brushColor={brushColor}
                canUndo={history.past.length > 0}
                canRedo={history.future.length > 0}
                onSelectTool={setActiveTool}
                onSelectShapeSubtool={handleSelectShapeSubtool}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onSaveTemplate={() => {
                  setSaveTemplateName(project.name);
                  setSaveDialogOpen(true);
                }}
                onImportFile={() => fileInputRef.current?.click()}
                onChangeColor={setBrushColor}
              />

              <CanvasStage
                project={project}
                activeSize={activeSize}
                activeTool={activeTool}
                activeShapeSubtool={activeShapeSubtool}
                selectedLayerId={selectedLayerId}
                autoSelect={autoSelect}
                brushColor={brushColor}
                brushSize={brushSize}
                brushOpacity={brushOpacity}
                brushHardPixel={brushHardPixel}
                fillTolerance={fillTolerance}
                strokeWidth={strokeWidth}
                shapeFilled={shapeFilled}
                zoom={zoom}
                showGrid={showGrid}
                checkerMode={checkerMode}
                renderTick={renderTick}
                textFocusTick={textFocusTick}
                onChangeZoom={setZoom}
                onToggleGrid={() => setShowGrid((g) => !g)}
                onChangeChecker={setCheckerMode}
                onToggleAutoSelect={setAutoSelect}
                onSelectShapeSubtool={handleSelectShapeSubtool}
                onSelectLayer={setSelectedLayerId}
                onPickColor={(hex) => {
                  setBrushColor(hex);
                  setActiveTool('brush');
                  showToast(`Picked ${hex}`);
                }}
                onCommitPixelOverlay={handleCommitPixelOverlay}
                onCommitLayerRaster={handleCommitLayerRaster}
                onCreateShapeLayer={handleCreateShapeLayer}
                onCreateTextAt={handleCreateTextAt}
                onMoveSelectedLayer={handleMoveSelectedLayer}
                onTransformLayer={handleTransformLayer}
                onUpdateTextLayer={handleUpdateTextLayer}
                onEnsurePixelLayerAndDraw={handleEnsurePixelLayerAndDraw}
                onDropFiles={handleImportFiles}
                onToggleOverrideForSize={handleToggleOverrideForSize}
                onResetOverrideForSize={handleResetOverrideForSize}
                onSetBrushColor={setBrushColor}
                onSetBrushSize={setBrushSize}
                onSetBrushOpacity={setBrushOpacity}
                onSetBrushHardPixel={setBrushHardPixel}
                onSetFillTolerance={setFillTolerance}
                onSetStrokeWidth={setStrokeWidth}
                onSetShapeFilled={setShapeFilled}
                onNotify={showToast}
              />

              <InspectorPanel
                project={project}
                activeSize={activeSize}
                activeTool={activeTool}
                selectedLayerId={selectedLayerId}
                customSwatches={customSwatches}
                brushColor={brushColor}
                brushSize={brushSize}
                brushOpacity={brushOpacity}
                brushHardPixel={brushHardPixel}
                fillTolerance={fillTolerance}
                strokeWidth={strokeWidth}
                shapeFilled={shapeFilled}
                onSelectLayer={setSelectedLayerId}
                onUpdateLayer={handleUpdateLayer}
                onMoveLayerOrder={handleMoveLayerOrder}
                onDuplicateLayer={handleDuplicateLayer}
                onDeleteLayer={handleDeleteLayer}
                onAddLayer={handleAddLayer}
                onTriggerImageImport={() => fileInputRef.current?.click()}
                onSelectSwatchTheme={handleSelectSwatchTheme}
                onUpdateCustomSwatch={handleUpdateCustomSwatch}
                onSaveCustomSwatch={handleSaveCustomSwatch}
                onChangeFolderStyle={handleChangeFolderStyle}
                onChangePaperStyle={handleChangePaperStyle}
                onChangeBadge={handleChangeBadge}
                onSetBrushColor={setBrushColor}
                onSetBrushSize={setBrushSize}
                onSetBrushOpacity={setBrushOpacity}
                onSetBrushHardPixel={setBrushHardPixel}
                onSetFillTolerance={setFillTolerance}
                onSetStrokeWidth={setStrokeWidth}
                onSetShapeFilled={setShapeFilled}
                onUpdateOverrideLayer={handleUpdateOverrideLayer}
                onUpdateOverrideSmoothing={handleUpdateOverrideSmoothing}
                onClearOverrideOverlay={handleClearOverrideOverlay}
              />
            </div>

            {/* Bottom 7-Size Windows ICO Frame Strip */}
            <ResolutionStrip
              project={project}
              activeSize={activeSize}
              renderTick={renderTick}
              onSelectSize={setActiveSize}
              onToggleIncludeSize={handleToggleIncludeSize}
            />
          </div>
        )}

        {view === 'templates' && (
          <TemplatesGallery
            uiTheme={uiTheme}
            savedTemplates={savedTemplates}
            customSwatches={customSwatches}
            onChangeUiTheme={handleChangeUiTheme}
            onLoadPreset={handleLoadPreset}
            onLoadSaved={handleLoadSaved}
            onDeleteSaved={handleDeleteSaved}
            onDuplicateSaved={handleDuplicateSaved}
            onSaveCurrentAsTemplate={() => {
              setSaveTemplateName(project.name);
              setSaveDialogOpen(true);
            }}
            onImportProjectJson={() => jsonInputRef.current?.click()}
          />
        )}

        {view === 'preview' && (
          <PreviewMode
            project={project}
            renderTick={renderTick}
            onJumpToSize={(sz) => {
              setActiveSize(sz);
              setView('editor');
            }}
          />
        )}
      </main>

      {/* Export Dialog */}
      <ExportModal
        project={project}
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        onToggleIncludeSize={handleToggleIncludeSize}
        onToggleEncodeSmallAsPng={(val) =>
          commitProject((p) => {
            p.encodeSmallAsPng = val;
            return p;
          })
        }
        onExportComplete={showToast}
      />

      {/* Save Custom Template Dialog */}
      {saveDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#09233e]/40 backdrop-blur-sm p-4">
          <div className="aero-window w-full max-w-sm rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-sky-900/15 bg-white/55 px-4 py-3">
              <h2 className="font-display text-base font-bold text-[#0c2d50]">
                Save to My Templates
              </h2>
              <button
                type="button"
                onClick={() => setSaveDialogOpen(false)}
                className="aero-btn-glass rounded p-1 cursor-pointer"
                aria-label="Close save dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <label className="block text-xs font-semibold text-[#183858]">
                Template Name
                <input
                  type="text"
                  autoFocus
                  value={saveTemplateName}
                  onChange={(e) => setSaveTemplateName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleConfirmSaveTemplate();
                  }}
                  placeholder="e.g. Cyan Projects Folder"
                  className="aero-inset mt-1.5 w-full rounded-md px-3 py-1.5 text-sm text-[#102943]"
                />
              </label>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSaveDialogOpen(false)}
                  className="aero-btn-glass rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSaveTemplate}
                  className="aero-btn-emerald flex items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  Save Template
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="aero-window fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold text-[#0d3054] shadow-lg"
        >
          <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
