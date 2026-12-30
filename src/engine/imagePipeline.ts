/**
 * Canvas Image Processing Pipeline matched to KS NaUKMA Figma Brandbook:
 * 1. White-background removal for built-in B&W pack (preserves existing alpha if transparent)
 * 2. Browser AI background removal (@imgly/background-removal) for user uploads
 * 3. Blue-Shadows / Custom-Highlights Duotone + 3 authentic Figma textures:
 *    - Shadows/blacks ALWAYS stay rich KS blue (#03122E -> #062159 -> #0D52BF)
 *    - Only white/highlight tones shift to the user's chosen highlight color (or tint color)
 *    - Overlaid with paper-cutout.jpg (0.45 LUMINOSITY), paper-multiply.jpg (0.18 MULTIPLY),
 *      and photo-overlay.jpg (0.42 OVERLAY)
 * 4. Adaptive Silhouette-Following Jagged Paper Cutout (#F7FAFF):
 *    - 2D Euclidean Distance Transform outward dilation (~26px)
 *    - Exterior flood-fill -> Marching Squares -> Adaptive Douglas-Peucker (targets 11–18
 *      crisp angular paper-scissor facets that hug concave silhouette notches like jar neck /
 *      megaphone handle / paper stack instead of collapsing into a 4-corner rectangle!)
 */

import { isDarkPhotoColorHex } from '../constants/brandbook';
import { resolvePublicUrl } from '../utils/publicUrl';

export interface Point {
  x: number;
  y: number;
}

export interface FigmaTextures {
  paperMultiply: HTMLImageElement | null;
  paperCutout: HTMLImageElement | null;
  photoOverlay: HTMLImageElement | null;
}

export interface DuotoneOptions {
  mode: 'blue-duotone' | 'tint';
  tintHex: string;
  onLightBg: boolean;
  /** Replacement color ONLY for white/light highlights; darks ALWAYS remain KS deep blue! */
  whiteReplaceHex?: string;
}

export interface CutoutOptions {
  /** Desired outward dilation in image-local pixels */
  dilationPx: number;
  /** Base epsilon hint in image-local pixels */
  baseEpsilonPx: number;
  /** Variant seed changed by "Нова форма висічки" */
  seed: number;
}

let texturesPromise: Promise<FigmaTextures> | null = null;

