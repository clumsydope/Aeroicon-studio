import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  Circle,
  Grid3x3,
  Italic,
  Layers,
  Minus,
  MousePointer2,
  Plus,
  RectangleHorizontal,
  RotateCcw,
  Square,
  Type,
  Underline,
  Upload,
} from 'lucide-react';
import {
  CheckerMode,
  IconLayer,
  IconProject,
  IcoSize,
  LayerTransform,
  ShapeSubTool,
  TextLayerData,
  ToolId,
} from '../types/icon';
import {
  getCachedImage,
  getLayerGizmoBox,
  hitTestTopmostLayer,
  renderProjectToCanvas,
} from '../utils/folderRenderer';
import {
  drawBrushStroke,
  floodFillCanvas,
  sampleCanvasHex,
} from '../utils/pixelOps';

interface CanvasStageProps {
  project: IconProject;
  activeSize: IcoSize;
  activeTool: ToolId;
  activeShapeSubtool: ShapeSubTool;
  selectedLayerId: string | null;
  autoSelect: boolean;
  brushColor: string;
  brushSize: number;
  brushOpacity: number;
  brushHardPixel: boolean;
  fillTolerance: number;
  strokeWidth: number;
  shapeFilled: boolean;
  zoom: number;
  showGrid: boolean;
  checkerMode: CheckerMode;
  renderTick: number;
  textFocusTick: number;
  onChangeZoom: (z: number) => void;
  onToggleGrid: () => void;
  onChangeChecker: (mode: CheckerMode) => void;
  onToggleAutoSelect: (next: boolean) => void;
  onSelectShapeSubtool: (sub: ShapeSubTool) => void;
  onSelectLayer: (layerId: string | null) => void;
  onPickColor: (hex: string) => void;
  onCommitPixelOverlay: (size: IcoSize, dataUrl: string) => void;
  onCommitLayerRaster: (layerId: string, dataUrl: string) => void;
  onCreateShapeLayer: (
    kind: ShapeSubTool,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
  ) => void;
  onCreateTextAt: (x: number, y: number) => void;
  onMoveSelectedLayer: (
    dxMaster: number,
    dyMaster: number,
    commit: boolean,
    targetLayerId?: string,
  ) => void;
  onTransformLayer: (
    layerId: string,
    patch: Partial<LayerTransform>,
    commit: boolean,
  ) => void;
  onUpdateTextLayer: (layerId: string, patch: Partial<TextLayerData>) => void;
  onEnsurePixelLayerAndDraw: () => string;
  onDropFiles: (files: FileList) => void;
  onToggleOverrideForSize: (size: IcoSize) => void;
  onResetOverrideForSize: (size: IcoSize) => void;
  onSetBrushColor: (hex: string) => void;
  onSetBrushSize: (n: number) => void;
  onSetBrushOpacity: (n: number) => void;
  onSetBrushHardPixel: (v: boolean) => void;
  onSetFillTolerance: (n: number) => void;
  onSetStrokeWidth: (n: number) => void;
  onSetShapeFilled: (v: boolean) => void;
  onNotify: (msg: string) => void;
}

const CHECKER_OPTIONS: { id: CheckerMode; label: string; className: string }[] = [
  { id: 'light', label: 'Light Checker', className: 'checker-light' },
  { id: 'dark', label: 'Dark Checker', className: 'checker-dark' },
  { id: 'cyan', label: 'Aero Checker', className: 'checker-cyan' },
  { id: 'white', label: 'Solid White', className: 'bg-white' },
  { id: 'black', label: 'Solid Black', className: 'bg-slate-950' },
];

const BUILTIN_FONTS: string[] = [
  'Outfit',
  'Plus Jakarta Sans',
  'JetBrains Mono',
  'Segoe UI',
  'Arial',
  'Helvetica',
  'Verdana',
  'Tahoma',
  'Trebuchet MS',
  'Georgia',
  'Times New Roman',
  'Courier New',
  'Impact',
  'Comic Sans MS',
];

const SHAPE_SUBTOOL_OPTIONS: { id: ShapeSubTool; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'rect', label: 'Rect', icon: Square },
  { id: 'roundRect', label: 'Round', icon: RectangleHorizontal },
  { id: 'ellipse', label: 'Ellipse', icon: Circle },
  { id: 'line', label: 'Line', icon: Minus },
];

interface GizmoDragState {
  mode: 'resize' | 'rotate';
  layerId: string;
  pivotX: number;
  pivotY: number;
  rotationRad: number;
  startRotationDeg: number;
  startAngleRad: number;
  startScaleX: number;
  startScaleY: number;
  startLocalX: number;
  startLocalY: number;
  startDist: number;
  changed: boolean;
}

interface AxisGuideState {
  axis: 'x' | 'y';
  pos: number; // Master 0..256 coordinate (y for horizontal X-axis lock, x for vertical Y-axis lock)
}

interface MoveDragState {
  layerId: string;
  startMasterX: number;
  startMasterY: number;
  lastAppliedDx: number;
  lastAppliedDy: number;
  changed: boolean;
}

interface LocalFontFace {
  family: string;
}

function isShapeTool(tool: ToolId): tool is ShapeSubTool {
  return tool === 'line' || tool === 'rect' || tool === 'roundRect' || tool === 'ellipse';
}

