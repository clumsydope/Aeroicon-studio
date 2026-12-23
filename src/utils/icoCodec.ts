import { DecodedIcoFrame, IcoSize } from '../types/icon';

/**
 * Encodes a Canvas into PNG bytes (Uint8Array).
 */
export async function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Failed to encode canvas to PNG.');
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Encodes a Canvas into a 32-bit BGRA Windows DIB (BITMAPINFOHEADER + pixel data + 1-bit AND mask)
 * for classic compatibility inside .ico files (16x16 through 128x128).
 */
export function canvasToBmpDibBytes(canvas: HTMLCanvasElement): Uint8Array {
  const width = canvas.width;
  const height = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Failed to read 2D canvas context.');
  const imgData = ctx.getImageData(0, 0, width, height).data;

  const headerSize = 40;
  const xorSize = width * height * 4;
  const andRowBytes = Math.ceil(width / 32) * 4; // Padded to 4-byte boundary
  const andSize = andRowBytes * height;
  const totalSize = headerSize + xorSize + andSize;

  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // BITMAPINFOHEADER
  view.setUint32(0, 40, true); // biSize
  view.setInt32(4, width, true); // biWidth
  view.setInt32(8, height * 2, true); // biHeight (XOR + AND mask height)
  view.setUint16(12, 1, true); // biPlanes
  view.setUint16(14, 32, true); // biBitCount
  view.setUint32(16, 0, true); // biCompression (BI_RGB)
  view.setUint32(20, xorSize + andSize, true); // biSizeImage
  view.setInt32(24, 0, true);
  view.setInt32(28, 0, true);
  view.setUint32(32, 0, true);
  view.setUint32(36, 0, true);

  // Pixel data is stored bottom-up in BGRA order
  let offset = headerSize;
  for (let y = height - 1; y >= 0; y--) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      bytes[offset++] = imgData[idx + 2]; // B
      bytes[offset++] = imgData[idx + 1]; // G
      bytes[offset++] = imgData[idx + 0]; // R
      bytes[offset++] = imgData[idx + 3]; // A
    }
  }

  // 1-bit AND mask (bottom-up), 1 = transparent (alpha == 0)
  const andStart = headerSize + xorSize;
  for (let y = height - 1; y >= 0; y--) {
    const rowOut = andStart + (height - 1 - y) * andRowBytes;
    for (let x = 0; x < width; x++) {
      const alpha = imgData[(y * width + x) * 4 + 3];
      if (alpha < 12) {
        const byteIdx = rowOut + (x >> 3);
        const bit = 7 - (x & 7);
        bytes[byteIdx] |= 1 << bit;
      }
    }
  }

  return bytes;
}

export interface IcoFrameInput {
  size: IcoSize;
  canvas: HTMLCanvasElement;
  usePng: boolean;
}

/**
 * Builds a complete multi-resolution Windows .ico binary Blob from prepared frames.
 */
export async function encodeIco(
  frames: IcoFrameInput[],
): Promise<{ blob: Blob; frameSizes: { size: IcoSize; format: 'PNG' | 'BMP'; byteLength: number }[] }> {
  const sorted = [...frames].sort((a, b) => a.size - b.size);
  const encoded: { size: IcoSize; format: 'PNG' | 'BMP'; data: Uint8Array }[] = [];

  for (const f of sorted) {
    const forcePng = f.size >= 256 || f.usePng;
    const data = forcePng ? await canvasToPngBytes(f.canvas) : canvasToBmpDibBytes(f.canvas);
    encoded.push({ size: f.size, format: forcePng ? 'PNG' : 'BMP', data });
  }

  const headerLen = 6 + encoded.length * 16;
  const totalBytes = headerLen + encoded.reduce((sum, e) => sum + e.data.byteLength, 0);
  const out = new ArrayBuffer(totalBytes);
  const view = new DataView(out);
  const bytes = new Uint8Array(out);

  // ICONDIR header
  view.setUint16(0, 0, true); // Reserved
  view.setUint16(2, 1, true); // Type: 1 = ICO
  view.setUint16(4, encoded.length, true); // Number of images

  let dataOffset = headerLen;
  encoded.forEach((entry, i) => {
    const entryOffset = 6 + i * 16;
    const dimByte = entry.size >= 256 ? 0 : entry.size;
    bytes[entryOffset + 0] = dimByte; // Width (0 = 256)
    bytes[entryOffset + 1] = dimByte; // Height (0 = 256)
    bytes[entryOffset + 2] = 0; // Color count
    bytes[entryOffset + 3] = 0; // Reserved
    view.setUint16(entryOffset + 4, 1, true); // Planes
    view.setUint16(entryOffset + 6, 32, true); // Bits per pixel
    view.setUint32(entryOffset + 8, entry.data.byteLength, true); // Image bytes
    view.setUint32(entryOffset + 12, dataOffset, true); // Offset from start

    bytes.set(entry.data, dataOffset);
    dataOffset += entry.data.byteLength;
  });

  return {
    blob: new Blob([out], { type: 'image/x-icon' }),
    frameSizes: encoded.map((e) => ({
      size: e.size,
      format: e.format,
      byteLength: e.data.byteLength,
    })),
  };
}

/**
 * Estimates PNG/BMP byte size for a single canvas frame quickly.
 */