export function loadFigmaTextures(): Promise<FigmaTextures> {
  if (texturesPromise) return texturesPromise;
  const safeLoad = (url: string) => loadImage(url).catch(() => null);
  texturesPromise = Promise.all([
    safeLoad('./textures/paper-multiply.jpg'),
    safeLoad('./textures/paper-cutout.jpg'),
    safeLoad('./textures/photo-overlay.jpg'),
  ]).then(([paperMultiply, paperCutout, photoOverlay]) => ({
    paperMultiply,
    paperCutout,
    photoOverlay,
  }));
  return texturesPromise;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [247, 250, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ];
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  const resolved = resolvePublicUrl(src);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Не вдалося завантажити зображення: ${resolved}`));
    img.src = resolved;
  });
}

export function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
): void {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (iw - sw) * 0.5;
  const sy = (ih - sh) * 0.5;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

export function prepareBuiltinCutoutCanvas(
  img: HTMLImageElement,
  maxDim = 1024
): HTMLCanvasElement {
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  let borderSamples = 0;
  let transparentBorder = 0;
  for (let x = 0; x < w; x += 2) {
    borderSamples += 2;
    if (data[x * 4 + 3] < 200) transparentBorder++;
    if (data[((h - 1) * w + x) * 4 + 3] < 200) transparentBorder++;
  }
  for (let y = 0; y < h; y += 2) {
    borderSamples += 2;
    if (data[y * w * 4 + 3] < 200) transparentBorder++;
    if (data[(y * w + (w - 1)) * 4 + 3] < 200) transparentBorder++;
  }

  if (transparentBorder / Math.max(1, borderSamples) > 0.25) {
    return canvas;
  }

  const total = w * h;
  const lum = new Uint8Array(total);
  const chroma = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    lum[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    chroma[i] = Math.max(r, g, b) - Math.min(r, g, b);
  }

  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const whiteThreshold = 232;
  const chromaThreshold = 30;

  const trySeed = (idx: number) => {
    if (!isBg[idx] && lum[idx] >= whiteThreshold && chroma[idx] <= chromaThreshold) {
      isBg[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    trySeed(x);
    trySeed((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    trySeed(y * w);
    trySeed(y * w + (w - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx / w) | 0;
    if (x > 0) trySeed(idx - 1);
    if (x + 1 < w) trySeed(idx + 1);
    if (y > 0) trySeed(idx - w);
    if (y + 1 < h) trySeed(idx + w);
  }

  const lowLum = 212;
  const highLum = 246;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (isBg[idx]) {
        data[idx * 4 + 3] = 0;
        continue;
      }
      let nearBg = false;
      for (let dy = -2; dy <= 2 && !nearBg; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          if (isBg[ny * w + nx]) {
            nearBg = true;
            break;
          }
        }
      }
      if (nearBg && lum[idx] > lowLum && chroma[idx] <= chromaThreshold + 10) {
        const t = Math.max(0, Math.min(1, (highLum - lum[idx]) / (highLum - lowLum)));
        data[idx * 4 + 3] = Math.round(data[idx * 4 + 3] * t);
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return cropCanvasToAlpha(canvas, 8);
}

export function cropCanvasToAlpha(
  source: HTMLCanvasElement,
  pad = 8
): HTMLCanvasElement {
  const w = source.width;
  const h = source.height;
  const ctx = source.getContext('2d', { willReadFrequently: true })!;
  const data = ctx.getImageData(0, 0, w, h).data;

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return source;

  const cw = maxX - minX + 1 + pad * 2;
  const ch = maxY - minY + 1 + pad * 2;
  const out = document.createElement('canvas');
  out.width = cw;
  out.height = ch;
  const octx = out.getContext('2d')!;
  octx.drawImage(
    source,
    minX,
    minY,
    maxX - minX + 1,
    maxY - minY + 1,
    pad,
    pad,
    maxX - minX + 1,
    maxY - minY + 1
  );
  return out;
}

export async function removeUserPhotoBackground(
  file: File,
  onProgress?: (label: string, ratio: number) => void
): Promise<string> {
  onProgress?.('Завантаження AI-моделі видалення фону...', 0.1);
  const { removeBackground } = await import('@imgly/background-removal');

  const blob = await removeBackground(file, {
    progress: (key: string, current: number, total: number) => {
      const ratio = total > 0 ? Math.min(0.95, current / total) : 0.5;
      const label = key.includes('fetch')
        ? 'Завантаження AI-моделі (лише перший раз)...'
        : 'Видалення фону з фото...';
      onProgress?.(label, ratio);
    },
  });

  onProgress?.('Оптимізація вирізаного фото...', 0.96);
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImage(url);
    const maxDim = 960;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, w, h);
    const cropped = cropCanvasToAlpha(canvas, 8);
    onProgress?.('Готово!', 1);
    return cropped.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Blue-Shadows / Custom-Highlights Photo Pipeline + 3 Figma Textures:
 * - Dark/black pixels (0.0 .. 0.45) ALWAYS stay deep KS blue (#03122E -> #062159 -> #0D52BF)
 * - White/highlight pixels (0.55 .. 1.0) map cleanly into the user's chosen color
 *   (`whiteReplaceHex` in blue-duotone mode, or `tintHex` -> `whiteReplaceHex` in tint mode)
 * - Overlaid with exact Figma paper & grain textures clipped strictly to the photo alpha.
 */
export function applyDuotoneAndGrain(
  sourceCanvas: HTMLCanvasElement,
  options: DuotoneOptions,
  textures: FigmaTextures
): HTMLCanvasElement {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;

  const srcCtx = sourceCanvas.getContext('2d', { willReadFrequently: true })!;
  const srcImg = srcCtx.getImageData(0, 0, w, h);
  const s = srcImg.data;

  // 1. Auto-contrast percentile stretch (1.5% - 98.5%)
  const hist = new Uint32Array(256);
  let fgCount = 0;
  for (let i = 0; i < s.length; i += 4) {
    if (s[i + 3] > 96) {
      const gray = (0.299 * s[i] + 0.587 * s[i + 1] + 0.114 * s[i + 2]) | 0;
      hist[gray]++;
      fgCount++;
    }
  }

  let pLow = 8;
  let pHigh = 248;
  if (fgCount > 200) {
    let acc = 0;
    for (let i = 0; i < 256; i++) {
      acc += hist[i];
      if (acc >= fgCount * 0.015) {
        pLow = i;
        break;
      }
    }
    acc = 0;
    for (let i = 0; i < 256; i++) {
      acc += hist[i];
      if (acc >= fgCount * 0.985) {
        pHigh = i;
        break;
      }
    }
    if (pHigh - pLow < 60) {
      pLow = 0;
      pHigh = 255;
    }
  }
  const span = Math.max(1, pHigh - pLow);

  // 2. Build 256-entry RGB duotone LUT where DARKS ALWAYS REMAIN KS BLUE!
  const lutR = new Uint8Array(256);
  const lutG = new Uint8Array(256);
  const lutB = new Uint8Array(256);

  const ksDeepShadow: [number, number, number] = [3, 18, 46];   // #03122E
  const ksNavyShadow: [number, number, number] = [6, 33, 89];   // #062159
  const ksCobaltMid: [number, number, number] = [13, 82, 191];  // #0D52BF

  const whiteHex = options.whiteReplaceHex || '#F7FAFF';
  const hasCustomWhite =
    whiteHex.toUpperCase() !== '#F7FAFF' && whiteHex.toUpperCase() !== '#FFFFFF';
  const isDarkCustom = hasCustomWhite && isDarkPhotoColorHex(whiteHex);
  const highlightRgb: [number, number, number] = hasCustomWhite
    ? hexToRgb(whiteHex)
    : [228, 238, 255]; // #E4EEFF crisp Figma paper-blue white

  if (isDarkCustom) {
    // Smart dark-color inversion: user picked a dark custom color ->
    // dark/shadow areas become the chosen dark color, while light/bright areas become vivid KS Blue!
    const darkAnchor = mixRgb(highlightRgb, [0, 0, 0], 0.25);
    const ksMidBlue: [number, number, number] = [28, 96, 214];    // #1C60D6 rich KS cobalt
    const ksBrightBlue: [number, number, number] = [110, 168, 255]; // #6EA8FF vivid legible KS blue

    for (let i = 0; i < 256; i++) {
      const t = i / 255;
      let rgb: [number, number, number];
      if (t < 0.34) {
        rgb = mixRgb(darkAnchor, highlightRgb, t / 0.34);
      } else if (t < 0.66) {
        rgb = mixRgb(highlightRgb, ksMidBlue, (t - 0.34) / 0.32);
      } else {
        rgb = mixRgb(ksMidBlue, ksBrightBlue, (t - 0.66) / 0.34);
      }
      lutR[i] = clamp255(rgb[0]);
      lutG[i] = clamp255(rgb[1]);
      lutB[i] = clamp255(rgb[2]);
    }
  } else if (options.mode === 'blue-duotone') {
    // Blacks/shadows stay pure KS deep blue (#03122E -> #062159 -> #0D52BF);
    // ONLY bright/white areas map smoothly to `highlightRgb`!
    const upperMid = hasCustomWhite
      ? mixRgb(ksCobaltMid, highlightRgb, 0.32)
      : ksCobaltMid;

    for (let i = 0; i < 256; i++) {
      const t = i / 255;
      let rgb: [number, number, number];
      if (t < 0.32) {
        rgb = mixRgb(ksDeepShadow, ksNavyShadow, t / 0.32);
      } else if (t < 0.62) {
        rgb = mixRgb(ksNavyShadow, upperMid, (t - 0.32) / 0.30);
      } else {
        rgb = mixRgb(upperMid, highlightRgb, (t - 0.62) / 0.38);
      }
      lutR[i] = clamp255(rgb[0]);
      lutG[i] = clamp255(rgb[1]);
      lutB[i] = clamp255(rgb[2]);
    }
  } else {
    // Faculty tint mode: blacks STILL anchor in KS deep blue (#03122E -> #062159),
    // midtones take faculty tint color, and bright whites take `whiteReplaceHex` (or pale tint on light bg)
    const tintRgb = hexToRgb(options.tintHex);
    const brightTarget: [number, number, number] = hasCustomWhite
      ? highlightRgb
      : options.onLightBg
      ? mixRgb(tintRgb, [242, 245, 255], 0.84)
      : mixRgb(tintRgb, [242, 245, 255], 0.62);

    for (let i = 0; i < 256; i++) {
      const t = i / 255;
      let rgb: [number, number, number];
      if (t < 0.28) {
        rgb = mixRgb(ksDeepShadow, ksNavyShadow, t / 0.28);
      } else if (t < 0.64) {
        rgb = mixRgb(ksNavyShadow, tintRgb, (t - 0.28) / 0.36);
      } else {
        rgb = mixRgb(tintRgb, brightTarget, (t - 0.64) / 0.36);
      }
      lutR[i] = clamp255(rgb[0]);
      lutG[i] = clamp255(rgb[1]);
      lutB[i] = clamp255(rgb[2]);
    }
  }

  // 3. Render LUT-mapped base with Figma S-curve contrast
  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = w;
  baseCanvas.height = h;
  const bctx = baseCanvas.getContext('2d')!;
  const baseImg = bctx.createImageData(w, h);
  const d = baseImg.data;

  for (let i = 0; i < s.length; i += 4) {
    if (s[i + 3] === 0) continue;
    const rawGray = 0.299 * s[i] + 0.587 * s[i + 1] + 0.114 * s[i + 2];
    let norm = (rawGray - pLow) / span;
    if (norm < 0) norm = 0;
    else if (norm > 1) norm = 1;

    const curved =
      norm < 0.5
        ? 0.5 * Math.pow(2 * norm, 1.28)
        : 1 - 0.5 * Math.pow(2 * (1 - norm), 1.28);
    const idx = clamp255(Math.round(curved * 255));

    d[i] = lutR[idx];
    d[i + 1] = lutG[idx];
    d[i + 2] = lutB[idx];
    d[i + 3] = 255;
  }
  bctx.putImageData(baseImg, 0, 0);

  // 4. Overlay the 3 genuine Figma textures (preserving blue shadows & custom highlights!)
  if (textures.paperCutout) {
    bctx.save();
    bctx.globalCompositeOperation = 'luminosity';
    bctx.globalAlpha = 0.42;
    drawImageCover(bctx, textures.paperCutout, 0, 0, w, h);
    bctx.restore();
  }

  if (textures.paperMultiply) {
    bctx.save();
    bctx.globalCompositeOperation = 'multiply';
    bctx.globalAlpha = 0.18;
    drawImageCover(bctx, textures.paperMultiply, 0, 0, w, h);
    bctx.restore();
  }

  if (textures.photoOverlay) {
    bctx.save();
    bctx.globalCompositeOperation = 'overlay';
    bctx.globalAlpha = 0.42;
    drawImageCover(bctx, textures.photoOverlay, 0, 0, w, h);
    bctx.restore();
  }

  // 5. Clip cleanly to the original alpha mask
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d')!;
  octx.drawImage(baseCanvas, 0, 0);
  octx.globalCompositeOperation = 'destination-in';
  octx.drawImage(sourceCanvas, 0, 0);
  octx.globalCompositeOperation = 'source-over';

  return out;
}

/** 1D squared Euclidean Distance Transform (Felzenszwalb & Huttenlocher) */
function edt1d(
  f: Float32Array,
  n: number,
  out: Float32Array,
  v: Int32Array,
  z: Float32Array
): void {
  let k = 0;
  v[0] = 0;
  z[0] = -1e20;
  z[1] = 1e20;

  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = 1e20;
  }

  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const diff = q - v[k];
    out[q] = diff * diff + f[v[k]];
  }
}

function dilateBinaryMask(
  mask: Uint8Array,
  w: number,
  h: number,
  radius: number
): Uint8Array {
  const INF = 1e12;
  const maxDim = Math.max(w, h);
  const f = new Float32Array(maxDim);
  const d = new Float32Array(maxDim);
  const v = new Int32Array(maxDim);
  const z = new Float32Array(maxDim + 1);
  const grid = new Float32Array(w * h);

  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      f[y] = mask[y * w + x] ? 0 : INF;
    }
    edt1d(f, h, d, v, z);
    for (let y = 0; y < h; y++) {
      grid[y * w + x] = d[y];
    }
  }

  const out = new Uint8Array(w * h);
  const r2 = radius * radius;
  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      f[x] = grid[rowOff + x];
    }
    edt1d(f, w, d, v, z);
    for (let x = 0; x < w; x++) {
      out[rowOff + x] = d[x] <= r2 ? 1 : 0;
    }
  }

  return out;
}

function fillMaskHoles(mask: Uint8Array, w: number, h: number): Uint8Array {
  const total = w * h;
  const outside = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const tryPush = (idx: number) => {
    if (!mask[idx] && !outside[idx]) {
      outside[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    tryPush(x);
    tryPush((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    tryPush(y * w);
    tryPush(y * w + (w - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx / w) | 0;
    if (x > 0) tryPush(idx - 1);
    if (x + 1 < w) tryPush(idx + 1);
    if (y > 0) tryPush(idx - w);
    if (y + 1 < h) tryPush(idx + w);
  }

  const filled = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    filled[i] = outside[i] ? 0 : 1;
  }
  return filled;
}

function marchingSquares(mask: Uint8Array, w: number, h: number): Point[][] {
  const adjacency = new Map<number, number[]>();
  const stride = w * 2 + 4;
  const keyOf = (hx: number, hy: number) => hy * stride + hx;
  const addSeg = (ax: number, ay: number, bx: number, by: number) => {
    const ka = keyOf(ax, ay);
    const kb = keyOf(bx, by);
    let la = adjacency.get(ka);
    if (!la) {
      la = [];
      adjacency.set(ka, la);
    }
    la.push(kb);
    let lb = adjacency.get(kb);
    if (!lb) {
      lb = [];
      adjacency.set(kb, lb);
    }
    lb.push(ka);
  };

  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      const tl = mask[y * w + x];
      const tr = mask[y * w + x + 1];
      const br = mask[(y + 1) * w + x + 1];
      const bl = mask[(y + 1) * w + x];
      const code = (tl << 3) | (tr << 2) | (br << 1) | bl;
      if (code === 0 || code === 15) continue;

      const topX = 2 * x + 1, topY = 2 * y;
      const rightX = 2 * x + 2, rightY = 2 * y + 1;
      const bottomX = 2 * x + 1, bottomY = 2 * y + 2;
      const leftX = 2 * x, leftY = 2 * y + 1;

      switch (code) {
        case 1:
        case 14:
          addSeg(leftX, leftY, bottomX, bottomY);
          break;
        case 2:
        case 13:
          addSeg(bottomX, bottomY, rightX, rightY);
          break;
        case 3:
        case 12:
          addSeg(leftX, leftY, rightX, rightY);
          break;
        case 4:
        case 11:
          addSeg(topX, topY, rightX, rightY);
          break;
        case 5:
          addSeg(leftX, leftY, topX, topY);
          addSeg(bottomX, bottomY, rightX, rightY);
          break;
        case 6:
        case 9:
          addSeg(topX, topY, bottomX, bottomY);
          break;
        case 7:
        case 8:
          addSeg(leftX, leftY, topX, topY);
          break;
        case 10:
          addSeg(topX, topY, rightX, rightY);
          addSeg(leftX, leftY, bottomX, bottomY);
          break;
      }
    }
  }

  const visitedEdges = new Set<string>();
  const edgeKey = (a: number, b: number) => (a < b ? `${a}_${b}` : `${b}_${a}`);
  const loops: Point[][] = [];

  for (const [startKey, neighbors] of adjacency.entries()) {
    for (const nextKey of neighbors) {
      const ek = edgeKey(startKey, nextKey);
      if (visitedEdges.has(ek)) continue;

      const loopKeys: number[] = [startKey];
      visitedEdges.add(ek);
      let prev = startKey;
      let curr = nextKey;

      while (curr !== startKey) {
        loopKeys.push(curr);
        const currNeighbors = adjacency.get(curr);
        if (!currNeighbors) break;
        let chosen = -1;
        for (const cand of currNeighbors) {
          if (cand === prev && currNeighbors.length > 1) continue;
          const cek = edgeKey(curr, cand);
          if (!visitedEdges.has(cek)) {
            chosen = cand;
            visitedEdges.add(cek);
            break;
          }
        }
        if (chosen === -1) break;
        prev = curr;
        curr = chosen;
      }

      if (loopKeys.length >= 6) {
        loops.push(
          loopKeys.map((k) => ({
            x: (k % stride) * 0.5,
            y: Math.floor(k / stride) * 0.5,
          }))
        );
      }
    }
  }

  return loops;
}

function perpDistance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return Math.hypot(p.x - a.x, p.y - a.y);
  return Math.abs(dy * p.x - dx * p.y + b.x * a.y - b.y * a.x) / Math.sqrt(lenSq);
}

function douglasPeuckerLine(pts: Point[], epsilon: number): Point[] {
  if (pts.length <= 2) return pts;
  let maxDist = -1;
  let maxIdx = 0;
  const first = pts[0];
  const last = pts[pts.length - 1];

  for (let i = 1; i < pts.length - 1; i++) {
    const d = perpDistance(pts[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }

  if (maxDist > epsilon) {
    const left = douglasPeuckerLine(pts.slice(0, maxIdx + 1), epsilon);
    const right = douglasPeuckerLine(pts.slice(maxIdx), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

function runClosedDP(rotated: Point[], farIdx: number, epsilon: number): Point[] {
  const chain1 = rotated.slice(0, farIdx + 1);
  const chain2 = [...rotated.slice(farIdx), rotated[0]];
  const s1 = douglasPeuckerLine(chain1, epsilon);
  const s2 = douglasPeuckerLine(chain2, epsilon);
  return [...s1.slice(0, -1), ...s2.slice(0, -1)];
}

/**
 * Adaptive silhouette-following paper-scissor cutout:
 * Automatically tunes Douglas-Peucker epsilon so EVERY object (whether a jar, gavel,
 * paper stack, or megaphone) lands cleanly in the 12–19 angular scissor-cut sweet spot
 * (never collapsing to a boring 4-corner box and never turning into a bumpy blob!).
 */
function simplifySilhouetteScissorPolygon(
  loop: Point[],
  dilationGrid: number,
  seed: number
): Point[] {
  if (loop.length <= 10) return loop;

  const rng = mulberry32(seed * 7919 + 41);
  const shift = Math.floor(rng() * loop.length);
  const rotated = [...loop.slice(shift), ...loop.slice(0, shift)];

  let farIdx = Math.floor(rotated.length / 2);
  let maxDistSq = -1;
  for (let i = 1; i < rotated.length; i++) {
    const dx = rotated[i].x - rotated[0].x;
    const dy = rotated[i].y - rotated[0].y;
    const d2 = dx * dx + dy * dy;
    if (d2 > maxDistSq) {
      maxDistSq = d2;
      farIdx = i;
    }
  }

  // Desired target vertex count varies slightly per seed (12..18) for fresh scissor cuts
  const targetCount = 12 + Math.floor(rng() * 7);

  // Binary search epsilon to hit the target angular facet count
  let lo = 0.6;
  let hi = Math.max(12, dilationGrid * 3.5);
  let bestPoly = runClosedDP(rotated, farIdx, 4);
  let bestDiff = Math.abs(bestPoly.length - targetCount);

  for (let iter = 0; iter < 12; iter++) {
    const mid = (lo + hi) * 0.5;
    const cand = runClosedDP(rotated, farIdx, mid);
    const diff = Math.abs(cand.length - targetCount);
    if (cand.length >= 10 && diff < bestDiff) {
      bestDiff = diff;
      bestPoly = cand;
    }
    if (cand.length > targetCount) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  // Add subtle, authentic uneven hand-cut paper offset along outward normals
  // (never inward, so the subject never pokes past the white paper!)
  let cx = 0;
  let cy = 0;
  for (const p of bestPoly) {
    cx += p.x;
    cy += p.y;
  }
  cx /= Math.max(1, bestPoly.length);
  cy /= Math.max(1, bestPoly.length);

  const outPoly: Point[] = [];
  for (let i = 0; i < bestPoly.length; i++) {
    const p = bestPoly[i];
    const next = bestPoly[(i + 1) % bestPoly.length];
    const dx = p.x - cx;
    const dy = p.y - cy;
    const len = Math.hypot(dx, dy) || 1;

    // Sharp alternating outward scissor notches (like hand-cutting with scissors)
    const notch = (i % 2 === 0 ? 0.25 + rng() * 0.65 : 0.05 + rng() * 0.28) * dilationGrid;
    outPoly.push({
      x: p.x + (dx / len) * notch,
      y: p.y + (dy / len) * notch,
    });

    // If a side edge is very long (e.g., long straight side of a jar or paper stack),
    // add one subtle angular mid-cut bend so it looks hand-cut rather than ruler-straight!
    const edgeLen = Math.hypot(next.x - p.x, next.y - p.y);
    if (edgeLen > dilationGrid * 5.2 && outPoly.length < 22) {
      const t = 0.36 + rng() * 0.28;
      const mx = p.x + (next.x - p.x) * t;
      const my = p.y + (next.y - p.y) * t;
      const mdx = mx - cx;
      const mdy = my - cy;
      const mlen = Math.hypot(mdx, mdy) || 1;
      const midOut = (0.28 + rng() * 0.55) * dilationGrid;
      outPoly.push({
        x: mx + (mdx / mlen) * midOut,
        y: my + (mdy / mlen) * midOut,
      });
    }
  }

  return outPoly;
}

function polygonArea(pts: Point[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a.x * b.y - b.x * a.y;
  }
  return Math.abs(area) * 0.5;
}

export function extractJaggedCutoutPolygons(
  alphaCanvas: HTMLCanvasElement,
  options: CutoutOptions
): Point[][] {
  const srcW = alphaCanvas.width;
  const srcH = alphaCanvas.height;

  const targetMax = 300;
  const gridScale = Math.min(1, targetMax / Math.max(srcW, srcH));
  const scaledW = Math.max(16, Math.round(srcW * gridScale));
  const scaledH = Math.max(16, Math.round(srcH * gridScale));

  const dilationGrid = Math.max(4, Math.round(options.dilationPx * gridScale));
  const pad = dilationGrid + 16;
  const gridW = scaledW + pad * 2;
  const gridH = scaledH + pad * 2;

  const tmp = document.createElement('canvas');
  tmp.width = gridW;
  tmp.height = gridH;
  const tctx = tmp.getContext('2d', { willReadFrequently: true })!;
  tctx.drawImage(alphaCanvas, pad, pad, scaledW, scaledH);

  const imgData = tctx.getImageData(0, 0, gridW, gridH).data;
  const mask = new Uint8Array(gridW * gridH);
  let hasPixels = false;
  for (let i = 0; i < mask.length; i++) {
    if (imgData[i * 4 + 3] >= 48) {
      mask[i] = 1;
      hasPixels = true;
    }
  }
  if (!hasPixels) return [];

  const dilated = dilateBinaryMask(mask, gridW, gridH, dilationGrid);
  const solid = fillMaskHoles(dilated, gridW, gridH);
  const rawLoops = marchingSquares(solid, gridW, gridH);
  if (rawLoops.length === 0) return [];

  const sorted = rawLoops
    .map((pts) => ({ pts, area: polygonArea(pts) }))
    .sort((a, b) => b.area - a.area);
  const mainArea = sorted[0].area;
  const kept = sorted.filter((item) => item.area >= mainArea * 0.05);

  return kept.map((item, idx) => {
    const simplified = simplifySilhouetteScissorPolygon(
      item.pts,
      dilationGrid,
      options.seed + idx * 17
    );
    return simplified.map((p) => ({
      x: (p.x - pad) / gridScale,
      y: (p.y - pad) / gridScale,
    }));
  });
}

let group72LayersPromise: Promise<Array<HTMLImageElement | null>> | null = null;

function loadGroup72LayerImages(): Promise<Array<HTMLImageElement | null>> {
  if (group72LayersPromise) return group72LayersPromise;
  const files = [
    './assets/group72/box.png',
    './assets/group72/hand1.png',
    './assets/group72/hand2.png',
    './assets/group72/hand3.png',
    './assets/group72/hand4.png',
  ];
  group72LayersPromise = Promise.all(
    files.map((url) => loadImage(url).catch(() => null))
  );
  return group72LayersPromise;
}

/**
 * Special multi-color voting collage renderer (exact Group 72.svg Figma fidelity):
 * - 5 aligned transparent grayscale layers (box + 4 hands with soft gradient wrist fades)
 * - Layer 0 (box): 'color' blend for default #03122E (clean white ballot box with navy shadows),
 *   or 'multiply' blend when user chooses a custom color so the box visibly changes hue!
 * - Layers 1–4 (hands): 'multiply' blend with each hand's independent color
 * - Exact 3 Figma paper textures per layer (0.5 luminosity, 0.2 multiply, 0.5 overlay), masked cleanly
 */
export async function renderGroup72CompositeCanvas(
  colors: [string, string, string, string, string],
  textures: FigmaTextures
): Promise<HTMLCanvasElement> {
  const layerImgs = await loadGroup72LayerImages();
  const firstValid = layerImgs.find((img): img is HTMLImageElement => Boolean(img));
  const w = firstValid ? firstValid.naturalWidth || 1208 : 1208;
  const h = firstValid ? firstValid.naturalHeight || 788 : 788;

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d')!;

  const scratch = document.createElement('canvas');
  scratch.width = w;
  scratch.height = h;
  const sctx = scratch.getContext('2d')!;

  for (let i = 0; i < 5; i++) {
    const img = layerImgs[i];
    if (!img) continue;
    const hex = colors[i] || '#03122E';

    sctx.globalCompositeOperation = 'source-over';
    sctx.globalAlpha = 1;
    sctx.clearRect(0, 0, w, h);
    sctx.drawImage(img, 0, 0, w, h);

    // Apply layer color blend matching Group 72.svg
    sctx.save();
    sctx.globalCompositeOperation =
      i === 0 && hex.toLowerCase() === '#03122e' ? 'color' : 'multiply';
    sctx.fillStyle = hex;
    sctx.fillRect(0, 0, w, h);
    sctx.restore();

    // Exact Group 72.svg paper textures (0.5 luminosity, 0.2 multiply, 0.5 overlay)
    if (textures.paperCutout) {
      sctx.save();
      sctx.globalCompositeOperation = 'luminosity';
      sctx.globalAlpha = 0.5;
      drawImageCover(sctx, textures.paperCutout, 0, 0, w, h);
      sctx.restore();
    }
    if (textures.paperMultiply) {
      sctx.save();
      sctx.globalCompositeOperation = 'multiply';
      sctx.globalAlpha = 0.2;
      drawImageCover(sctx, textures.paperMultiply, 0, 0, w, h);
      sctx.restore();
    }
    if (textures.photoOverlay) {
      sctx.save();
      sctx.globalCompositeOperation = 'overlay';
      sctx.globalAlpha = 0.5;
      drawImageCover(sctx, textures.photoOverlay, 0, 0, w, h);
      sctx.restore();
    }

    // Clip strictly to the layer's alpha mask (including gradient wrist fades!)
    sctx.globalCompositeOperation = 'destination-in';
    sctx.globalAlpha = 1;
    sctx.drawImage(img, 0, 0, w, h);
    sctx.globalCompositeOperation = 'source-over';

    octx.drawImage(scratch, 0, 0);
  }

  return out;
}
