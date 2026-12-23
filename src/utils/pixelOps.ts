/**
 * Pixel-level drawing utilities for freehand brush, eraser, flood fill, and eyedropper.
 */
export function floodFillCanvas(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  fillHex: string,
  fillAlpha = 1,
  tolerance = 28,
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return;

  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;
  const startIdx = (sy * w + sx) * 4;
  const tr = data[startIdx];
  const tg = data[startIdx + 1];
  const tb = data[startIdx + 2];
  const ta = data[startIdx + 3];

  const [fr, fg, fb] = hexToRgb(fillHex);
  const fa = Math.round(Math.max(0, Math.min(1, fillAlpha)) * 255);

  if (
    Math.abs(tr - fr) <= 2 &&
    Math.abs(tg - fg) <= 2 &&
    Math.abs(tb - fb) <= 2 &&
    Math.abs(ta - fa) <= 2
  ) {
    return;
  }

  const visited = new Uint8Array(w * h);
  const stack: number[] = [sx, sy];

  const matches = (idx: number) =>
    Math.abs(data[idx] - tr) <= tolerance &&
    Math.abs(data[idx + 1] - tg) <= tolerance &&
    Math.abs(data[idx + 2] - tb) <= tolerance &&
    Math.abs(data[idx + 3] - ta) <= tolerance;

  while (stack.length > 0) {
    const y = stack.pop()!;
    const x = stack.pop()!;
    const p = y * w + x;
    if (visited[p]) continue;
    const idx = p * 4;
    if (!matches(idx)) continue;

    visited[p] = 1;
    data[idx] = fr;
    data[idx + 1] = fg;
    data[idx + 2] = fb;
    data[idx + 3] = fa;

    if (x > 0) stack.push(x - 1, y);
    if (x < w - 1) stack.push(x + 1, y);
    if (y > 0) stack.push(x, y - 1);
    if (y < h - 1) stack.push(x, y + 1);
  }

  ctx.putImageData(img, 0, 0);
}

export function drawBrushStroke(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  size: number,
  alpha: number,
  erase: boolean,
  hardPixel: boolean,
): void {
  ctx.save();
  if (erase) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = `rgba(0,0,0,${alpha})`;
    ctx.fillStyle = `rgba(0,0,0,${alpha})`;
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
  }

  if (hardPixel) {
    // Crisp Bresenham-like square stamping for pixel-perfect retouching
    const dx = x2 - x1;
    const dy = y2 - y1;
    const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
    const half = Math.floor(size / 2);
    for (let i = 0; i <= steps; i++) {
      const px = Math.round(x1 + (dx * i) / steps) - half;
      const py = Math.round(y1 + (dy * i) / steps) - half;
      if (erase) {
        ctx.clearRect(px, py, size, size);
      } else {
        ctx.fillRect(px, py, size, size);
      }
    }
  } else {
    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();
}

export function sampleCanvasHex(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
): { hex: string; alpha: number } | null {
  const px = Math.floor(x);
  const py = Math.floor(y);
  if (px < 0 || py < 0 || px >= ctx.canvas.width || py >= ctx.canvas.height) return null;
  const d = ctx.getImageData(px, py, 1, 1).data;
  const hex = `#${d[0].toString(16).padStart(2, '0')}${d[1].toString(16).padStart(2, '0')}${d[2].toString(16).padStart(2, '0')}`;
  return { hex, alpha: d[3] / 255 };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ];
}
