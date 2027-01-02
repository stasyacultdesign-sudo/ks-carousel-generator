import { COLORS, contrastRatio, isLightHex } from '../constants/brandbook';
import type { RubricId } from '../types';

/** Official Figma Explainer outlined headline spec ("ЩО ТАКЕ БЮДЖЕТ?"):
 *  KyivType Sans Heavy, #0A3D8F fill + 20px OUTSIDE #F7FAFF miter stroke */
export const HEADLINE_OUTLINE_FILL = COLORS.ksCobaltDark; // '#0A3D8F'
export const HEADLINE_OUTLINE_STROKE = COLORS.cutoutWhite; // '#F7FAFF'
export const HEADLINE_OUTLINE_STROKE_OUTSIDE_PX = 20;
/** Extra vertical clearance below metadata when 20px outside white stroke is active */
export const HEADLINE_OUTLINE_META_CLEARANCE_PX = 22;
/** Extra gap below an outlined headline before Cover Number (№) */
export const HEADLINE_OUTLINE_NUMBER_EXTRA_GAP_PX = 16;
/** Exact +15px downward nudge when tall diacritic (Й / Ї) on Line 1 overlaps metadata */
export const HEADLINE_DIACRITIC_BUMP_PX = 15;

export interface CoverHeadlineRun {
  text: string;
  isStar: boolean;
  width: number;
}

export interface CoverHeadlineLine {
  text: string;
  runs: CoverHeadlineRun[];
  width: number;
}

export interface CoverHeadlineLayout {
  lines: CoverHeadlineLine[];
  headlineSize: number;
  headlineStep: number;
  totalHeight: number;
  effectiveOutline: boolean;
  diacriticBumpPx: number;
  outlineBumpPx: number;
  extraTopOffsetPx: number;
}

export function isCoverHeadlineOutlineAllowed(rubric: RubricId): boolean {
  return rubric === 'explainer' || rubric === 'freestyle';
}

/**
 * Resolve fill & outside-stroke colors when Cover Headline outline is active:
 *  - Explainer (rubric 3): strict Figma brandbook spec (#0A3D8F fill + #F7FAFF stroke)
 *  - Freestyle (rubric 5): respects chosen title color + custom/white outline stroke,
 *    with automatic contrast fallback if fill & stroke are nearly identical
 */
export function resolveCoverHeadlineOutlineColors(
  rubric: RubricId,
  titleColor: string,
  outlineColor?: string
): { fill: string; stroke: string } {
  if (rubric !== 'freestyle') {
    return {
      fill: HEADLINE_OUTLINE_FILL,
      stroke: HEADLINE_OUTLINE_STROKE,
    };
  }
  const stroke = outlineColor || HEADLINE_OUTLINE_STROKE;
  const fill =
    contrastRatio(titleColor, stroke) < 1.35
      ? isLightHex(stroke)
        ? HEADLINE_OUTLINE_FILL
        : COLORS.cutoutWhite
      : titleColor;
  return { fill, stroke };
}

/**
 * Brandbook case rule for Cover Headline:
 *  - Line 1 (lineIndex === 0): ALL CAPS except Cyrillic 'І' -> lowercase 'і' ("ПіДСУМКИ")
 *  - Line 2+ (lineIndex >= 1): pure ALL CAPS with uppercase 'І' ("ЗАСІДАННЯ")
 */
export function formatCoverHeadlineLineText(rawLine: string, lineIndex: number): string {
  const upper = rawLine.toUpperCase();
  if (lineIndex === 0) {
    return upper.replace(/\u0406/g, '\u0456'); // І -> і on line 1
  }
  return upper;
}

/** Split a line into regular KyivType Sans runs and accent Reggae One '*' star runs */
export function splitHeadlineStarRuns(text: string): Array<{ text: string; isStar: boolean }> {
  if (!text) return [];
  const parts = text.split(/(\*)/g).filter((p) => p.length > 0);
  return parts.map((p) => ({ text: p, isStar: p === '*' }));
}

function setHeadlineRunFont(
  ctx: CanvasRenderingContext2D,
  headlineSize: number,
  isStar: boolean
): void {
  if (isStar) {
    const starSize = Math.round(headlineSize * 1.06);
    ctx.font = `400 ${starSize}px "Reggae One Local", "Reggae One", cursive, sans-serif`;
    if ('letterSpacing' in ctx) {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '-0.02em';
    }
  } else {
    ctx.font = `900 ${headlineSize}px "KyivType Sans", "Proba Pro", system-ui, sans-serif`;
    if ('letterSpacing' in ctx) {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '-0.08em';
    }
  }
}

function measureMixedHeadlineText(
  ctx: CanvasRenderingContext2D,
  text: string,
  headlineSize: number
): number {
  const segments = splitHeadlineStarRuns(text);
  let total = 0;
  for (const seg of segments) {
    setHeadlineRunFont(ctx, headlineSize, seg.isStar);
    total += ctx.measureText(seg.text).width;
  }
  return total;
}

