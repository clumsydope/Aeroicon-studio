import {
  FolderStyle,
  IconLayer,
  IconProject,
  IcoSize,
  SwatchTheme,
} from '../types/icon';
import { getActiveSwatch } from '../data/presets';
import { drawBadgeDetails, drawBadgePath, roundedRectPath } from './badges';

// Image cache for raster/pixel layers and overlays
const imageCache = new Map<string, HTMLImageElement>();

export function getCachedImage(dataUrl: string): Promise<HTMLImageElement> {
  const existing = imageCache.get(dataUrl);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return Promise.resolve(existing);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      imageCache.set(dataUrl, img);
      resolve(img);
    };
    img.onerror = (err) => reject(err);
    img.src = dataUrl;
  });
}

export async function preloadProjectImages(project: IconProject): Promise<void> {
  const urls: string[] = [];
  for (const layer of project.layers) {
    if (layer.raster?.dataUrl) urls.push(layer.raster.dataUrl);
  }
  for (const ov of Object.values(project.overrides)) {
    if (ov?.pixelOverlayDataUrl) urls.push(ov.pixelOverlayDataUrl);
  }
  await Promise.allSettled(urls.map(getCachedImage));
}

interface FolderGeom {
  left: number;
  right: number;
  top: number;
  bottom: number;
  tabW: number;
  tabH: number;
  frontTop: number;
  tilt: number;
  radius: number;
}

function getFolderGeom(style: FolderStyle, openAngle: number): FolderGeom {
  const openShift = (openAngle - 0.5) * 14;
  switch (style) {
    case 'vista-gloss':
      return { left: 20, right: 236, top: 44, bottom: 218, tabW: 92, tabH: 24, frontTop: 84 + openShift, tilt: 7, radius: 13 };
    case 'aero-glass':
      return { left: 22, right: 234, top: 46, bottom: 218, tabW: 88, tabH: 22, frontTop: 82 + openShift, tilt: 5, radius: 15 };
    case 'ribbon-tab':
      return { left: 18, right: 238, top: 50, bottom: 216, tabW: 112, tabH: 22, frontTop: 86 + openShift, tilt: 0, radius: 12 };
    case 'stacked-slim':
      return { left: 32, right: 224, top: 34, bottom: 222, tabW: 78, tabH: 20, frontTop: 72 + openShift, tilt: 3, radius: 11 };
    case 'flat-modern':
      return { left: 18, right: 238, top: 50, bottom: 212, tabW: 86, tabH: 22, frontTop: 80 + openShift * 0.5, tilt: 0, radius: 14 };
    case 'bauhaus-material':
      return { left: 20, right: 232, top: 44, bottom: 214, tabW: 94, tabH: 26, frontTop: 84 + openShift * 0.4, tilt: 0, radius: 4 };
    case 'kde-breeze':
      return { left: 16, right: 240, top: 48, bottom: 216, tabW: 92, tabH: 20, frontTop: 80 + openShift * 0.45, tilt: 0, radius: 7 };
    case 'win7-classic':
    default:
      return { left: 22, right: 234, top: 46, bottom: 216, tabW: 86, tabH: 22, frontTop: 82 + openShift, tilt: 6, radius: 12 };
  }
}