export async function estimateFrameBytes(
  canvas: HTMLCanvasElement,
  size: IcoSize,
  encodeSmallAsPng: boolean,
): Promise<{ format: 'PNG' | 'BMP'; byteLength: number }> {
  const usePng = size >= 256 || encodeSmallAsPng;
  if (usePng) {
    const data = await canvasToPngBytes(canvas);
    return { format: 'PNG', byteLength: data.byteLength };
  }
  const andRowBytes = Math.ceil(size / 32) * 4;
  return {
    format: 'BMP',
    byteLength: 40 + size * size * 4 + andRowBytes * size,
  };
}

/**
 * Decodes an existing .ico binary file into viewable PNG data URLs per embedded frame.
 */
export async function decodeIco(buffer: ArrayBuffer): Promise<DecodedIcoFrame[]> {
  if (buffer.byteLength < 6) throw new Error('File is too small to be a valid .ico file.');
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  const reserved = view.getUint16(0, true);
  const type = view.getUint16(2, true);
  const count = view.getUint16(4, true);

  if (reserved !== 0 || type !== 1 || count === 0 || count > 64) {
    throw new Error('Invalid ICO header structure.');
  }

  const frames: DecodedIcoFrame[] = [];

  for (let i = 0; i < count; i++) {
    const entryOffset = 6 + i * 16;
    if (entryOffset + 16 > buffer.byteLength) break;

    const wRaw = bytes[entryOffset + 0];
    const hRaw = bytes[entryOffset + 1];
    const width = wRaw === 0 ? 256 : wRaw;
    const height = hRaw === 0 ? 256 : hRaw;
    const bpp = view.getUint16(entryOffset + 6, true) || 32;
    const size = view.getUint32(entryOffset + 8, true);
    const offset = view.getUint32(entryOffset + 12, true);
    if (offset + size > buffer.byteLength || size < 16) continue;

    const slice = bytes.subarray(offset, offset + size);
    const isPng =
      slice[0] === 0x89 && slice[1] === 0x50 && slice[2] === 0x4e && slice[3] === 0x47;

    if (isPng) {
      const copy = new Uint8Array(slice.byteLength);
      copy.set(slice);
      const blob = new Blob([copy], { type: 'image/png' });
      const dataUrl = await blobToDataUrl(blob);
      frames.push({ width, height, bpp, format: 'PNG', byteLength: size, dataUrl });
    } else {
      const dataUrl = decodeBmpDibToDataUrl(slice, width, height);
      if (dataUrl) {
        frames.push({ width, height, bpp, format: 'BMP', byteLength: size, dataUrl });
      }
    }
  }

  return frames.sort((a, b) => b.width - a.width);
}

function decodeBmpDibToDataUrl(dib: Uint8Array, fallbackW: number, fallbackH: number): string | null {
  try {
    const view = new DataView(dib.buffer, dib.byteOffset, dib.byteLength);
    const headerSize = view.getUint32(0, true);
    const w = Math.abs(view.getInt32(4, true)) || fallbackW;
    const hDouble = Math.abs(view.getInt32(8, true));
    const h = hDouble >= 2 ? Math.floor(hDouble / 2) : fallbackH;
    const bpp = view.getUint16(14, true);

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const img = ctx.createImageData(w, h);
    const pixelStart = headerSize;

    if (bpp === 32) {
      const xorEnd = pixelStart + w * h * 4;
      const andRowBytes = Math.ceil(w / 32) * 4;
      let hasAnyNonZeroAlpha = false;
      for (let i = 0; i < w * h; i++) {
        if (dib[pixelStart + i * 4 + 3] !== 0) {
          hasAnyNonZeroAlpha = true;
          break;
        }
      }
      for (let y = 0; y < h; y++) {
        const srcRow = pixelStart + (h - 1 - y) * w * 4;
        const andRow = xorEnd + (h - 1 - y) * andRowBytes;
        for (let x = 0; x < w; x++) {
          const s = srcRow + x * 4;
          const d = (y * w + x) * 4;
          img.data[d + 0] = dib[s + 2];
          img.data[d + 1] = dib[s + 1];
          img.data[d + 2] = dib[s + 0];
          if (hasAnyNonZeroAlpha) {
            img.data[d + 3] = dib[s + 3];
          } else {
            const andByte = dib[andRow + (x >> 3)] ?? 0;
            const masked = (andByte >> (7 - (x & 7))) & 1;
            img.data[d + 3] = masked ? 0 : 255;
          }
        }
      }
    } else if (bpp === 24) {
      const rowBytes = Math.ceil((w * 3) / 4) * 4;
      const xorEnd = pixelStart + rowBytes * h;
      const andRowBytes = Math.ceil(w / 32) * 4;
      for (let y = 0; y < h; y++) {
        const srcRow = pixelStart + (h - 1 - y) * rowBytes;
        const andRow = xorEnd + (h - 1 - y) * andRowBytes;
        for (let x = 0; x < w; x++) {
          const s = srcRow + x * 3;
          const d = (y * w + x) * 4;
          img.data[d + 0] = dib[s + 2];
          img.data[d + 1] = dib[s + 1];
          img.data[d + 2] = dib[s + 0];
          const andByte = dib[andRow + (x >> 3)] ?? 0;
          img.data[d + 3] = (andByte >> (7 - (x & 7))) & 1 ? 0 : 255;
        }
      }
    } else {
      return null;
    }

    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  return kb < 100 ? `${kb.toFixed(1)} KB` : `${Math.round(kb)} KB`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