let sharedMeasureCtx: CanvasRenderingContext2D | null = null;
function getMeasureCtx(): CanvasRenderingContext2D {
  if (!sharedMeasureCtx) {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    sharedMeasureCtx = c.getContext('2d')!;
  }
  return sharedMeasureCtx;
}

/**
 * Single source of truth for Cover Headline wrapping, "ПіДСУМКИ" / "І" smart-casing,
 * accent-font '*' stars, outline clearance, and +15px Й/Ї metadata collision nudge.
 */
export function computeCoverHeadlineLayout(opts: {
  rawHeadline: string;
  headlineSize: number;
  headlineLineHeightRatio: number;
  safeWidth: number;
  safeRight: number;
  showMetadata: boolean;
  metadata: string;
  metaFontSize: number;
  rubric: RubricId;
  headlineOutline?: boolean;
  ctx?: CanvasRenderingContext2D;
}): CoverHeadlineLayout {
  const ctx = opts.ctx ?? getMeasureCtx();
  const headlineSize = Math.max(100, Math.min(125, opts.headlineSize));
  const effectiveOutline =
    Boolean(opts.headlineOutline) && isCoverHeadlineOutlineAllowed(opts.rubric);
  // Reserve horizontal breathing room on right/left when 20px outside stroke is active
  const maxWrapWidth = effectiveOutline ? opts.safeWidth - 16 : opts.safeWidth;

  ctx.save();
  const rawLines: string[] = [];
  const paragraphs = (opts.rawHeadline || '').replace(/\r\n/g, '\n').split('\n');

  const breakOverlongWord = (word: string): string[] => {
    const chunks: string[] = [];
    let chunk = '';
    for (const ch of Array.from(word)) {
      const test = chunk + ch;
      if (chunk && measureMixedHeadlineText(ctx, test.toUpperCase(), headlineSize) > maxWrapWidth) {
        chunks.push(chunk);
        chunk = ch;
      } else {
        chunk = test;
      }
    }
    if (chunk) chunks.push(chunk);
    return chunks;
  };

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      rawLines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const wordW = measureMixedHeadlineText(ctx, word.toUpperCase(), headlineSize);
      if (wordW > maxWrapWidth) {
        if (current) {
          rawLines.push(current);
          current = '';
        }
        const chunks = breakOverlongWord(word);
        for (let i = 0; i < chunks.length - 1; i++) {
          rawLines.push(chunks[i]);
        }
        current = chunks[chunks.length - 1] ?? '';
        continue;
      }
      const candidate = current ? `${current} ${word}` : word;
      const w = measureMixedHeadlineText(ctx, candidate.toUpperCase(), headlineSize);
      if (w <= maxWrapWidth || !current) {
        current = candidate;
      } else {
        rawLines.push(current);
        current = word;
      }
    }
    if (current) rawLines.push(current);
  }

  if (rawLines.length === 0) {
    rawLines.push('');
  }

  // Format each wrapped line (Line 1 -> lowercase 'і' in "ПіДСУМКИ", Line 2+ -> uppercase 'І')
  // and measure exact per-run widths (KyivType Sans Heavy + Reggae One '*')
  const lines: CoverHeadlineLine[] = rawLines.map((rawLine, idx) => {
    const formatted = formatCoverHeadlineLineText(rawLine, idx);
    const segments = splitHeadlineStarRuns(formatted);
    const runs: CoverHeadlineRun[] = segments.map((seg) => {
      setHeadlineRunFont(ctx, headlineSize, seg.isStar);
      return {
        text: seg.text,
        isStar: seg.isStar,
        width: ctx.measureText(seg.text).width,
      };
    });
    const width = runs.reduce((sum, r) => sum + r.width, 0);
    return { text: formatted, runs, width };
  });

  // Check metadata collision on Line 1 for tall top-diacritic letters (Й, Ї)
  const hasMetadata = opts.showMetadata && opts.metadata.trim().length > 0;
  let diacriticBumpPx = 0;

  if (hasMetadata && lines.length > 0 && /[ЙЇ]/u.test(lines[0].text)) {
    ctx.font = `600 ${opts.metaFontSize}px "Proba Pro", system-ui, sans-serif`;
    if ('letterSpacing' in ctx) {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0em';
    }
    const metaWidth = ctx.measureText(opts.metadata.trim()).width;
    const metaLeft = opts.safeRight - metaWidth;

    const line1 = lines[0].text;
    const line1Left = opts.safeRight - lines[0].width;
    let cursorX = line1Left;

    for (const ch of line1) {
      const isStar = ch === '*';
      setHeadlineRunFont(ctx, headlineSize, isStar);
      const cw = ctx.measureText(ch).width;
      if (ch === 'Й' || ch === 'Ї') {
        const charLeft = cursorX;
        const charRight = cursorX + cw;
        // Horizontal overlap check with metadata bounding span (+14px safety margin)
        if (charRight >= metaLeft - 14 && charLeft <= opts.safeRight + 10) {
          diacriticBumpPx = HEADLINE_DIACRITIC_BUMP_PX;
          break;
        }
      }
      cursorX += cw;
    }
  }

  ctx.restore();

  const outlineBumpPx = hasMetadata && effectiveOutline ? HEADLINE_OUTLINE_META_CLEARANCE_PX : 0;
  const extraTopOffsetPx = outlineBumpPx + diacriticBumpPx;
  const headlineStep = headlineSize * opts.headlineLineHeightRatio;
  const totalHeight = lines.length * headlineStep;

  return {
    lines,
    headlineSize,
    headlineStep,
    totalHeight,
    effectiveOutline,
    diacriticBumpPx,
    outlineBumpPx,
    extraTopOffsetPx,
  };
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return [247, 250, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * Auto-fill all enclosed interior gaps/holes inside an outlined text/sticker mask
 * (e.g. counters of 0, 8, О, А, Д, Р, В and trapped pockets between adjacent glyphs/stars)
 * using a fast 4-connected exterior BFS flood-fill while keeping outer anti-aliased edges crisp.
 * Optionally returns a compact SVG path (`offsetX`/`offsetY` translated) for Figma SVG parity.
 */
export function fillEnclosedOutlineHoles(
  canvas: HTMLCanvasElement,
  fillHex: string,
  svgOptions?: { offsetX: number; offsetY: number }
): string | null {
  const w = canvas.width;
  const h = canvas.height;
  if (w < 3 || h < 3) return null;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const total = w * h;
  const exterior = new Uint8Array(total);
  const queue = new Int32Array(total);
  let qHead = 0;
  let qTail = 0;

  const ALPHA_WALL = 40;

  const tryEnqueue = (idx: number) => {
    if (!exterior[idx] && data[idx * 4 + 3] < ALPHA_WALL) {
      exterior[idx] = 1;
      queue[qTail++] = idx;
    }
  };

  // Seed flood-fill from all 4 outer borders
  for (let x = 0; x < w; x++) {
    tryEnqueue(x);
    tryEnqueue((h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y++) {
    tryEnqueue(y * w);
    tryEnqueue(y * w + (w - 1));
  }

  while (qHead < qTail) {
    const idx = queue[qHead++];
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) tryEnqueue(idx - 1);
    if (x < w - 1) tryEnqueue(idx + 1);
    if (y > 0) tryEnqueue(idx - w);
    if (y < h - 1) tryEnqueue(idx + w);
  }

  const [fr, fg, fb] = hexToRgbTuple(fillHex);
  const holeMask = svgOptions ? new Uint8Array(total) : null;
  let filledAny = false;

  for (let i = 0; i < total; i++) {
    if (exterior[i]) continue;
    const p = i * 4;
    const a = data[p + 3];
    if (a < 255) {
      if (holeMask && a < 210) {
        holeMask[i] = 1;
      }
      data[p] = fr;
      data[p + 1] = fg;
      data[p + 2] = fb;
      data[p + 3] = 255;
      filledAny = true;
    }
  }

  if (filledAny) {
    ctx.putImageData(imgData, 0, 0);
  }

  if (!svgOptions || !holeMask || !filledAny) return null;

  // Dilate hole mask by 2px so SVG hole fills tuck cleanly beneath the white stroke with zero seam
  const dilated = new Uint8Array(total);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!holeMask[y * w + x]) continue;
      const y0 = Math.max(0, y - 2);
      const y1 = Math.min(h - 1, y + 2);
      const x0 = Math.max(0, x - 2);
      const x1 = Math.min(w - 1, x + 2);
      for (let yy = y0; yy <= y1; yy++) {
        const rowOff = yy * w;
        for (let xx = x0; xx <= x1; xx++) {
          dilated[rowOff + xx] = 1;
        }
      }
    }
  }

  // Merge horizontal runs into vertically coalesced rectangles for a compact SVG <path>
  interface RectRun {
    x0: number;
    x1: number;
    y0: number;
    y1: number;
  }
  const activeRuns = new Map<string, RectRun>();
  const finishedRuns: RectRun[] = [];

  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    const rowKeys = new Set<string>();
    let x = 0;
    while (x < w) {
      if (!dilated[rowOff + x]) {
        x++;
        continue;
      }
      const startX = x;
      while (x < w && dilated[rowOff + x]) x++;
      const key = `${startX}:${x}`;
      rowKeys.add(key);
      const existing = activeRuns.get(key);
      if (existing) {
        existing.y1 = y + 1;
      } else {
        activeRuns.set(key, { x0: startX, x1: x, y0: y, y1: y + 1 });
      }
    }
    for (const [k, rect] of activeRuns.entries()) {
      if (!rowKeys.has(k)) {
        finishedRuns.push(rect);
        activeRuns.delete(k);
      }
    }
  }
  for (const rect of activeRuns.values()) {
    finishedRuns.push(rect);
  }

  if (finishedRuns.length === 0) return null;

  const ox = svgOptions.offsetX;
  const oy = svgOptions.offsetY;
  return finishedRuns
    .map(
      (r) =>
        `M${r.x0 + ox} ${r.y0 + oy}H${r.x1 + ox}V${r.y1 + oy}H${r.x0 + ox}Z`
    )
    .join('');
}
