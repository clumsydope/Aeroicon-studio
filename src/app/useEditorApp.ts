import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppView, BadgeId, CheckerMode, FolderStyle, ICO_SIZES, IconLayer,
  IconProject, IcoSize, LayerTransform, ShapeSubTool, SwatchTheme,
  TextLayerData, ToolId,
} from '../types/icon';
import { cloneLayers, createInitialProject, getActiveSwatch } from '../data/presets';
import { preloadProjectImages } from '../utils/folderRenderer';
import { blobToDataUrl, decodeIco } from '../utils/icoCodec';
import { loadActiveProject, saveActiveProject } from '../utils/storage';

export function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function cloneProject(p: IconProject): IconProject {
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

export function useEditorApp({ view, setView, showToast }: { view: AppView; setView: (view: AppView) => void; showToast: (message: string) => void }) {
  const [editorState, setEditorState] = useState<{
    project: IconProject;
    past: IconProject[];
    future: IconProject[];
  }>(() => ({ project: createInitialProject(), past: [], future: [] }));
  const { project } = editorState;
  const history = editorState;
  const setProject = useCallback((update: React.SetStateAction<IconProject>) => {
    setEditorState((state) => ({
      ...state,
      project: typeof update === 'function' ? update(state.project) : update,
    }));
  }, []);
  const setHistory = useCallback((update: React.SetStateAction<{ past: IconProject[]; future: IconProject[] }>) => {
    setEditorState((state) => {
      const next = typeof update === 'function' ? update(state) : update;
      return { ...state, past: next.past, future: next.future };
    });
  }, []);
  const [activeSize, setActiveSize] = useState<IcoSize>(256);
  const [activeTool, setActiveTool] = useState<ToolId>('select');
  const [activeShapeSubtool, setActiveShapeSubtool] = useState<ShapeSubTool>('roundRect');
  const [autoSelect, setAutoSelect] = useState(true);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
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
  const [hydrated, setHydrated] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const dragSnapshotRef = useRef<IconProject | null>(null);
  const lastLiveEditRef = useRef(0);

  // Load persisted state from IndexedDB on boot
  useEffect(() => {
    let active = true;
    (async () => {
      const storedProj = await loadActiveProject();
      if (!active) return;
      if (storedProj && Array.isArray(storedProj.layers) && storedProj.layers.length > 0) {
        await preloadProjectImages(storedProj);
        setProject(storedProj);
        setSelectedLayerId(storedProj.layers[storedProj.layers.length - 1]?.id ?? null);
      } else {
        setSelectedLayerId((prev) => prev ?? project.layers[project.layers.length - 1]?.id ?? null);
      }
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

  // Keep project changes and their history in the same state update.
  const commitProject = useCallback(
    (updater: (prev: IconProject) => IconProject, recordHistory = true) => {
      const now = Date.now();
      const addSnapshot = recordHistory || now - lastLiveEditRef.current > 500;
      lastLiveEditRef.current = recordHistory ? 0 : now;
      setEditorState((state) => {
        const next = updater(cloneProject(state.project));
        next.updatedAt = Date.now();
        return {
          project: next,
          past: addSnapshot ? [...state.past.slice(-19), cloneProject(state.project)] : state.past,
          future: [],
        };
      });
      setRenderTick((t) => t + 1);
    },
    [],
  );

  const handleUndo = useCallback(() => {
    lastLiveEditRef.current = 0;
    setEditorState((state) => {
      if (!state.past.length) return state;
      return {
        project: state.past[state.past.length - 1],
        past: state.past.slice(0, -1),
        future: [cloneProject(state.project), ...state.future].slice(0, 20),
      };
    });
  }, []);

  const handleRedo = useCallback(() => {
    lastLiveEditRef.current = 0;
    setEditorState((state) => {
      if (!state.future.length) return state;
      return {
        project: state.future[0],
        past: [...state.past.slice(-19), cloneProject(state.project)],
        future: state.future.slice(1),
      };
    });
  }, []);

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

  const handleDeleteLayer = useCallback((id: string) => {
    commitProject((p) => {
      p.layers = p.layers.filter((l) => l.id !== id);
      return p;
    });
    setSelectedLayerId((prev) => {
      if (prev !== id) return prev;
      const remaining = project.layers.filter((l) => l.id !== id);
      return remaining[remaining.length - 1]?.id ?? null;
    });
  }, [commitProject, project.layers]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (view !== 'editor' || isExportOpen) return;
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
      if (e.key === 'Delete' && selectedLayerId) {
        const layer = project.layers.find((item) => item.id === selectedLayerId);
        if (layer && !layer.locked) {
          e.preventDefault();
          handleDeleteLayer(layer.id);
        }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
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
  }, [view, isExportOpen, handleUndo, handleRedo, selectedLayerId, project.layers, handleDeleteLayer]);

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
        setHistory((h) => ({ past: [...h.past.slice(-19), snap], future: [] }));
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
        setHistory((h) => ({ past: [...h.past.slice(-19), snap], future: [] }));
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
    showToast(`Reset ${size}Ãƒâ€”${size} back to Master composition`);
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

  return {
    project, setProject, history, activeSize, setActiveSize,
    activeTool, setActiveTool, activeShapeSubtool, setActiveShapeSubtool,
    autoSelect, setAutoSelect, selectedLayerId, setSelectedLayerId,
    brushColor, setBrushColor, brushSize, setBrushSize,
    brushOpacity, setBrushOpacity, brushHardPixel, setBrushHardPixel,
    fillTolerance, setFillTolerance, strokeWidth, setStrokeWidth,
    shapeFilled, setShapeFilled, zoom, setZoom, showGrid, setShowGrid,
    checkerMode, setCheckerMode, renderTick, textFocusTick,
    isExportOpen, setIsExportOpen, fileInputRef, jsonInputRef,
    commitProject, handleUndo, handleRedo, handleUpdateLayer,
    handleMoveLayerOrder, handleDuplicateLayer, handleDeleteLayer, handleAddLayer,
    handleEnsurePixelLayerAndDraw, handleCommitLayerRaster, handleCommitPixelOverlay,
    handleCreateShapeLayer, handleSelectShapeSubtool, handleCreateTextAt,
    handleUpdateTextLayer, handleTransformLayer, handleMoveSelectedLayer,
    handleSelectSwatchTheme, handleUpdateCustomSwatch, handleChangeFolderStyle,
    handleChangePaperStyle, handleChangeBadge, handleToggleOverrideForSize,
    handleResetOverrideForSize, handleUpdateOverrideLayer, handleUpdateOverrideSmoothing,
    handleClearOverrideOverlay, handleToggleIncludeSize, handleImportFiles,
  };
}