function drawFolderBack(
  ctx: CanvasRenderingContext2D,
  layer: IconLayer,
  swatch: SwatchTheme,
  targetSize: number,
): void {
  const data = layer.folder;
  if (!data) return;
  const g = getFolderGeom(data.style, data.openAngle ?? 0.5);
  const topColor = data.useThemeColors ? swatch.bodyTop : data.customTop || swatch.bodyTop;
  const botColor = data.useThemeColors ? swatch.bodyBottom : data.customBottom || swatch.bodyBottom;
  const tabSide = data.tabSide ?? 'left';

  ctx.save();

  // Ground ambient shadow (subtle at tiny sizes)
  if (data.style === 'bauhaus-material') {
    // Crisp flat offset Material drafting shadow
    ctx.save();
    ctx.translate(9, 9);
    ctx.fillStyle = 'rgba(24, 24, 24, 0.22)';
    ctx.beginPath();
    roundedRectPath(ctx, g.left, g.top + g.tabH, g.right - g.left, g.bottom - g.top - g.tabH, g.radius);
    ctx.fill();
    ctx.restore();
  } else if (data.style === 'kde-breeze') {
    // Ultra-subtle flat desktop shadow
    if (targetSize >= 24) {
      ctx.save();
      ctx.fillStyle = 'rgba(35, 38, 41, 0.14)';
      roundedRectPath(ctx, g.left + 2, g.bottom - 6, g.right - g.left - 4, 10, 5);
      ctx.fill();
      ctx.restore();
    }
  } else if (targetSize >= 24) {
    ctx.save();
    ctx.fillStyle = swatch.shadowColor;
    ctx.filter = targetSize >= 48 ? 'blur(8px)' : 'blur(2px)';
    ctx.beginPath();
    ctx.ellipse(128, g.bottom + 5, (g.right - g.left) * 0.44, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Back shell silhouette with tab
  ctx.beginPath();
  if (data.style === 'bauhaus-material') {
    // Architectural crisp right-angle stepped Bauhaus tab
    const tr = g.left + g.tabW;
    ctx.moveTo(g.left, g.top);
    ctx.lineTo(tr, g.top);
    ctx.lineTo(tr + 16, g.top + g.tabH);
    ctx.lineTo(g.right, g.top + g.tabH);
    ctx.lineTo(g.right, g.bottom);
    ctx.lineTo(g.left, g.bottom);
    ctx.closePath();
  } else if (data.style === 'kde-breeze') {
    // Faithful Breeze Light angled tab geometry
    const tr = g.left + g.tabW;
    ctx.moveTo(g.left + g.radius, g.top);
    ctx.lineTo(tr - 8, g.top);
    ctx.lineTo(tr + 14, g.top + g.tabH);
    ctx.lineTo(g.right - g.radius, g.top + g.tabH);
    ctx.quadraticCurveTo(g.right, g.top + g.tabH, g.right, g.top + g.tabH + g.radius);
    ctx.lineTo(g.right, g.bottom - g.radius);
    ctx.quadraticCurveTo(g.right, g.bottom, g.right - g.radius, g.bottom);
    ctx.lineTo(g.left + g.radius, g.bottom);
    ctx.quadraticCurveTo(g.left, g.bottom, g.left, g.bottom - g.radius);
    ctx.lineTo(g.left, g.top + g.radius);
    ctx.quadraticCurveTo(g.left, g.top, g.left + g.radius, g.top);
  } else if (data.style === 'ribbon-tab') {
    const cx = 128;
    const tl = cx - g.tabW / 2;
    const tr = cx + g.tabW / 2;
    ctx.moveTo(g.left + g.radius, g.top + g.tabH);
    ctx.lineTo(tl - 8, g.top + g.tabH);
    ctx.quadraticCurveTo(tl, g.top + g.tabH, tl + 6, g.top + 8);
    ctx.quadraticCurveTo(tl + 11, g.top, tl + 20, g.top);
    ctx.lineTo(tr - 20, g.top);
    ctx.quadraticCurveTo(tr - 11, g.top, tr - 6, g.top + 8);
    ctx.quadraticCurveTo(tr, g.top + g.tabH, tr + 8, g.top + g.tabH);
    ctx.lineTo(g.right - g.radius, g.top + g.tabH);
    ctx.quadraticCurveTo(g.right, g.top + g.tabH, g.right, g.top + g.tabH + g.radius);
    ctx.lineTo(g.right, g.bottom - g.radius);
    ctx.quadraticCurveTo(g.right, g.bottom, g.right - g.radius, g.bottom);
    ctx.lineTo(g.left + g.radius, g.bottom);
    ctx.quadraticCurveTo(g.left, g.bottom, g.left, g.bottom - g.radius);
    ctx.lineTo(g.left, g.top + g.tabH + g.radius);
    ctx.quadraticCurveTo(g.left, g.top + g.tabH, g.left + g.radius, g.top + g.tabH);
  } else if (tabSide === 'right') {
    const tl = g.right - g.tabW;
    ctx.moveTo(g.left + g.radius, g.top + g.tabH);
    ctx.lineTo(tl - 10, g.top + g.tabH);
    ctx.quadraticCurveTo(tl - 2, g.top + g.tabH, tl + 4, g.top + 8);
    ctx.quadraticCurveTo(tl + 9, g.top, tl + 18, g.top);
    ctx.lineTo(g.right - g.radius, g.top);
    ctx.quadraticCurveTo(g.right, g.top, g.right, g.top + g.radius);
    ctx.lineTo(g.right, g.bottom - g.radius);
    ctx.quadraticCurveTo(g.right, g.bottom, g.right - g.radius, g.bottom);
    ctx.lineTo(g.left + g.radius, g.bottom);
    ctx.quadraticCurveTo(g.left, g.bottom, g.left, g.bottom - g.radius);
    ctx.lineTo(g.left, g.top + g.tabH + g.radius);
    ctx.quadraticCurveTo(g.left, g.top + g.tabH, g.left + g.radius, g.top + g.tabH);
  } else {
    const tr = g.left + g.tabW;
    ctx.moveTo(g.left + g.radius, g.top);
    ctx.lineTo(tr - 14, g.top);
    ctx.quadraticCurveTo(tr - 4, g.top, tr + 2, g.top + 9);
    ctx.quadraticCurveTo(tr + 8, g.top + g.tabH, tr + 18, g.top + g.tabH);
    ctx.lineTo(g.right - g.radius, g.top + g.tabH);
    ctx.quadraticCurveTo(g.right, g.top + g.tabH, g.right, g.top + g.tabH + g.radius);
    ctx.lineTo(g.right, g.bottom - g.radius);
    ctx.quadraticCurveTo(g.right, g.bottom, g.right - g.radius, g.bottom);
    ctx.lineTo(g.left + g.radius, g.bottom);
    ctx.quadraticCurveTo(g.left, g.bottom, g.left, g.bottom - g.radius);
    ctx.lineTo(g.left, g.top + g.radius);
    ctx.quadraticCurveTo(g.left, g.top, g.left + g.radius, g.top);
  }
  ctx.closePath();

  if (data.style === 'bauhaus-material') {
    ctx.fillStyle = topColor;
    ctx.fill();
    // Crisp dark ink outline
    ctx.lineWidth = targetSize <= 24 ? 10 : 5;
    ctx.strokeStyle = '#181818';
    ctx.stroke();
  } else if (data.style === 'kde-breeze') {
    ctx.fillStyle = botColor;
    ctx.fill();
    // Breeze top tab highlight
    ctx.lineWidth = targetSize <= 24 ? 6 : 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.stroke();
  } else {
    const grad = ctx.createLinearGradient(0, g.top, 0, g.bottom);
    grad.addColorStop(0, topColor);
    grad.addColorStop(0.55, data.useThemeColors ? swatch.tabColor : topColor);
    grad.addColorStop(1, botColor);
    ctx.fillStyle = grad;
    ctx.fill();

    // Crisp inner highlight along tab rim
    ctx.lineWidth = targetSize <= 24 ? 6 : 2.6;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.stroke();

    // Outer refined hairline border for crisp separation on any desktop wallpaper
    ctx.lineWidth = targetSize <= 24 ? 7 : 2.4;
    ctx.strokeStyle = 'rgba(10, 32, 58, 0.32)';
    ctx.stroke();

    // Soft inner shadow cavity
    if (data.style !== 'flat-modern') {
      const innerGrad = ctx.createLinearGradient(0, g.top + g.tabH, 0, g.frontTop + 34);
      innerGrad.addColorStop(0, 'rgba(0, 18, 42, 0.16)');
      innerGrad.addColorStop(1, 'rgba(0, 18, 42, 0)');
      ctx.fillStyle = innerGrad;
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawFolderPaper(
  ctx: CanvasRenderingContext2D,
  layer: IconLayer,
  swatch: SwatchTheme,
  targetSize: number,
): void {
  const data = layer.folder;
  if (!data || data.paperStyle === 'none') return;
  const g = getFolderGeom(data.style, data.openAngle ?? 0.5);
  const paperStyle = data.paperStyle ?? 'sheets';
  const topY = g.frontTop - 22;

  ctx.save();
  // Slight shadow under inserts
  ctx.shadowColor = 'rgba(8, 30, 56, 0.25)';
  ctx.shadowBlur = targetSize >= 48 ? 6 : 1;
  ctx.shadowOffsetY = 2;

  if (paperStyle === 'photo') {
    // Tilted glossy photo card + landscape art
    ctx.save();
    ctx.translate(106, topY + 26);
    ctx.rotate(-0.14);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    roundedRectPath(ctx, -46, -24, 92, 68, 4);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    const sky = ctx.createLinearGradient(0, -18, 0, 34);
    sky.addColorStop(0, '#58b4ff');
    sky.addColorStop(0.65, '#c4ebff');
    sky.addColorStop(1, '#68cf7f');
    ctx.fillStyle = sky;
    ctx.fillRect(-40, -18, 80, 52);
    ctx.fillStyle = '#ffe678';
    ctx.beginPath();
    ctx.arc(-18, -4, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2fa866';
    ctx.beginPath();
    ctx.moveTo(-40, 34);
    ctx.quadraticCurveTo(-8, 10, 40, 30);
    ctx.lineTo(40, 34);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(154, topY + 24);
    ctx.rotate(0.11);
    ctx.beginPath();
    roundedRectPath(ctx, -42, -22, 84, 62, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    const sunset = ctx.createLinearGradient(0, -16, 0, 32);
    sunset.addColorStop(0, '#ff8f6b');
    sunset.addColorStop(0.7, '#ffd782');
    sunset.addColorStop(1, '#7c5cbf');
    ctx.fillStyle = sunset;
    ctx.fillRect(-36, -16, 72, 48);
    ctx.restore();
  } else if (paperStyle === 'disc') {
    // Shiny optical disc peeking out
    ctx.save();
    ctx.translate(128, topY + 34);
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    const cd = ctx.createConicGradient(0.4, 0, 0);
    cd.addColorStop(0, '#e8f4ff');
    cd.addColorStop(0.18, '#9fd9ff');
    cd.addColorStop(0.35, '#d7b5ff');
    cd.addColorStop(0.55, '#ffffff');
    cd.addColorStop(0.72, '#9cf5d5');
    cd.addColorStop(0.88, '#ffd6e7');
    cd.addColorStop(1, '#e8f4ff');
    ctx.fillStyle = cd;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.stroke();
    ctx.fillStyle = swatch.bodyTop;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (paperStyle === 'code') {
    // Clean editor card peeking out
    ctx.save();
    ctx.translate(128, topY + 24);
    ctx.beginPath();
    roundedRectPath(ctx, -74, -22, 148, 72, 6);
    ctx.fillStyle = '#1d2b3b';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#5ec7ff';
    ctx.fillRect(-58, -10, 44, 6);
    ctx.fillStyle = '#7de8a6';
    ctx.fillRect(-8, -10, 32, 6);
    ctx.fillStyle = '#ffd36b';
    ctx.fillRect(-58, 4, 64, 6);
    ctx.fillStyle = '#ff8e9e';
    ctx.fillRect(14, 4, 38, 6);
    ctx.restore();
  } else {
    // Stacked crisp white document sheets
    ctx.save();
    ctx.translate(128, topY + 22);
    ctx.rotate(-0.04);
    ctx.beginPath();
    roundedRectPath(ctx, -78, -14, 152, 64, 5);
    ctx.fillStyle = data.paperTint || '#edf4fc';
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(128, topY + 26);
    ctx.rotate(0.025);
    ctx.beginPath();
    roundedRectPath(ctx, -74, -14, 148, 66, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = 'rgba(30, 82, 134, 0.16)';
    ctx.fillRect(-58, -2, 82, 5);
    ctx.fillRect(-58, 9, 108, 4);
    ctx.restore();
  }

  ctx.restore();
}

function drawFolderFront(
  ctx: CanvasRenderingContext2D,
  layer: IconLayer,
  swatch: SwatchTheme,
  targetSize: number,
): void {
  const data = layer.folder;
  if (!data) return;
  const g = getFolderGeom(data.style, data.openAngle ?? 0.5);
  const fTop = data.useThemeColors ? swatch.frontTop : data.customTop || swatch.frontTop;
  const fMid = data.useThemeColors ? swatch.frontMid : data.customTop || swatch.frontMid;
  const fBot = data.useThemeColors ? swatch.frontBottom : data.customBottom || swatch.frontBottom;
  const gloss = data.glossIntensity ?? 0.85;
  const isGlass = data.style === 'aero-glass' || data.style === 'vista-gloss';

  ctx.save();

  // Dedicated Bauhaus Material front color-block flap
  if (data.style === 'bauhaus-material') {
    ctx.beginPath();
    ctx.rect(g.left, g.frontTop, g.right - g.left, g.bottom - g.frontTop);
    ctx.fillStyle = fTop;
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.rect(g.left, g.frontTop, g.right - g.left, g.bottom - g.frontTop);
    ctx.clip();

    // Bold left geometric vertical color bar
    ctx.fillStyle = fBot;
    ctx.fillRect(g.left, g.frontTop, 42, g.bottom - g.frontTop);

    // Classic Bauhaus quarter-circle accent in bottom-right
    ctx.fillStyle = swatch.bodyTop;
    ctx.beginPath();
    ctx.arc(g.right, g.bottom, 58, Math.PI, Math.PI * 1.5);
    ctx.lineTo(g.right, g.bottom);
    ctx.closePath();
    ctx.fill();

    // Crisp horizontal dividing rule
    ctx.fillStyle = '#181818';
    ctx.fillRect(g.left, g.frontTop + 14, g.right - g.left, 3.5);
    ctx.restore();

    // Bold outer ink contour
    ctx.strokeStyle = '#181818';
    ctx.lineWidth = targetSize <= 24 ? 10 : 5;
    ctx.strokeRect(g.left, g.frontTop, g.right - g.left, g.bottom - g.frontTop);
    ctx.restore();
    return;
  }

  // Dedicated KDE Plasma Breeze Light flat-layered flap
  if (data.style === 'kde-breeze') {
    const breezePath = () => {
      ctx.beginPath();
      const stepX = g.left + 86;
      const stepTop = g.frontTop + 12;
      ctx.moveTo(g.left, stepTop + 12);
      ctx.lineTo(stepX - 18, stepTop + 12);
      ctx.lineTo(stepX + 4, g.frontTop);
      ctx.lineTo(g.right - g.radius, g.frontTop);
      ctx.quadraticCurveTo(g.right, g.frontTop, g.right, g.frontTop + g.radius);
      ctx.lineTo(g.right, g.bottom - g.radius);
      ctx.quadraticCurveTo(g.right, g.bottom, g.right - g.radius, g.bottom);
      ctx.lineTo(g.left + g.radius, g.bottom);
      ctx.quadraticCurveTo(g.left, g.bottom, g.left, g.bottom - g.radius);
      ctx.closePath();
    };

    breezePath();
    const grad = ctx.createLinearGradient(0, g.frontTop, 0, g.bottom);
    grad.addColorStop(0, fTop);
    grad.addColorStop(1, fBot);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.save();
    breezePath();
    ctx.clip();
    // Crisp 1px-inspired top highlight strip along the Breeze flap ridge
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.fillRect(g.left, g.frontTop, g.right - g.left, 3.5);
    ctx.fillRect(g.left, g.frontTop + 24, 78, 2.5);
    // Classic Breeze bottom darker bevel lip
    ctx.fillStyle = 'rgba(0, 22, 42, 0.16)';
    ctx.fillRect(g.left, g.bottom - 7, g.right - g.left, 7);
    ctx.restore();

    breezePath();
    ctx.lineWidth = targetSize <= 24 ? 5 : 1.8;
    ctx.strokeStyle = 'rgba(18, 52, 82, 0.22)';
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Front flap path with subtle perspective tilt
  const pathFront = () => {
    ctx.beginPath();
    const lx = g.left - g.tilt * 0.55;
    const rx = g.right + g.tilt * 0.55;
    ctx.moveTo(lx + g.radius, g.frontTop);
    ctx.lineTo(rx - g.radius, g.frontTop);
    ctx.quadraticCurveTo(rx, g.frontTop, rx, g.frontTop + g.radius);
    ctx.lineTo(g.right - 2, g.bottom - g.radius);
    ctx.quadraticCurveTo(g.right - 2, g.bottom, g.right - g.radius - 2, g.bottom);
    ctx.lineTo(g.left + g.radius + 2, g.bottom);
    ctx.quadraticCurveTo(g.left + 2, g.bottom, g.left + 2, g.bottom - g.radius);
    ctx.lineTo(lx, g.frontTop + g.radius);
    ctx.quadraticCurveTo(lx, g.frontTop, lx + g.radius, g.frontTop);
    ctx.closePath();
  };

  pathFront();
  const bodyGrad = ctx.createLinearGradient(0, g.frontTop, 0, g.bottom);
  if (data.style === 'aero-glass') {
    bodyGrad.addColorStop(0, hexWithAlpha(fTop, 0.84));
    bodyGrad.addColorStop(0.45, hexWithAlpha(fMid, 0.78));
    bodyGrad.addColorStop(1, hexWithAlpha(fBot, 0.92));
  } else if (data.style === 'flat-modern') {
    bodyGrad.addColorStop(0, fTop);
    bodyGrad.addColorStop(1, fMid);
  } else {
    bodyGrad.addColorStop(0, fTop);
    bodyGrad.addColorStop(0.46, fMid);
    bodyGrad.addColorStop(0.54, mixHex(fMid, fBot, 0.35));
    bodyGrad.addColorStop(1, fBot);
  }
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Clip inside front flap for Frutiger Aero glass reflections
  ctx.save();
  pathFront();
  ctx.clip();

  if (data.style !== 'flat-modern') {
    // Classic curved glossy top glass wave
    ctx.beginPath();
    ctx.moveTo(g.left - 16, g.frontTop - 4);
    ctx.lineTo(g.right + 16, g.frontTop - 4);
    ctx.lineTo(g.right + 16, g.frontTop + (g.bottom - g.frontTop) * 0.48);
    ctx.bezierCurveTo(
      172,
      g.frontTop + (g.bottom - g.frontTop) * 0.36,
      86,
      g.frontTop + (g.bottom - g.frontTop) * 0.6,
      g.left - 16,
      g.frontTop + (g.bottom - g.frontTop) * 0.46,
    );
    ctx.closePath();

    const sheen = ctx.createLinearGradient(0, g.frontTop, 0, g.frontTop + (g.bottom - g.frontTop) * 0.56);
    sheen.addColorStop(0, `rgba(255, 255, 255, ${0.58 * gloss * swatch.sheenOpacity})`);
    sheen.addColorStop(0.55, `rgba(255, 255, 255, ${0.22 * gloss * swatch.sheenOpacity})`);
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = sheen;
    ctx.fill();

    // Diagonal crystal ray for vista/aero glass styles
    if (isGlass) {
      ctx.beginPath();
      ctx.moveTo(g.left + 12, g.frontTop);
      ctx.lineTo(g.left + 84, g.frontTop);
      ctx.lineTo(g.left + 22, g.bottom);
      ctx.lineTo(g.left - 24, g.bottom);
      ctx.closePath();
      const ray = ctx.createLinearGradient(g.left, g.frontTop, g.left + 72, g.bottom);
      ray.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
      ray.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = ray;
      ctx.fill();
    }

    // Bottom internal bounce glow
    const bounce = ctx.createLinearGradient(0, g.bottom - 34, 0, g.bottom);
    bounce.addColorStop(0, 'rgba(255, 255, 255, 0)');
    bounce.addColorStop(1, `rgba(255, 255, 255, ${0.38 * gloss})`);
    ctx.fillStyle = bounce;
    ctx.fillRect(g.left - 12, g.bottom - 34, g.right - g.left + 24, 34);

    // Top razor white specular edge
    ctx.beginPath();
    ctx.moveTo(g.left - g.tilt * 0.4 + 10, g.frontTop + 2.5);
    ctx.lineTo(g.right + g.tilt * 0.4 - 10, g.frontTop + 2.5);
    ctx.strokeStyle = swatch.rimHighlight;
    ctx.lineWidth = targetSize <= 24 ? 5 : 3.2;
    ctx.globalAlpha = 0.86;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Subtle ribbon stripe for ribbon-tab style
  if (data.style === 'ribbon-tab') {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(g.left, g.frontTop + 20, g.right - g.left, 12);
  }

  ctx.restore();

  // Crisp outer rim stroke
  pathFront();
  ctx.lineWidth = targetSize <= 24 ? 7 : 2.6;
  ctx.strokeStyle = 'rgba(10, 32, 58, 0.34)';
  ctx.stroke();

  // Inner glass rim inset
  if (data.style !== 'flat-modern') {
    ctx.save();
    pathFront();
    ctx.clip();
    ctx.lineWidth = targetSize <= 24 ? 4 : 3.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawBadgeLayer(
  ctx: CanvasRenderingContext2D,
  layer: IconLayer,
  swatch: SwatchTheme,
  targetSize: number,
): void {
  const b = layer.badge;
  if (!b || b.badgeId === 'none') return;
  const fill = b.useThemeColors ? swatch.badgeColor : b.fillColor || swatch.badgeColor;
  const accent = b.useThemeColors ? swatch.badgeAccent : b.accentColor || swatch.badgeAccent;
  const ratio = b.sizeRatio ?? 0.34;
  const scale = (256 * ratio) / 22;

  ctx.save();
  ctx.translate(128, 128);
  ctx.scale(scale, scale);

  if (b.dropShadow !== false && targetSize >= 24) {
    ctx.shadowColor = 'rgba(255, 255, 255, 0.55)';
    ctx.shadowOffsetY = 1.1;
    ctx.shadowBlur = 0.6;
  }

  if (b.embossStyle === 'frosted') {
    // Glass circular medallion behind emblem
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, 12.6, 0, Math.PI * 2);
    const med = ctx.createLinearGradient(0, -12, 0, 12);
    med.addColorStop(0, 'rgba(255,255,255,0.85)');
    med.addColorStop(1, 'rgba(232,244,255,0.46)');
    ctx.fillStyle = med;
    ctx.fill();
    ctx.lineWidth = 0.85;
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.stroke();
    ctx.restore();
    ctx.scale(0.76, 0.76);
  }

  drawBadgePath(ctx, b.badgeId);
  if (b.embossStyle === 'flat') {
    ctx.fillStyle = fill;
    ctx.fill();
  } else {
    const grad = ctx.createLinearGradient(0, -10, 0, 10);
    grad.addColorStop(0, lightenHex(fill, 0.28));
    grad.addColorStop(0.5, fill);
    grad.addColorStop(1, darkenHex(fill, 0.16));
    ctx.fillStyle = grad;
    ctx.fill();
  }

  if ((b.outlineWidth ?? 0) > 0) {
    ctx.lineWidth = (b.outlineWidth ?? 1.5) * 0.45;
    ctx.strokeStyle = b.outlineColor || 'rgba(255, 255, 255, 0.75)';
    ctx.stroke();
  }

  ctx.shadowColor = 'transparent';
  drawBadgeDetails(ctx, b.badgeId, accent, fill);

  ctx.restore();
}

function drawShapeLayer(ctx: CanvasRenderingContext2D, layer: IconLayer): void {
  const s = layer.shape;
  if (!s) return;
  ctx.save();
  ctx.beginPath();
  if (s.kind === 'line') {
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.strokeStyle = s.strokeColor;
    ctx.lineWidth = Math.max(1, s.strokeWidth);
    ctx.lineCap = 'round';
    ctx.stroke();
  } else if (s.kind === 'ellipse') {
    const cx = (s.x1 + s.x2) / 2;
    const cy = (s.y1 + s.y2) / 2;
    const rx = Math.abs(s.x2 - s.x1) / 2;
    const ry = Math.abs(s.y2 - s.y1) / 2;
    ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
    if (s.filled) {
      ctx.fillStyle = s.fillColor;
      ctx.fill();
    }
    if (s.strokeWidth > 0) {
      ctx.strokeStyle = s.strokeColor;
      ctx.lineWidth = s.strokeWidth;
      ctx.stroke();
    }
  } else {
    const x = Math.min(s.x1, s.x2);
    const y = Math.min(s.y1, s.y2);
    const w = Math.abs(s.x2 - s.x1);
    const h = Math.abs(s.y2 - s.y1);
    if (s.kind === 'roundRect') {
      roundedRectPath(ctx, x, y, w, h, s.cornerRadius ?? 14);
    } else {
      ctx.rect(x, y, w, h);
    }
    if (s.filled) {
      ctx.fillStyle = s.fillColor;
      ctx.fill();
    }
    if (s.strokeWidth > 0) {
      ctx.strokeStyle = s.strokeColor;
      ctx.lineWidth = s.strokeWidth;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawTextLayer(ctx: CanvasRenderingContext2D, layer: IconLayer): void {
  const t = layer.text;
  if (!t || !t.text) return;
  ctx.save();
  const stylePrefix = t.italic ? 'italic ' : '';
  const quotedFont = t.fontFamily.includes(' ') ? `"${t.fontFamily}"` : t.fontFamily;
  ctx.font = `${stylePrefix}${t.fontWeight} ${t.fontSize}px ${quotedFont}, "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (t.shadow) {
    ctx.shadowColor = 'rgba(8, 30, 56, 0.45)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
  }
  if (t.strokeWidth && t.strokeWidth > 0 && t.strokeColor) {
    ctx.lineWidth = t.strokeWidth * 2;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = t.strokeColor;
    ctx.strokeText(t.text, 128, 128);
  }
  ctx.fillStyle = t.color;
  ctx.fillText(t.text, 128, 128);

  if (t.underline) {
    const metrics = ctx.measureText(t.text);
    const lineW = Math.max(8, metrics.width);
    const underlineY = 128 + t.fontSize * 0.44;
    const thickness = Math.max(1.5, t.fontSize * 0.08);
    ctx.fillStyle = t.color;
    ctx.fillRect(128 - lineW / 2, underlineY - thickness / 2, lineW, thickness);
  }
  ctx.restore();
}

/**
 * Renders the full project composition directly into a target Canvas at exact `targetSize x targetSize`,
 * honoring per-resolution overrides when enabled.
 */
export function renderProjectToCanvas(
  project: IconProject,
  targetCanvas: HTMLCanvasElement,
  targetSize: IcoSize,
  ignoreOverrides = false,
): void {
  if (targetCanvas.width !== targetSize) targetCanvas.width = targetSize;
  if (targetCanvas.height !== targetSize) targetCanvas.height = targetSize;

  const ctx = targetCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  ctx.clearRect(0, 0, targetSize, targetSize);

  const ov = !ignoreOverrides ? project.overrides[targetSize] : undefined;
  const ovActive = Boolean(ov?.enabled);
  const smoothing = ovActive ? ov?.smoothing === 'smooth' : true;
  ctx.imageSmoothingEnabled = smoothing;
  ctx.imageSmoothingQuality = smoothing ? 'high' : 'low';

  const swatch = getActiveSwatch(project);
  const ratio = targetSize / 256;

  for (const layer of project.layers) {
    const layerOv = ovActive ? ov?.layers[layer.id] : undefined;
    const isVisible = layerOv?.visible ?? layer.visible;
    if (!isVisible) continue;

    const alpha = Math.max(0, Math.min(1, layerOv?.opacity ?? layer.opacity));
    if (alpha <= 0) continue;

    const dxPx = layerOv?.offsetX ?? 0;
    const dyPx = layerOv?.offsetY ?? 0;
    const multScale = layerOv?.scale ?? 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = layer.blendMode;

    // Apply target resolution scaling + master & override transform around center
    ctx.translate(targetSize / 2 + dxPx, targetSize / 2 + dyPx);
    ctx.scale(ratio * multScale, ratio * multScale);
    ctx.translate(layer.transform.x, layer.transform.y);
    ctx.rotate((layer.transform.rotation * Math.PI) / 180);
    ctx.scale(layer.transform.scaleX, layer.transform.scaleY);
    ctx.translate(-128, -128);

    switch (layer.type) {
      case 'folder-back':
        drawFolderBack(ctx, layer, swatch, targetSize);
        break;
      case 'folder-paper':
        drawFolderPaper(ctx, layer, swatch, targetSize);
        break;
      case 'folder-front':
        drawFolderFront(ctx, layer, swatch, targetSize);
        break;
      case 'badge':
        drawBadgeLayer(ctx, layer, swatch, targetSize);
        break;
      case 'shape':
        drawShapeLayer(ctx, layer);
        break;
      case 'text':
        drawTextLayer(ctx, layer);
        break;
      case 'image':
      case 'pixel': {
        const url = layer.raster?.dataUrl;
        if (url) {
          const img = imageCache.get(url);
          if (img && img.complete && img.naturalWidth > 0) {
            ctx.drawImage(img, 0, 0, 256, 256);
          }
        }
        break;
      }
    }

    ctx.restore();
  }

  // Draw per-resolution manual pixel retouch overlay directly at target resolution
  if (ovActive && ov?.pixelOverlayDataUrl) {
    const img = imageCache.get(ov.pixelOverlayDataUrl);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, targetSize, targetSize);
      ctx.restore();
    }
  }
}

export function renderProjectDataUrl(
  project: IconProject,
  targetSize: IcoSize,
  ignoreOverrides = false,
): string {
  const c = document.createElement('canvas');
  renderProjectToCanvas(project, c, targetSize, ignoreOverrides);
  return c.toDataURL('image/png');
}

export interface LayerGizmoBox {
  pivotX: number; // Master 256x256 rotation pivot X (128 + transform.x + override)
  pivotY: number; // Master 256x256 rotation pivot Y
  // Bounding box rectangle in pivot-local unrotated space (relative to pivotX, pivotY)
  localMinX: number;
  localMinY: number;
  localMaxX: number;
  localMaxY: number;
  rotation: number; // Degrees
}

let hitCanvas: HTMLCanvasElement | null = null;
function getHitCanvas(dim = 128): HTMLCanvasElement {
  if (!hitCanvas) {
    hitCanvas = document.createElement('canvas');
  }
  if (hitCanvas.width !== dim) hitCanvas.width = dim;
  if (hitCanvas.height !== dim) hitCanvas.height = dim;
  return hitCanvas;
}

function drawLayerContentOnly(
  ctx: CanvasRenderingContext2D,
  layer: IconLayer,
  swatch: SwatchTheme,
  targetSize: number,
): void {
  switch (layer.type) {
    case 'folder-back':
      drawFolderBack(ctx, layer, swatch, targetSize);
      break;
    case 'folder-paper':
      drawFolderPaper(ctx, layer, swatch, targetSize);
      break;
    case 'folder-front':
      drawFolderFront(ctx, layer, swatch, targetSize);
      break;
    case 'badge':
      drawBadgeLayer(ctx, layer, swatch, targetSize);
      break;
    case 'shape':
      drawShapeLayer(ctx, layer);
      break;
    case 'text':
      drawTextLayer(ctx, layer);
      break;
    case 'image':
    case 'pixel': {
      const url = layer.raster?.dataUrl;
      if (url) {
        const img = imageCache.get(url);
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, 0, 0, 256, 256);
        }
      }
      break;
    }
  }
}

/**
 * Pixel-accurate alpha hit-testing from the topmost visible unlocked layer downward.
 * Returns the layer ID whose opaque pixel is under (masterX, masterY), or null if empty.
 */
export function hitTestTopmostLayer(
  project: IconProject,
  masterX: number,
  masterY: number,
  activeSize: IcoSize,
  includeLocked = false,
): string | null {
  const dim = 128;
  const scale = dim / 256;
  const px = Math.floor(masterX * scale);
  const py = Math.floor(masterY * scale);
  if (px < 0 || py < 0 || px >= dim || py >= dim) return null;

  const hc = getHitCanvas(dim);
  const ctx = hc.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  const swatch = getActiveSwatch(project);
  const ov = project.overrides[activeSize];
  const ovActive = Boolean(ov?.enabled);
  const ovToMaster = 256 / activeSize;

  for (let i = project.layers.length - 1; i >= 0; i--) {
    const layer = project.layers[i];
    if (!includeLocked && layer.locked) continue;
    const layerOv = ovActive ? ov?.layers[layer.id] : undefined;
    const isVisible = layerOv?.visible ?? layer.visible;
    if (!isVisible) continue;
    const alpha = layerOv?.opacity ?? layer.opacity;
    if (alpha <= 0.02) continue;

    ctx.clearRect(0, 0, dim, dim);
    ctx.save();
    const dxMaster = (layerOv?.offsetX ?? 0) * ovToMaster;
    const dyMaster = (layerOv?.offsetY ?? 0) * ovToMaster;
    const multScale = layerOv?.scale ?? 1;

    ctx.translate((128 + dxMaster) * scale, (128 + dyMaster) * scale);
    ctx.scale(scale * multScale, scale * multScale);
    ctx.translate(layer.transform.x, layer.transform.y);
    ctx.rotate((layer.transform.rotation * Math.PI) / 180);
    ctx.scale(layer.transform.scaleX, layer.transform.scaleY);
    ctx.translate(-128, -128);

    drawLayerContentOnly(ctx, layer, swatch, activeSize);
    ctx.restore();

    // Check 3x3 pixel neighborhood so thin lines/text remain easy to grab
    const sampleSize = 3;
    const sx = Math.max(0, px - 1);
    const sy = Math.max(0, py - 1);
    const sw = Math.min(dim - sx, sampleSize);
    const sh = Math.min(dim - sy, sampleSize);
    const data = ctx.getImageData(sx, sy, sw, sh).data;
    for (let k = 3; k < data.length; k += 4) {
      if (data[k] > 18) {
        return layer.id;
      }
    }
  }
  return null;
}

/**
 * Computes the unrotated bounding box around the layer's exact center pivot
 * in master 256x256 space so the resize/rotate handles hug the element tightly.
 */
export function getLayerGizmoBox(
  project: IconProject,
  layer: IconLayer,
  activeSize: IcoSize,
): LayerGizmoBox {
  const dim = 128;
  const hc = getHitCanvas(dim);
  const ctx = hc.getContext('2d', { willReadFrequently: true });
  const swatch = getActiveSwatch(project);
  const ov = project.overrides[activeSize];
  const ovActive = Boolean(ov?.enabled);
  const layerOv = ovActive ? ov?.layers[layer.id] : undefined;
  const ovToMaster = 256 / activeSize;

  const multScale = layerOv?.scale ?? 1;
  const pivotX = 128 + layer.transform.x * multScale + (layerOv?.offsetX ?? 0) * ovToMaster;
  const pivotY = 128 + layer.transform.y * multScale + (layerOv?.offsetY ?? 0) * ovToMaster;

  if (!ctx) {
    return {
      pivotX,
      pivotY,
      localMinX: -64,
      localMinY: -64,
      localMaxX: 64,
      localMaxY: 64,
      rotation: layer.transform.rotation,
    };
  }

  ctx.clearRect(0, 0, dim, dim);
  ctx.save();
  ctx.scale(dim / 256, dim / 256);
  drawLayerContentOnly(ctx, layer, swatch, activeSize);
  ctx.restore();

  const img = ctx.getImageData(0, 0, dim, dim).data;
  let minX = dim;
  let minY = dim;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < dim; y++) {
    for (let x = 0; x < dim; x++) {
      if (img[(y * dim + x) * 4 + 3] > 10) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX) {
    // Empty raster layer fallback box
    minX = 32;
    minY = 32;
    maxX = 96;
    maxY = 96;
  }

  const toMaster = 256 / dim;
  const sx = layer.transform.scaleX * multScale;
  const sy = layer.transform.scaleY * multScale;

  const rawMinX = (minX * toMaster - 128) * sx;
  const rawMaxX = ((maxX + 1) * toMaster - 128) * sx;
  const rawMinY = (minY * toMaster - 128) * sy;
  const rawMaxY = ((maxY + 1) * toMaster - 128) * sy;

  return {
    pivotX,
    pivotY,
    localMinX: Math.min(rawMinX, rawMaxX),
    localMaxX: Math.max(rawMinX, rawMaxX),
    localMinY: Math.min(rawMinY, rawMaxY),
    localMaxY: Math.max(rawMinY, rawMaxY),
    rotation: layer.transform.rotation,
  };
}

/* Color math helpers */
function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((ch) => ch + ch).join('') : clean.padEnd(6, '0');
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ];
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${clamp(r).toString(16).padStart(2, '0')}${clamp(g).toString(16).padStart(2, '0')}${clamp(b).toString(16).padStart(2, '0')}`;
}

function hexWithAlpha(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function mixHex(a: string, b: string, t: number): string {
  const [r1, g1, b1] = parseHex(a);
  const [r2, g2, b2] = parseHex(b);
  return toHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

function lightenHex(hex: string, amt: number): string {
  return mixHex(hex, '#ffffff', amt);
}

function darkenHex(hex: string, amt: number): string {
  return mixHex(hex, '#000000', amt);
}