export const CanvasStage: React.FC<CanvasStageProps> = ({
  project,
  activeSize,
  activeTool,
  activeShapeSubtool,
  selectedLayerId,
  autoSelect,
  brushColor,
  brushSize,
  brushOpacity,
  brushHardPixel,
  fillTolerance,
  strokeWidth,
  shapeFilled,
  zoom,
  showGrid,
  checkerMode,
  renderTick,
  textFocusTick,
  onChangeZoom,
  onToggleGrid,
  onChangeChecker,
  onToggleAutoSelect,
  onSelectShapeSubtool,
  onSelectLayer,
  onPickColor,
  onCommitPixelOverlay,
  onCommitLayerRaster,
  onCreateShapeLayer,
  onCreateTextAt,
  onMoveSelectedLayer,
  onTransformLayer,
  onUpdateTextLayer,
  onEnsurePixelLayerAndDraw,
  onDropFiles,
  onToggleOverrideForSize,
  onResetOverrideForSize,
  onSetBrushColor,
  onSetBrushSize,
  onSetBrushOpacity,
  onSetBrushHardPixel,
  onSetFillTolerance,
  onSetStrokeWidth,
  onSetShapeFilled,
  onNotify,
}) => {
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const workCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokeSnapshotRef = useRef<ImageData | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);

  const isDrawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const startPtRef = useRef<{ x: number; y: number } | null>(null);
  const activeRasterIdRef = useRef<string | null>(null);
  const moveDragRef = useRef<MoveDragState | null>(null);
  const gizmoDragRef = useRef<GizmoDragState | null>(null);

  const [cursorInfo, setCursorInfo] = useState<{ x: number; y: number; alpha: number } | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [shapePreview, setShapePreview] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [axisGuide, setAxisGuide] = useState<AxisGuideState | null>(null);
  const [availableFonts, setAvailableFonts] = useState<string[]>(BUILTIN_FONTS);
  const [loadingFonts, setLoadingFonts] = useState(false);

  const override = project.overrides[activeSize];
  const isOverrideMode = Boolean(override?.enabled);
  const isDrawingToOverride =
    isOverrideMode && (activeTool === 'brush' || activeTool === 'eraser' || activeTool === 'fill');

  const selectedLayer = useMemo(
    () => project.layers.find((l) => l.id === selectedLayerId) ?? null,
    [project.layers, selectedLayerId],
  );

  // Focus text input whenever a new text layer is dropped on canvas
  useEffect(() => {
    if (textFocusTick > 0 && selectedLayer?.type === 'text') {
      const id = window.requestAnimationFrame(() => {
        textInputRef.current?.focus();
        textInputRef.current?.select();
      });
      return () => window.cancelAnimationFrame(id);
    }
  }, [textFocusTick, selectedLayer?.id, selectedLayer?.type]);

  // Recompose visible canvas whenever project state, activeSize, or tick changes
  useEffect(() => {
    const canvas = displayCanvasRef.current;
    if (!canvas) return;
    renderProjectToCanvas(project, canvas, activeSize, false);
  }, [project, activeSize, renderTick]);

  // Compute gizmo box for active layer in Select tool
  const gizmoBox = useMemo(() => {
    if (activeTool !== 'select' || !selectedLayer) return null;
    const layerOv = isOverrideMode ? override?.layers[selectedLayer.id] : undefined;
    if (layerOv?.visible === false || (!isOverrideMode && !selectedLayer.visible)) return null;
    return getLayerGizmoBox(project, selectedLayer, activeSize);
  }, [project, selectedLayer, activeSize, activeTool, isOverrideMode, override, renderTick]);

  // Keep latest callbacks in refs for smooth window pointer drag on gizmo handles
  const callbacksRef = useRef({ onTransformLayer, activeSize });
  callbacksRef.current = { onTransformLayer, activeSize };

  useEffect(() => {
    const clientToMaster = (clientX: number, clientY: number) => {
      const canvas = displayCanvasRef.current;
      if (!canvas) return { x: 128, y: 128 };
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * 256,
        y: ((clientY - rect.top) / rect.height) * 256,
      };
    };

    const onWindowMove = (e: PointerEvent) => {
      const drag = gizmoDragRef.current;
      if (!drag) return;
      e.preventDefault();
      const mpt = clientToMaster(e.clientX, e.clientY);

      if (drag.mode === 'rotate') {
        const currentAngle = Math.atan2(mpt.y - drag.pivotY, mpt.x - drag.pivotX);
        let deltaDeg = ((currentAngle - drag.startAngleRad) * 180) / Math.PI;
        let nextDeg = drag.startRotationDeg + deltaDeg;
        // Normalize to -180..180
        while (nextDeg > 180) nextDeg -= 360;
        while (nextDeg < -180) nextDeg += 360;
        if (e.shiftKey) {
          nextDeg = Math.round(nextDeg / 15) * 15;
        }
        drag.changed = true;
        callbacksRef.current.onTransformLayer(drag.layerId, { rotation: Math.round(nextDeg * 10) / 10 }, false);
        return;
      }

      if (drag.mode === 'resize') {
        const dx = mpt.x - drag.pivotX;
        const dy = mpt.y - drag.pivotY;
        const cos = Math.cos(-drag.rotationRad);
        const sin = Math.sin(-drag.rotationRad);
        const localX = dx * cos - dy * sin;
        const localY = dx * sin + dy * cos;

        const clampScale = (s: number) => Math.max(0.1, Math.min(4, Math.round(s * 1000) / 1000));
        let nextScaleX = drag.startScaleX;
        let nextScaleY = drag.startScaleY;

        if (e.shiftKey) {
          const curDist = Math.hypot(localX, localY);
          const ratio = drag.startDist > 4 ? curDist / drag.startDist : 1;
          nextScaleX = clampScale(drag.startScaleX * ratio);
          nextScaleY = clampScale(drag.startScaleY * ratio);
        } else {
          const rx = Math.abs(drag.startLocalX) > 4 ? localX / drag.startLocalX : 1;
          const ry = Math.abs(drag.startLocalY) > 4 ? localY / drag.startLocalY : 1;
          nextScaleX = clampScale(drag.startScaleX * rx);
          nextScaleY = clampScale(drag.startScaleY * ry);
        }

        drag.changed = true;
        callbacksRef.current.onTransformLayer(
          drag.layerId,
          { scaleX: nextScaleX, scaleY: nextScaleY },
          false,
        );
      }
    };

    const onWindowUp = () => {
      const drag = gizmoDragRef.current;
      if (!drag) return;
      gizmoDragRef.current = null;
      if (drag.changed) {
        callbacksRef.current.onTransformLayer(drag.layerId, {}, true);
      }
    };

    window.addEventListener('pointermove', onWindowMove);
    window.addEventListener('pointerup', onWindowUp);
    return () => {
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', onWindowUp);
    };
  }, []);

  const handleLoadSystemFonts = async () => {
    const win = window as Window & { queryLocalFonts?: () => Promise<LocalFontFace[]> };
    if (typeof win.queryLocalFonts !== 'function') {
      onNotify('Browser does not support reading installed system fonts. Using built-in font list.');
      return;
    }
    setLoadingFonts(true);
    try {
      const fonts = await win.queryLocalFonts();
      const unique = Array.from(
        new Set([...BUILTIN_FONTS, ...fonts.map((f) => f.family).filter(Boolean)]),
      ).sort((a, b) => a.localeCompare(b));
      setAvailableFonts(unique);
      onNotify(`Loaded ${unique.length} fonts including system typefaces`);
    } catch {
      onNotify('System font permission was declined. Using built-in font list.');
    } finally {
      setLoadingFonts(false);
    }
  };

  // Display pixel dimensions on screen
  const displayPx = Math.round(Math.max(180, Math.min(720, 320 * (zoom / 100))));
  const checkerClass = CHECKER_OPTIONS.find((c) => c.id === checkerMode)?.className ?? 'checker-light';

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = displayCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    return {
      x: Math.max(0, Math.min(activeSize - 1, nx * activeSize)),
      y: Math.max(0, Math.min(activeSize - 1, ny * activeSize)),
    };
  };

  const getMasterPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    const scale = 256 / activeSize;
    return { x: pt.x * scale, y: pt.y * scale };
  };

  const prepareWorkCanvas = async (target: 'override' | 'layer', layer?: IconLayer) => {
    const wc = workCanvasRef.current ?? document.createElement('canvas');
    workCanvasRef.current = wc;
    const dim = target === 'override' ? activeSize : 256;
    wc.width = dim;
    wc.height = dim;
    const ctx = wc.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.clearRect(0, 0, dim, dim);

    const sourceUrl =
      target === 'override' ? override?.pixelOverlayDataUrl : layer?.raster?.dataUrl;
    if (sourceUrl) {
      try {
        const img = await getCachedImage(sourceUrl);
        ctx.drawImage(img, 0, 0, dim, dim);
      } catch {
        // Blank canvas if image unavailable
      }
    }
    return wc;
  };

  const redrawLiveOverlay = (wc: HTMLCanvasElement, target: 'override' | 'layer') => {
    const display = displayCanvasRef.current;
    if (!display) return;
    renderProjectToCanvas(project, display, activeSize, false);
    const ctx = display.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.imageSmoothingEnabled = target === 'layer' && !brushHardPixel;
    ctx.drawImage(wc, 0, 0, activeSize, activeSize);
    ctx.restore();
  };

  const startGizmoDrag = (e: React.PointerEvent<SVGGElement | SVGElement>, mode: 'resize' | 'rotate') => {
    if (e.button !== 0 || !selectedLayer || !gizmoBox || selectedLayer.locked) return;
    e.stopPropagation();
    e.preventDefault();

    const canvas = displayCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mpt = {
      x: ((e.clientX - rect.left) / rect.width) * 256,
      y: ((e.clientY - rect.top) / rect.height) * 256,
    };

    const rotationRad = (gizmoBox.rotation * Math.PI) / 180;
    const dx = mpt.x - gizmoBox.pivotX;
    const dy = mpt.y - gizmoBox.pivotY;
    const cos = Math.cos(-rotationRad);
    const sin = Math.sin(-rotationRad);
    const localX = dx * cos - dy * sin;
    const localY = dx * sin + dy * cos;

    gizmoDragRef.current = {
      mode,
      layerId: selectedLayer.id,
      pivotX: gizmoBox.pivotX,
      pivotY: gizmoBox.pivotY,
      rotationRad,
      startRotationDeg: selectedLayer.transform.rotation,
      startAngleRad: Math.atan2(dy, dx),
      startScaleX: selectedLayer.transform.scaleX,
      startScaleY: selectedLayer.transform.scaleY,
      startLocalX: localX || gizmoBox.localMaxX,
      startLocalY: localY || gizmoBox.localMaxY,
      startDist: Math.hypot(localX, localY),
      changed: false,
    };
  };

  const handlePointerDown = async (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    const mpt = getMasterPoint(e);
    startPtRef.current = pt;
    lastPtRef.current = pt;
    setAxisGuide(null);

    if (activeTool === 'eyedropper') {
      const ctx = displayCanvasRef.current?.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        const sample = sampleCanvasHex(ctx, pt.x, pt.y);
        if (sample) onPickColor(sample.hex);
      }
      return;
    }

    if (activeTool === 'text') {
      onCreateTextAt(mpt.x, mpt.y);
      return;
    }

    if (activeTool === 'select') {
      let targetId: string | null = selectedLayerId;

      if (autoSelect) {
        const hitId = hitTestTopmostLayer(project, mpt.x, mpt.y, activeSize, false);
        if (!hitId) {
          // Clicking empty transparent area deselects
          onSelectLayer(null);
          isDrawingRef.current = false;
          moveDragRef.current = null;
          return;
        }
        targetId = hitId;
        if (hitId !== selectedLayerId) {
          onSelectLayer(hitId);
        }
      } else {
        // Without Auto-Select: clicking outside currently selected layer's opaque pixels deselects
        if (!targetId) return;
        const targetLayer = project.layers.find((l) => l.id === targetId);
        if (!targetLayer || targetLayer.locked) return;
      }

      const layerObj = project.layers.find((l) => l.id === targetId);
      if (!layerObj || layerObj.locked) return;

      isDrawingRef.current = true;
      moveDragRef.current = {
        layerId: targetId,
        startMasterX: mpt.x,
        startMasterY: mpt.y,
        lastAppliedDx: 0,
        lastAppliedDy: 0,
        changed: false,
      };
      return;
    }

    if (isShapeTool(activeTool)) {
      isDrawingRef.current = true;
      setShapePreview({ x1: mpt.x, y1: mpt.y, x2: mpt.x, y2: mpt.y });
      return;
    }

    // Brush / Eraser / Flood Fill
    isDrawingRef.current = true;
    strokeSnapshotRef.current = null;

    if (isDrawingToOverride) {
      const wc = await prepareWorkCanvas('override');
      if (!wc) return;
      const ctx = wc.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      if (activeTool === 'fill') {
        floodFillCanvas(ctx, pt.x, pt.y, brushColor, brushOpacity, fillTolerance);
        onCommitPixelOverlay(activeSize, wc.toDataURL('image/png'));
        isDrawingRef.current = false;
      } else {
        strokeSnapshotRef.current = ctx.getImageData(0, 0, wc.width, wc.height);
        const sizeScaled = Math.max(1, Math.round(brushSize * (activeSize / 256)));
        drawBrushStroke(
          ctx,
          pt.x,
          pt.y,
          pt.x,
          pt.y,
          brushColor,
          activeSize <= 48 ? Math.max(1, Math.round(brushSize / 8)) : sizeScaled,
          brushOpacity,
          activeTool === 'eraser',
          brushHardPixel || activeSize <= 48,
        );
        redrawLiveOverlay(wc, 'override');
      }
      return;
    }

    // Master pixel layer painting
    let targetLayer = selectedLayer;
    if (!targetLayer || (targetLayer.type !== 'pixel' && targetLayer.type !== 'image')) {
      const createdId = onEnsurePixelLayerAndDraw();
      activeRasterIdRef.current = createdId;
      targetLayer = null;
    } else {
      activeRasterIdRef.current = targetLayer.id;
    }

    const wc = await prepareWorkCanvas('layer', targetLayer ?? undefined);
    if (!wc) return;
    const ctx = wc.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    if (activeTool === 'fill') {
      floodFillCanvas(ctx, mpt.x, mpt.y, brushColor, brushOpacity, fillTolerance);
      if (activeRasterIdRef.current) {
        onCommitLayerRaster(activeRasterIdRef.current, wc.toDataURL('image/png'));
      }
      isDrawingRef.current = false;
      return;
    }

    strokeSnapshotRef.current = ctx.getImageData(0, 0, wc.width, wc.height);
    drawBrushStroke(
      ctx,
      mpt.x,
      mpt.y,
      mpt.x,
      mpt.y,
      brushColor,
      brushSize,
      brushOpacity,
      activeTool === 'eraser',
      brushHardPixel,
    );
    redrawLiveOverlay(wc, 'layer');
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    const mpt = getMasterPoint(e);

    // Sample alpha for live cursor info
    const dCtx = displayCanvasRef.current?.getContext('2d', { willReadFrequently: true });
    if (dCtx) {
      const s = sampleCanvasHex(dCtx, pt.x, pt.y);
      setCursorInfo({
        x: Math.floor(pt.x),
        y: Math.floor(pt.y),
        alpha: s ? Math.round(s.alpha * 100) : 0,
      });
    }

    if (!isDrawingRef.current || !lastPtRef.current) return;

    if (activeTool === 'select' && moveDragRef.current) {
      const drag = moveDragRef.current;
      let totalDx = mpt.x - drag.startMasterX;
      let totalDy = mpt.y - drag.startMasterY;

      if (e.ctrlKey) {
        if (Math.abs(totalDx) >= Math.abs(totalDy)) {
          totalDy = 0;
          setAxisGuide({ axis: 'x', pos: drag.startMasterY });
        } else {
          totalDx = 0;
          setAxisGuide({ axis: 'y', pos: drag.startMasterX });
        }
      } else {
        setAxisGuide(null);
      }

      const stepDx = totalDx - drag.lastAppliedDx;
      const stepDy = totalDy - drag.lastAppliedDy;
      if (Math.abs(stepDx) > 0.01 || Math.abs(stepDy) > 0.01) {
        drag.lastAppliedDx = totalDx;
        drag.lastAppliedDy = totalDy;
        drag.changed = true;
        onMoveSelectedLayer(stepDx, stepDy, false, drag.layerId);
      }
      lastPtRef.current = pt;
      return;
    }

    if (isShapeTool(activeTool)) {
      if (startPtRef.current) {
        const s = 256 / activeSize;
        const sx = startPtRef.current.x * s;
        const sy = startPtRef.current.y * s;
        let x2 = mpt.x;
        let y2 = mpt.y;
        if (e.shiftKey) {
          const dx = x2 - sx;
          const dy = y2 - sy;
          const side = Math.max(Math.abs(dx), Math.abs(dy));
          x2 = sx + Math.sign(dx || 1) * side;
          y2 = sy + Math.sign(dy || 1) * side;
        }
        setShapePreview({ x1: sx, y1: sy, x2, y2 });
      }
      lastPtRef.current = pt;
      return;
    }

    const wc = workCanvasRef.current;
    if (!wc) return;
    const ctx = wc.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    if (isDrawingToOverride) {
      const sizeScaled = Math.max(1, Math.round(brushSize * (activeSize / 256)));
      const effectiveSize = activeSize <= 48 ? Math.max(1, Math.round(brushSize / 8)) : sizeScaled;
      const hard = brushHardPixel || activeSize <= 48;

      if (e.ctrlKey && startPtRef.current && strokeSnapshotRef.current) {
        const start = startPtRef.current;
        let tx = pt.x;
        let ty = pt.y;
        if (Math.abs(tx - start.x) >= Math.abs(ty - start.y)) {
          ty = start.y;
          setAxisGuide({ axis: 'x', pos: start.y * (256 / activeSize) });
        } else {
          tx = start.x;
          setAxisGuide({ axis: 'y', pos: start.x * (256 / activeSize) });
        }
        ctx.putImageData(strokeSnapshotRef.current, 0, 0);
        drawBrushStroke(
          ctx,
          start.x,
          start.y,
          tx,
          ty,
          brushColor,
          effectiveSize,
          brushOpacity,
          activeTool === 'eraser',
          hard,
        );
        redrawLiveOverlay(wc, 'override');
        lastPtRef.current = { x: tx, y: ty };
        return;
      }

      setAxisGuide(null);
      const prev = lastPtRef.current;
      drawBrushStroke(
        ctx,
        prev.x,
        prev.y,
        pt.x,
        pt.y,
        brushColor,
        effectiveSize,
        brushOpacity,
        activeTool === 'eraser',
        hard,
      );
      redrawLiveOverlay(wc, 'override');
    } else if (activeTool === 'brush' || activeTool === 'eraser') {
      const s = 256 / activeSize;
      if (e.ctrlKey && startPtRef.current && strokeSnapshotRef.current) {
        const smx = startPtRef.current.x * s;
        const smy = startPtRef.current.y * s;
        let tmx = mpt.x;
        let tmy = mpt.y;
        if (Math.abs(tmx - smx) >= Math.abs(tmy - smy)) {
          tmy = smy;
          setAxisGuide({ axis: 'x', pos: smy });
        } else {
          tmx = smx;
          setAxisGuide({ axis: 'y', pos: smx });
        }
        ctx.putImageData(strokeSnapshotRef.current, 0, 0);
        drawBrushStroke(
          ctx,
          smx,
          smy,
          tmx,
          tmy,
          brushColor,
          brushSize,
          brushOpacity,
          activeTool === 'eraser',
          brushHardPixel,
        );
        redrawLiveOverlay(wc, 'layer');
        lastPtRef.current = { x: tmx / s, y: tmy / s };
        return;
      }

      setAxisGuide(null);
      drawBrushStroke(
        ctx,
        lastPtRef.current.x * s,
        lastPtRef.current.y * s,
        mpt.x,
        mpt.y,
        brushColor,
        brushSize,
        brushOpacity,
        activeTool === 'eraser',
        brushHardPixel,
      );
      redrawLiveOverlay(wc, 'layer');
    }

    lastPtRef.current = pt;
  };

  const handlePointerUp = () => {
    setAxisGuide(null);
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;

    if (activeTool === 'select') {
      const drag = moveDragRef.current;
      if (drag?.changed) {
        onMoveSelectedLayer(0, 0, true, drag.layerId);
      }
      moveDragRef.current = null;
      lastPtRef.current = null;
      return;
    }

    if (shapePreview && isShapeTool(activeTool)) {
      const dist = Math.hypot(shapePreview.x2 - shapePreview.x1, shapePreview.y2 - shapePreview.y1);
      if (dist > 3) {
        onCreateShapeLayer(
          activeTool,
          shapePreview.x1,
          shapePreview.y1,
          shapePreview.x2,
          shapePreview.y2,
        );
      }
      setShapePreview(null);
      return;
    }

    const wc = workCanvasRef.current;
    if (wc && (activeTool === 'brush' || activeTool === 'eraser')) {
      const dataUrl = wc.toDataURL('image/png');
      if (isDrawingToOverride) {
        onCommitPixelOverlay(activeSize, dataUrl);
      } else if (activeRasterIdRef.current) {
        onCommitLayerRaster(activeRasterIdRef.current, dataUrl);
      }
    }
    strokeSnapshotRef.current = null;
    lastPtRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const next = e.deltaY < 0 ? Math.min(240, zoom + 15) : Math.max(60, zoom - 15);
      onChangeZoom(next);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onDropFiles(e.dataTransfer.files);
    }
  };

  const cursorClass =
    activeTool === 'select'
      ? 'cursor-default'
      : activeTool === 'eyedropper'
      ? 'cursor-copy'
      : activeTool === 'text'
      ? 'cursor-text'
      : 'cursor-crosshair';

  const shouldShowGrid = showGrid && activeSize <= 64;
  const showTextControls = activeTool === 'text' || selectedLayer?.type === 'text';

  return (
    <section
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
      onWheel={handleWheel}
      className="relative flex min-w-0 flex-1 flex-col items-center justify-between overflow-hidden rounded-xl aero-panel p-3"
    >
      {/* Top Canvas Meta + Per-resolution Override */}
      <div className="flex w-full flex-wrap items-center justify-between gap-2 pb-2 border-b border-black/10">
        <div className="flex items-center gap-2 text-xs text-[var(--aero-text-muted)]">
          <span className="font-mono font-semibold tabular-nums text-[var(--aero-text)]">
            {activeSize} × {activeSize}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{project.layers.length} layers</span>
          <span aria-hidden="true">·</span>
          <span>Alpha RGBA</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggleOverrideForSize(activeSize)}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
              isOverrideMode ? 'aero-btn-emerald' : 'aero-btn-glass'
            }`}
            title="Enable custom layer visibility, transform nudges, and pixel retouching exclusively for this icon resolution"
          >
            <Layers className="h-3.5 w-3.5" />
            {isOverrideMode ? `${activeSize}px Override On` : `Override ${activeSize}px`}
          </button>
          {isOverrideMode && (
            <button
              type="button"
              onClick={() => onResetOverrideForSize(activeSize)}
              className="aero-btn-glass flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              title="Reset this resolution back to Master composition"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Contextual Tool Options Strip right above canvas */}
      <div className="mt-2 flex w-full flex-wrap items-center gap-2 rounded-lg bg-white/55 border border-black/10 px-2.5 py-1.5 text-xs text-[var(--aero-text)] min-h-[38px]">
        {activeTool === 'select' && (
          <div className="flex flex-wrap items-center gap-2.5 w-full">
            <label className="flex items-center gap-1.5 font-semibold cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={autoSelect}
                onChange={(e) => onToggleAutoSelect(e.target.checked)}
                className="h-3.5 w-3.5 accent-[var(--aero-accent-deep)] cursor-pointer"
              />
              <MousePointer2 className="h-3.5 w-3.5 text-[var(--aero-accent-deep)]" />
              Auto-Select
            </label>
            <span className="h-4 w-px bg-black/15" aria-hidden="true" />
            <span className="truncate max-w-[140px] font-medium">
              {selectedLayer ? selectedLayer.name : 'No selection'}
            </span>
            {selectedLayer && (
              <span className="font-mono text-[11px] tabular-nums text-[var(--aero-text-muted)]">
                X:{Math.round(selectedLayer.transform.x)} Y:{Math.round(selectedLayer.transform.y)} ·{' '}
                {Math.round(selectedLayer.transform.scaleX * 100)}%×
                {Math.round(selectedLayer.transform.scaleY * 100)}% ·{' '}
                {Math.round(selectedLayer.transform.rotation)}°
              </span>
            )}
            <span className="ml-auto text-[11px] text-[var(--aero-text-muted)] whitespace-nowrap hidden xl:inline">
              Shift: Ratio · Ctrl: X/Y
            </span>
          </div>
        )}

        {(activeTool === 'brush' || activeTool === 'eraser') && (
          <div className="flex flex-wrap items-center gap-2.5 w-full">
            {activeTool === 'brush' && (
              <label className="flex items-center gap-1 cursor-pointer" title="Stroke color">
                <input
                  type="color"
                  value={brushColor}
                  onChange={(e) => onSetBrushColor(e.target.value)}
                  className="h-6 w-7 cursor-pointer rounded border border-black/20 bg-white p-0.5"
                />
              </label>
            )}
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="font-semibold">Size</span>
              <input
                type="range"
                min={1}
                max={48}
                value={brushSize}
                onChange={(e) => onSetBrushSize(Number(e.target.value))}
                className="aero-range w-24"
              />
              <input
                type="number"
                min={1}
                max={48}
                value={brushSize}
                onChange={(e) =>
                  onSetBrushSize(Math.max(1, Math.min(48, Number(e.target.value) || 1)))
                }
                aria-label="Brush size in pixels"
                className="aero-inset w-11 rounded px-1 py-0.5 text-center font-mono text-[11px] tabular-nums"
              />
              <span
                className="flex h-6 w-6 items-center justify-center rounded border border-black/15 bg-white/80 shrink-0"
                title={`Preview: ${brushSize}px`}
              >
                <span
                  className="rounded-full"
                  style={{
                    width: Math.max(2, Math.min(20, brushSize * 0.42)),
                    height: Math.max(2, Math.min(20, brushSize * 0.42)),
                    backgroundColor: activeTool === 'eraser' ? '#64748b' : brushColor,
                  }}
                />
              </span>
            </label>
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="font-medium text-[var(--aero-text-muted)]">Opacity</span>
              <input
                type="range"
                min={5}
                max={100}
                value={Math.round(brushOpacity * 100)}
                onChange={(e) => onSetBrushOpacity(Number(e.target.value) / 100)}
                className="aero-range w-16"
              />
              <span className="font-mono text-[11px] tabular-nums w-8">
                {Math.round(brushOpacity * 100)}%
              </span>
            </label>
            <label className="flex items-center gap-1 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={brushHardPixel}
                onChange={(e) => onSetBrushHardPixel(e.target.checked)}
                className="h-3.5 w-3.5 accent-[var(--aero-accent-deep)] cursor-pointer"
              />
              Hard
            </label>
            <span className="ml-auto text-[11px] text-[var(--aero-text-muted)] whitespace-nowrap hidden xl:inline">
              Ctrl: Snap X/Y · [ ] Size
            </span>
          </div>
        )}

        {activeTool === 'fill' && (
          <div className="flex flex-wrap items-center gap-2.5 w-full">
            <input
              type="color"
              value={brushColor}
              onChange={(e) => onSetBrushColor(e.target.value)}
              className="h-6 w-7 cursor-pointer rounded border border-black/20 bg-white p-0.5"
            />
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="font-semibold">Tolerance</span>
              <input
                type="range"
                min={0}
                max={120}
                value={fillTolerance}
                onChange={(e) => onSetFillTolerance(Number(e.target.value))}
                className="aero-range w-24"
              />
              <span className="font-mono text-[11px] tabular-nums w-7">{fillTolerance}</span>
            </label>
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="text-[var(--aero-text-muted)]">Opacity</span>
              <input
                type="range"
                min={5}
                max={100}
                value={Math.round(brushOpacity * 100)}
                onChange={(e) => onSetBrushOpacity(Number(e.target.value) / 100)}
                className="aero-range w-16"
              />
              <span className="font-mono text-[11px] tabular-nums">
                {Math.round(brushOpacity * 100)}%
              </span>
            </label>
          </div>
        )}

        {isShapeTool(activeTool) && (
          <div className="flex flex-wrap items-center gap-2 w-full">
            <div className="flex items-center gap-0.5 rounded-md bg-black/5 p-0.5">
              {SHAPE_SUBTOOL_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const isAct = activeTool === opt.id || activeShapeSubtool === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSelectShapeSubtool(opt.id)}
                    className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                      isAct ? 'aero-tab-active' : 'hover:bg-white/70'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <input
              type="color"
              value={brushColor}
              onChange={(e) => onSetBrushColor(e.target.value)}
              className="h-6 w-7 cursor-pointer rounded border border-black/20 bg-white p-0.5"
            />
            {activeTool !== 'line' && (
              <label className="flex items-center gap-1 cursor-pointer select-none whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={shapeFilled}
                  onChange={(e) => onSetShapeFilled(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--aero-accent-deep)] cursor-pointer"
                />
                Fill
              </label>
            )}
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="text-[var(--aero-text-muted)]">Stroke</span>
              <input
                type="range"
                min={0}
                max={24}
                value={strokeWidth}
                onChange={(e) => onSetStrokeWidth(Number(e.target.value))}
                className="aero-range w-20"
              />
              <span className="font-mono text-[11px] tabular-nums w-7">{strokeWidth}px</span>
            </label>
          </div>
        )}

        {activeTool === 'eyedropper' && (
          <div className="flex items-center gap-2 text-xs text-[var(--aero-text-muted)]">
            <span>Click any pixel on the canvas to sample its exact color into the active brush swatch.</span>
          </div>
        )}

        {/* Contextual Text Editor Bar (shows for Text tool OR whenever a text layer is selected) */}
        {showTextControls && (
          <div
            className={`flex flex-wrap items-center gap-1.5 w-full ${
              activeTool !== 'text' ? 'pt-1.5 mt-1 border-t border-black/10' : ''
            }`}
          >
            <Type className="h-3.5 w-3.5 text-[var(--aero-accent-deep)] shrink-0" />
            {selectedLayer?.type === 'text' && selectedLayer.text ? (
              <>
                <input
                  ref={textInputRef}
                  type="text"
                  value={selectedLayer.text.text}
                  onChange={(e) => onUpdateTextLayer(selectedLayer.id, { text: e.target.value })}
                  placeholder="Enter text..."
                  aria-label="Text layer content"
                  className="aero-inset rounded px-2 py-0.5 text-xs w-28 text-[var(--aero-text)]"
                />
                <select
                  value={selectedLayer.text.fontFamily}
                  onChange={(e) => onUpdateTextLayer(selectedLayer.id, { fontFamily: e.target.value })}
                  aria-label="Font family"
                  className="aero-inset rounded px-1.5 py-0.5 text-[11px] max-w-[130px] text-[var(--aero-text)]"
                >
                  {availableFonts.map((font) => (
                    <option key={font} value={font}>
                      {font}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleLoadSystemFonts}
                  disabled={loadingFonts}
                  className="aero-btn-glass rounded px-1.5 py-0.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
                  title="Read installed system fonts from your device (Chromium browsers)"
                >
                  {loadingFonts ? 'Loading…' : '+ System'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateTextLayer(selectedLayer.id, {
                      fontWeight: selectedLayer.text!.fontWeight === 700 ? 400 : 700,
                    })
                  }
                  className={`flex h-6 w-6 items-center justify-center rounded border cursor-pointer ${
                    selectedLayer.text.fontWeight === 700
                      ? 'aero-tab-active'
                      : 'aero-btn-glass'
                  }`}
                  title="Bold"
                  aria-label="Toggle bold"
                >
                  <Bold className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateTextLayer(selectedLayer.id, {
                      italic: !selectedLayer.text!.italic,
                    })
                  }
                  className={`flex h-6 w-6 items-center justify-center rounded border cursor-pointer ${
                    selectedLayer.text.italic ? 'aero-tab-active' : 'aero-btn-glass'
                  }`}
                  title="Italic"
                  aria-label="Toggle italic"
                >
                  <Italic className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateTextLayer(selectedLayer.id, {
                      underline: !selectedLayer.text!.underline,
                    })
                  }
                  className={`flex h-6 w-6 items-center justify-center rounded border cursor-pointer ${
                    selectedLayer.text.underline ? 'aero-tab-active' : 'aero-btn-glass'
                  }`}
                  title="Underline"
                  aria-label="Toggle underline"
                >
                  <Underline className="h-3.5 w-3.5" />
                </button>
                <input
                  type="number"
                  min={8}
                  max={140}
                  value={selectedLayer.text.fontSize}
                  onChange={(e) =>
                    onUpdateTextLayer(selectedLayer.id, {
                      fontSize: Math.max(8, Math.min(140, Number(e.target.value) || 24)),
                    })
                  }
                  aria-label="Font size"
                  className="aero-inset w-12 rounded px-1 py-0.5 text-center font-mono text-[11px] tabular-nums"
                />
                <input
                  type="color"
                  value={selectedLayer.text.color}
                  onChange={(e) => onUpdateTextLayer(selectedLayer.id, { color: e.target.value })}
                  aria-label="Text color"
                  className="h-6 w-7 cursor-pointer rounded border border-black/20 bg-white p-0.5"
                />
              </>
            ) : (
              <span className="text-[var(--aero-text-muted)]">
                Click anywhere on the canvas to place a new text layer.
              </span>
            )}
          </div>
        )}
      </div>

      {/* Main Checkerboard Stage */}
      <div className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-auto p-4">
        <div
          className={`relative rounded-lg shadow-[0_12px_36px_rgba(10,48,92,0.22)] ring-1 ring-black/20 overflow-visible ${checkerClass}`}
          style={{ width: displayPx, height: displayPx }}
        >
          <div className="relative h-full w-full overflow-hidden rounded-lg">
            <canvas
              ref={displayCanvasRef}
              width={activeSize}
              height={activeSize}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={() => {
                setCursorInfo(null);
                if (isDrawingRef.current) handlePointerUp();
              }}
              className={`block h-full w-full touch-none ${cursorClass}`}
              style={{
                imageRendering:
                  activeSize <= 64 || (isOverrideMode && override?.smoothing === 'pixelated')
                    ? 'pixelated'
                    : 'auto',
              }}
            />

            {/* Crisp CSS Pixel Grid overlay for <= 64px inspection */}
            {shouldShowGrid && (
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(20,60,104,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(20,60,104,0.18) 1px, transparent 1px)',
                  backgroundSize: `${displayPx / activeSize}px ${displayPx / activeSize}px`,
                }}
              />
            )}
          </div>

          {/* Interactive SVG Overlay: Shape preview, Axis snap guide & Select Transform Gizmo */}
          <svg
            viewBox="0 0 256 256"
            overflow="visible"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {/* Axis Snap Guide Line (Ctrl held during Move or Brush/Eraser) */}
            {axisGuide && axisGuide.axis === 'x' && (
              <line
                x1={0}
                y1={axisGuide.pos}
                x2={256}
                y2={axisGuide.pos}
                stroke="#0ea5e9"
                strokeWidth={1.25}
                strokeDasharray="4 3"
              />
            )}
            {axisGuide && axisGuide.axis === 'y' && (
              <line
                x1={axisGuide.pos}
                y1={0}
                x2={axisGuide.pos}
                y2={256}
                stroke="#0ea5e9"
                strokeWidth={1.25}
                strokeDasharray="4 3"
              />
            )}

            {/* Shape drag preview */}
            {shapePreview && activeTool === 'line' && (
              <line
                x1={shapePreview.x1}
                y1={shapePreview.y1}
                x2={shapePreview.x2}
                y2={shapePreview.y2}
                stroke={brushColor}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
              />
            )}
            {shapePreview && (activeTool === 'rect' || activeTool === 'roundRect') && (
              <rect
                x={Math.min(shapePreview.x1, shapePreview.x2)}
                y={Math.min(shapePreview.y1, shapePreview.y2)}
                width={Math.abs(shapePreview.x2 - shapePreview.x1)}
                height={Math.abs(shapePreview.y2 - shapePreview.y1)}
                rx={activeTool === 'roundRect' ? 14 : 0}
                fill={shapeFilled ? brushColor : 'none'}
                fillOpacity={brushOpacity}
                stroke={brushColor}
                strokeWidth={strokeWidth}
              />
            )}
            {shapePreview && activeTool === 'ellipse' && (
              <ellipse
                cx={(shapePreview.x1 + shapePreview.x2) / 2}
                cy={(shapePreview.y1 + shapePreview.y2) / 2}
                rx={Math.abs(shapePreview.x2 - shapePreview.x1) / 2}
                ry={Math.abs(shapePreview.y2 - shapePreview.y1) / 2}
                fill={shapeFilled ? brushColor : 'none'}
                fillOpacity={brushOpacity}
                stroke={brushColor}
                strokeWidth={strokeWidth}
              />
            )}

            {/* Active Layer Transform Gizmo (Bottom-Right Resize, Top-Right Rotate around Center Pivot) */}
            {activeTool === 'select' && gizmoBox && !selectedLayer?.locked && (
              <g transform={`translate(${gizmoBox.pivotX}, ${gizmoBox.pivotY}) rotate(${gizmoBox.rotation})`}>
                {/* Bounding frame */}
                <rect
                  x={gizmoBox.localMinX}
                  y={gizmoBox.localMinY}
                  width={Math.max(4, gizmoBox.localMaxX - gizmoBox.localMinX)}
                  height={Math.max(4, gizmoBox.localMaxY - gizmoBox.localMinY)}
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth={1.3}
                  strokeDasharray="4 2.5"
                />

                {/* Center rotation pivot crosshair */}
                <circle cx={0} cy={0} r={3.2} fill="#ffffff" stroke="#0284c7" strokeWidth={1.2} />
                <line x1={-5.5} y1={0} x2={5.5} y2={0} stroke="#0284c7" strokeWidth={0.9} />
                <line x1={0} y1={-5.5} x2={0} y2={5.5} stroke="#0284c7" strokeWidth={0.9} />

                {/* Top-Right Rotate Handle */}
                <g
                  className="pointer-events-auto cursor-grab active:cursor-grabbing"
                  onPointerDown={(e) => startGizmoDrag(e, 'rotate')}
                >
                  <title>Drag to rotate around center pivot (Shift snaps 15°)</title>
                  <circle
                    cx={gizmoBox.localMaxX}
                    cy={gizmoBox.localMinY}
                    r={7.5}
                    fill="#0284c7"
                    stroke="#ffffff"
                    strokeWidth={1.8}
                  />
                  <path
                    d={`M ${gizmoBox.localMaxX + 2.8} ${gizmoBox.localMinY - 1.2} A 3.2 3.2 0 1 0 ${gizmoBox.localMaxX + 1.4} ${gizmoBox.localMinY + 2.8}`}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth={1.3}
                    strokeLinecap="round"
                  />
                  <polygon
                    points={`${gizmoBox.localMaxX + 4.3},${gizmoBox.localMinY - 1.1} ${gizmoBox.localMaxX + 1.3},${gizmoBox.localMinY - 2.3} ${gizmoBox.localMaxX + 2.8},${gizmoBox.localMinY + 0.6}`}
                    fill="#ffffff"
                  />
                </g>

                {/* Bottom-Right Resize Handle */}
                <g
                  className="pointer-events-auto cursor-nwse-resize"
                  onPointerDown={(e) => startGizmoDrag(e, 'resize')}
                >
                  <title>Drag to resize (hold Shift to preserve aspect ratio)</title>
                  <rect
                    x={gizmoBox.localMaxX - 6}
                    y={gizmoBox.localMaxY - 6}
                    width={12}
                    height={12}
                    rx={2}
                    fill="#ffffff"
                    stroke="#0284c7"
                    strokeWidth={2}
                  />
                </g>
              </g>
            )}
          </svg>
        </div>

        {/* File Drag-and-Drop Overlay */}
        {isDragOver && (
          <div className="pointer-events-none absolute inset-3 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-sky-500 bg-sky-100/80 backdrop-blur-sm">
            <Upload className="h-9 w-9 text-sky-700 mb-2" />
            <p className="text-sm font-semibold text-sky-950">Drop PNG, SVG, JPG, or .ico file</p>
            <p className="text-xs text-sky-800 mt-0.5">Imports directly onto transparent layer stack</p>
          </div>
        )}
      </div>

      {/* Bottom Canvas View Controls */}
      <div className="flex w-full flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/10 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-[var(--aero-text-muted)] mr-0.5">Backdrop</span>
          {CHECKER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeChecker(opt.id)}
              title={opt.label}
              aria-label={opt.label}
              className={`h-5 w-5 rounded border cursor-pointer transition-transform ${opt.className} ${
                checkerMode === opt.id
                  ? 'border-sky-600 ring-2 ring-sky-400/60 scale-105'
                  : 'border-black/25 hover:scale-105'
              }`}
            />
          ))}
        </div>

        <div className="font-mono text-[11px] tabular-nums text-[var(--aero-text-muted)]">
          {cursorInfo
            ? `X:${cursorInfo.x} Y:${cursorInfo.y} · Alpha ${cursorInfo.alpha}%`
            : isDrawingToOverride
            ? `Painting ${activeSize}px retouch overlay`
            : 'Drag & drop PNG / SVG / ICO onto canvas'}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleGrid}
            className={`flex items-center gap-1 rounded px-2 py-1 text-xs font-medium cursor-pointer ${
              showGrid ? 'aero-tab-active' : 'aero-btn-glass'
            }`}
            title="Toggle pixel grid (visible at 64px and smaller)"
          >
            <Grid3x3 className="h-3.5 w-3.5" />
            Grid
          </button>
          <button
            type="button"
            onClick={() => onChangeZoom(Math.max(60, zoom - 20))}
            className="aero-btn-glass rounded p-1 cursor-pointer"
            aria-label="Zoom out"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="font-mono tabular-nums w-11 text-center font-medium text-[var(--aero-text)]">
            {zoom}%
          </span>
          <button
            type="button"
            onClick={() => onChangeZoom(Math.min(220, zoom + 20))}
            className="aero-btn-glass rounded p-1 cursor-pointer"
            aria-label="Zoom in"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
};
