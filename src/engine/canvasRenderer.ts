import {
  COLORS,
  GROUP72_ASSET_ID,
  GROUP72_DEFAULT_COLORS,
  KS_LOGO_CUTOUT_POLYGON,
  KS_LOGO_CUTOUT_VIEWBOX,
  findKsLogoVariant,
  getFormatSpec,
  isKsLogoAsset,
  resolveInnerSlideVisuals,
} from '../constants/brandbook';
import type {
  CanvasFormatId,
  CoverPhoto,
  CoverSlide,
  InnerSlide,
  ResolvedTheme,
  Slide,
  StickerItem,
} from '../types';
import {
  applyDuotoneAndGrain,
  drawImageCover,
  extractJaggedCutoutPolygons,
  loadFigmaTextures,
  loadImage,
  prepareBuiltinCutoutCanvas,
  renderGroup72CompositeCanvas,
  type FigmaTextures,
  type Point,
} from './imagePipeline';
import { parseRichHtmlToParagraphs, type TextRun } from '../utils/richText';
import {
  HEADLINE_OUTLINE_NUMBER_EXTRA_GAP_PX,
  HEADLINE_OUTLINE_STROKE_OUTSIDE_PX,
  computeCoverHeadlineLayout,
  fillEnclosedOutlineHoles,
  resolveCoverHeadlineOutlineColors,
} from '../utils/coverHeadline';

export const PHOTO_BASE_BOX = 840;
export const STICKER_BASE_FONT_SIZE = 180;
/** Exact fixed Figma outside stroke weight for Reggae One stickers (20px outside regardless of scale!) */
export const STICKER_FIXED_STROKE_OUTSIDE_PX = 20;

export const COVER_LAYOUT = {
  // Exact Figma Brandbook values (75:12695, 87:19648, 87:19649, 87:19655)
  metaFontSize: 41,
  metaLineHeight: 45,
  metaGapToHeadline: 4,
  headlineMinSize: 100,
  headlineMaxSize: 125,
  headlineDefaultSize: 123,
  headlineLineHeight: 109 / 123, // 0.886 -> 109px at 123px
  headlineLetterSpacingEm: -0.08, // -8%
  numberFontSize: 146, // Fixed Figma Reggae One 146px (87:19648 ov 587)
  numberLineHeight: 132, // Fixed Figma 132px
  numberLetterSpacingEm: -0.08, // -8%
  numberGap: 6,
  arrowFontSize: 220, // Fixed Figma Reggae One 220px "->" (87:19655)
  arrowLetterSpacingEm: -0.14, // -14%
} as const;

export const INNER_LAYOUT = {
  // Exact Figma Brandbook values (75:12696, 87:19469, 87:19608, 87:19612, 87:19610)
  headingFontSize: 130, // Fixed Proba Pro Bold 130px all-small-caps
  headingLineHeightPx: 80, // Fixed 80px line height
  bodyFontSize: 50, // Fixed Proba Pro Regular/Bold 50px
  bodyLineHeightPx: 50, // Fixed 50px line height (wrapped lines & Shift+Enter)
  paragraphGapPx: 20, // Extra gap on Enter paragraph break (50px + 20px = 70px, same as list items)
  listNumberFontSize: 43, // Fixed Reggae One 43px (75:12696 "43/70 pt", 87:19612 ov 159)
  listBulletFontSize: 50, // Fixed Reggae One 50px (87:19608 ov 128)
  listTitleGap: 44,
  listItemGap: 20, // 50px line height + 20px gap = 70px between list items (matches paragraphGapPx)
  listNumberIndent: 62,
  listBulletIndent: 42,
  blockHeadingGap: 40,
  blockDividerGapTop: 42,
  blockDividerGapBottom: 42,
  dividerHeight: 5,
  paginationNumberSize: 70, // Fixed Reggae One 70px "•1•"
  paginationArrowSize: 90, // Fixed Reggae One 90px "→" rotated 90°
} as const;

const rawCutoutCanvasCache = new Map<string, HTMLCanvasElement>();
const duotoneCanvasCache = new Map<string, HTMLCanvasElement>();
const photoPolygonCache = new Map<string, Point[][]>();

export function clearRenderCaches(): void {
  rawCutoutCanvasCache.clear();
  duotoneCanvasCache.clear();
  photoPolygonCache.clear();
}

async function getRawPhotoCanvas(photo: CoverPhoto): Promise<HTMLCanvasElement> {
  const key = `${photo.source}:${photo.src}`;
  const cached = rawCutoutCanvasCache.get(key);
  if (cached) return cached;

  const img = await loadImage(photo.src);
  let canvas: HTMLCanvasElement;
  if (photo.source === 'builtin') {
    canvas = prepareBuiltinCutoutCanvas(img, 1024);
  } else {
    canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext('2d')!.drawImage(img, 0, 0);
  }
  rawCutoutCanvasCache.set(key, canvas);
  return canvas;
}

export async function getProcessedPhoto(
  photo: CoverPhoto,
  theme: ResolvedTheme
): Promise<{
  duotone: HTMLCanvasElement;
  polygons: Point[][];
  fitScale: number;
  textures: FigmaTextures;
}> {
  const isKsLogo = isKsLogoAsset(photo);
  if (isKsLogo) {
    const textures = await loadFigmaTextures();
    const variant = findKsLogoVariant(photo);
    const isCutoutLogo = Boolean(variant?.hasBuiltinCutout);
    const logoKey = `kslogo|${photo.src}|t:${textures.paperCutout ? 1 : 0}`;
    let logoCanvas = duotoneCanvasCache.get(logoKey);

    if (!logoCanvas) {
      if (isCutoutLogo) {
        // Exact Frame 49 fidelity: #F7FAFF paper cutout polygon + 0.4 luminosity paper texture + crisp color logo
        const vb = KS_LOGO_CUTOUT_VIEWBOX;
        const maxDim = 1024;
        const renderScale = maxDim / Math.max(vb.w, vb.h);
        const cw = Math.round(vb.w * renderScale);
        const ch = Math.round(vb.h * renderScale);
        logoCanvas = document.createElement('canvas');
        logoCanvas.width = cw;
        logoCanvas.height = ch;
        const lctx = logoCanvas.getContext('2d')!;

        const scaledPoly: Point[] = KS_LOGO_CUTOUT_POLYGON.map((pt) => ({
          x: (pt.x - vb.x) * renderScale,
          y: (pt.y - vb.y) * renderScale,
        }));
        drawTexturedPolygonList(lctx, [scaledPoly], textures.paperCutout, cw, ch);

        const lightLogoImg = await loadImage('./assets/logos/ks-logo-light.svg');
        // ks-logo-light.svg uses viewBox="148 159 386 322" inside the Frame 49 coordinate space
        lctx.drawImage(
          lightLogoImg,
          (148 - vb.x) * renderScale,
          (159 - vb.y) * renderScale,
          386 * renderScale,
          322 * renderScale
        );
      } else {
        const img = await loadImage(photo.src);
        const natW = img.naturalWidth || 386;
        const natH = img.naturalHeight || 322;
        const maxDim = 1024;
        const renderScale = maxDim / Math.max(natW, natH);
        const cw = Math.max(1, Math.round(natW * renderScale));
        const ch = Math.max(1, Math.round(natH * renderScale));
        logoCanvas = document.createElement('canvas');
        logoCanvas.width = cw;
        logoCanvas.height = ch;
        logoCanvas.getContext('2d')!.drawImage(img, 0, 0, cw, ch);
      }
      duotoneCanvasCache.set(logoKey, logoCanvas);
    }

    const fitScale = PHOTO_BASE_BOX / Math.max(logoCanvas.width, logoCanvas.height);
    const effectiveScale = Math.max(0.15, fitScale * photo.scale);
    // Built-in Frame 49 cutout logo already contains its Figma paper cutout; other 4 default to borderless unless toggled
    const effectiveHasCutout = isCutoutLogo ? false : Boolean(photo.withCutout);
    let polygons: Point[][] = [];
    if (effectiveHasCutout) {
      const dilationLocal = Math.max(12, Math.min(95, 26 / effectiveScale));
      const epsilonLocal = Math.max(10, Math.min(80, 22 / effectiveScale));
      const polyKey = `kslogo|${photo.src}|s:${Math.round(effectiveScale * 20)}|seed:${photo.cutoutSeed}`;
      const cachedPolys = photoPolygonCache.get(polyKey);
      if (cachedPolys) {
        polygons = cachedPolys;
      } else {
        polygons = extractJaggedCutoutPolygons(logoCanvas, {
          dilationPx: dilationLocal,
          baseEpsilonPx: epsilonLocal,
          seed: photo.cutoutSeed,
        });
        photoPolygonCache.set(polyKey, polygons);
      }
    }

    return { duotone: logoCanvas, polygons, fitScale, textures };
  }

  const isGroup72 =
    photo.id === GROUP72_ASSET_ID || Array.isArray(photo.group72Colors);

  if (isGroup72) {
    const textures = await loadFigmaTextures();
    const g72Colors = photo.group72Colors ?? GROUP72_DEFAULT_COLORS;
    const g72Key = `group72|${g72Colors.join(',')}|t:${textures.paperCutout ? 1 : 0}${textures.paperMultiply ? 1 : 0}${textures.photoOverlay ? 1 : 0}`;
    let duotone = duotoneCanvasCache.get(g72Key);
    if (!duotone) {
      duotone = await renderGroup72CompositeCanvas(g72Colors, textures);
      duotoneCanvasCache.set(g72Key, duotone);
    }

    const fitScale = (PHOTO_BASE_BOX * 1.18) / Math.max(duotone.width, duotone.height);
    const effectiveScale = Math.max(0.15, fitScale * photo.scale);
    // Group 72 defaults to seamless borderless arms unless user explicitly toggles cutout ON
    const effectiveHasCutout = photo.withCutout ?? false;
    let polygons: Point[][] = [];
    if (effectiveHasCutout) {
      const dilationLocal = Math.max(12, Math.min(95, 26 / effectiveScale));
      const epsilonLocal = Math.max(10, Math.min(80, 22 / effectiveScale));
      const polyKey = `group72|s:${Math.round(effectiveScale * 20)}|seed:${photo.cutoutSeed}`;
      const cachedPolys = photoPolygonCache.get(polyKey);
      if (cachedPolys) {
        polygons = cachedPolys;
      } else {
        polygons = extractJaggedCutoutPolygons(duotone, {
          dilationPx: dilationLocal,
          baseEpsilonPx: epsilonLocal,
          seed: photo.cutoutSeed,
        });
        photoPolygonCache.set(polyKey, polygons);
      }
    }

    return { duotone, polygons, fitScale, textures };
  }

  const [raw, textures] = await Promise.all([
    getRawPhotoCanvas(photo),
    loadFigmaTextures(),
  ]);
  const fitScale = PHOTO_BASE_BOX / Math.max(raw.width, raw.height);
  const effectiveScale = Math.max(0.15, fitScale * photo.scale);

  const whiteHex = photo.whiteReplaceColor || COLORS.cutoutWhite;
  const duoKey = `${photo.source}:${photo.src}|${theme.photoDuotoneMode}|${theme.photoTintHex}|${theme.photoOnLightBg}|w:${whiteHex}|t:${textures.paperCutout ? 1 : 0}${textures.paperMultiply ? 1 : 0}${textures.photoOverlay ? 1 : 0}`;
  let duotone = duotoneCanvasCache.get(duoKey);
  if (!duotone) {
    duotone = applyDuotoneAndGrain(
      raw,
      {
        mode: theme.photoDuotoneMode,
        tintHex: theme.photoTintHex,
        onLightBg: theme.photoOnLightBg,
        whiteReplaceHex: whiteHex,
      },
      textures
    );
    duotoneCanvasCache.set(duoKey, duotone);
  }

  const effectiveHasCutout = photo.withCutout ?? theme.photoHasCutout;
  let polygons: Point[][] = [];
  if (effectiveHasCutout) {
    // Crisp ~26px canvas-equivalent outward paper margin + adaptive silhouette scissor cuts
    const dilationLocal = Math.max(12, Math.min(95, 26 / effectiveScale));
    const epsilonLocal = Math.max(10, Math.min(80, 22 / effectiveScale));
    const polyKey = `${photo.source}:${photo.src}|s:${Math.round(effectiveScale * 20)}|seed:${photo.cutoutSeed}`;
    const cachedPolys = photoPolygonCache.get(polyKey);
    if (cachedPolys) {
      polygons = cachedPolys;
    } else {
      polygons = extractJaggedCutoutPolygons(raw, {
        dilationPx: dilationLocal,
        baseEpsilonPx: epsilonLocal,
        seed: photo.cutoutSeed,
      });
      photoPolygonCache.set(polyKey, polygons);
    }
  }

  return { duotone, polygons, fitScale, textures };
}

/** Draw jagged paper cutout polygon (ALWAYS #F7FAFF + Figma paper-cutout.jpg 0.4 LUMINOSITY) */
function drawTexturedPolygonList(
  ctx: CanvasRenderingContext2D,
  polygons: Point[][],
  paperCutoutImg: HTMLImageElement | null,
  boundsW: number,
  boundsH: number
): void {
  if (polygons.length === 0) return;
  ctx.save();
  ctx.beginPath();
  for (const poly of polygons) {
    if (poly.length < 3) continue;
    ctx.moveTo(poly[0].x, poly[0].y);
    for (let i = 1; i < poly.length; i++) {
      ctx.lineTo(poly[i].x, poly[i].y);
    }
    ctx.closePath();
  }
  ctx.fillStyle = COLORS.cutoutWhite;
  ctx.fill();

  if (paperCutoutImg) {
    ctx.clip();
    ctx.globalCompositeOperation = 'luminosity';
    ctx.globalAlpha = 0.4;
    drawImageCover(
      ctx,
      paperCutoutImg,
      -boundsW * 0.25,
      -boundsH * 0.25,
      boundsW * 1.5,
      boundsH * 1.5
    );
  }
  ctx.restore();
}

function drawTexturedBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  bgColor: string,
  textureOpacity: number,
  textures: FigmaTextures
): void {
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, width, height);

  if (textures.paperMultiply && textureOpacity > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = textureOpacity;
    drawImageCover(ctx, textures.paperMultiply, 0, 0, width, height);
    ctx.restore();
  }
}

/** Exact Figma vector path for the KS cover down-arrow (WhatsApp, Group 90.svg, 1080×1350 reference) */
export const KS_COVER_DOWN_ARROW_PATH_D =
  'M916.567 1039.18L948.087 1039.18L933.367 1105.42L932.247 1105.42L916.567 1039.18ZM881.047 1105.46L882.167 1104.18L932.567 1152.02L983.127 1104.18L984.247 1105.46L932.727 1187.7L881.047 1105.46Z';

/** Draw the exact Figma KS cover arrow: right "->" (Instagram, 87:19655) OR down "↓" (WhatsApp, Group 90.svg) */
export function drawKsCoverArrow(
  ctx: CanvasRenderingContext2D,
  color: string,
  arrowX: number,
  arrowY: number,
  direction: 'right' | 'down' = 'right'
): void {
  ctx.save();
  ctx.fillStyle = color;
  if (direction === 'down') {
    const dx = arrowX - 774;
    const dy = arrowY - 974;
    if (dx !== 0 || dy !== 0) {
      ctx.translate(dx, dy);
    }
    ctx.fill(new Path2D(KS_COVER_DOWN_ARROW_PATH_D));
    ctx.restore();
    return;
  }
  ctx.font = `400 ${COVER_LAYOUT.arrowFontSize}px "Reggae One Local", "Reggae One", cursive, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
      `${COVER_LAYOUT.arrowLetterSpacingEm}em`;
  }
  // Exact Figma 87:19655: pos=(774, 974), baseline offset = +255px
  ctx.fillText('->', arrowX, arrowY + 255);
  ctx.restore();
}

/**
 * Draw bottom pagination on inner slides matching exact Figma nodes:
 * - Final slide (`down-arrow`, node 87:19610): Reggae One "→" 90px rotated 90° clockwise!
 * - Numbered slide (`number`, node 87:19614): Reggae One "•1•" 70px!
 */
export function drawInnerPagination(
  ctx: CanvasRenderingContext2D,
  pagination: InnerSlide['pagination'],
  pageNumber: number,
  color: string,
  canvasWidth: number,
  paginationY: number
): void {
  if (pagination === 'none') return;
  ctx.save();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const cx = canvasWidth / 2;
  const cy = paginationY;

  if (pagination === 'down-arrow') {
    // Exact Figma 87:19610: Reggae One "→" 90px rotated 90deg clockwise
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 2);
    ctx.font = `400 ${INNER_LAYOUT.paginationArrowSize}px "Reggae One Local", "Reggae One", cursive, sans-serif`;
    ctx.fillText('→', 0, 0);
  } else {
    // Exact Figma 87:19614 / 87:19471: Reggae One "•1•" 70px
    ctx.font = `400 ${INNER_LAYOUT.paginationNumberSize}px "Reggae One Local", "Reggae One", cursive, sans-serif`;
    ctx.fillText(`•${pageNumber}•`, cx, cy);
  }

  ctx.restore();
}

/**
 * Draw all Reggae One stickers with a FIXED canvas-space outside stroke (20px)
 */
export function drawStickersOnCanvas(
  ctx: CanvasRenderingContext2D,
  stickers: StickerItem[],
  textures: FigmaTextures
): void {
  for (const sticker of stickers) {
    const fontSize = Math.max(44, Math.round(STICKER_BASE_FONT_SIZE * sticker.scale));
    const fontSpec = `400 ${fontSize}px "Reggae One Local", "Reggae One", cursive, sans-serif`;
    const strokeOutsidePx = STICKER_FIXED_STROKE_OUTSIDE_PX;
    const strokeColor = sticker.strokeColor || COLORS.cutoutWhite;

    ctx.save();
    ctx.translate(sticker.x, sticker.y);
    ctx.rotate((sticker.rotation * Math.PI) / 180);

    if (sticker.withCutout) {
      ctx.font = fontSpec;
      const metrics = ctx.measureText(sticker.text);
      const pad = strokeOutsidePx * 2 + 28;
      const bw = Math.max(64, Math.ceil(metrics.width) + pad * 2);
      const bh = Math.max(64, Math.ceil(fontSize * 1.45) + pad * 2);

      const strokeBuf = document.createElement('canvas');
      strokeBuf.width = bw;
      strokeBuf.height = bh;
      const sctx = strokeBuf.getContext('2d')!;

      sctx.font = fontSpec;
      sctx.textAlign = 'center';
      sctx.textBaseline = 'middle';
      sctx.lineJoin = 'miter';
      sctx.miterLimit = 4;
      sctx.lineWidth = strokeOutsidePx * 2;
      sctx.strokeStyle = strokeColor;
      sctx.strokeText(sticker.text, bw / 2, bh / 2);
      // Auto-fill enclosed interior gaps inside digits/letters (0, 8, #, %, &, №, etc.)
      fillEnclosedOutlineHoles(strokeBuf, strokeColor);

      if (textures.paperCutout) {
        const texBuf = document.createElement('canvas');
        texBuf.width = bw;
        texBuf.height = bh;
        const tctx = texBuf.getContext('2d')!;
        tctx.drawImage(strokeBuf, 0, 0);
        tctx.globalCompositeOperation = 'luminosity';
        tctx.globalAlpha = 0.4;
        drawImageCover(tctx, textures.paperCutout, 0, 0, bw, bh);
        tctx.globalCompositeOperation = 'destination-in';
        tctx.globalAlpha = 1;
        tctx.drawImage(strokeBuf, 0, 0);
        ctx.drawImage(texBuf, -bw / 2, -bh / 2);
      } else {
        ctx.drawImage(strokeBuf, -bw / 2, -bh / 2);
      }
    }

    ctx.font = fontSpec;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = sticker.color;
    ctx.fillText(sticker.text, 0, 0);

    ctx.restore();
  }
}

export function wrapPlainText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const result: string[] = [];
  const rawLines = (text || '').split('\n');

  const breakLongWord = (word: string): string[] => {
    const chunks: string[] = [];
    let chunk = '';
    for (const ch of Array.from(word)) {
      const test = chunk + ch;
      if (chunk && ctx.measureText(test).width > maxWidth) {
        chunks.push(chunk);
        chunk = ch;
      } else {
        chunk = test;
      }
    }
    if (chunk) chunks.push(chunk);
    return chunks;
  };

  for (const rawLine of rawLines) {
    if (rawLine.trim() === '') {
      result.push('');
      continue;
    }
    const words = rawLine.split(/\s+/);
    let current = '';
    for (const word of words) {
      if (ctx.measureText(word).width > maxWidth) {
        if (current) {
          result.push(current);
          current = '';
        }
        const chunks = breakLongWord(word);
        for (let i = 0; i < chunks.length - 1; i++) {
          result.push(chunks[i]);
        }
        current = chunks[chunks.length - 1] ?? '';
        continue;
      }
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth || !current) {
        current = candidate;
      } else {
        result.push(current);
        current = word;
      }
    }
    if (current) result.push(current);
  }
  return result;
}

interface RichWordToken {
  text: string;
  bold: boolean;
  isSpace: boolean;
  width: number;
}

function wrapRichRuns(
  ctx: CanvasRenderingContext2D,
  runs: TextRun[],
  fontSize: number,
  maxWidth: number
): RichWordToken[][] {
  if (runs.length === 0) return [[]];

  const tokens: RichWordToken[] = [];
  for (const run of runs) {
    const parts = run.text.split(/(\s+)/);
    ctx.font = `${run.bold ? 700 : 400} ${fontSize}px "Proba Pro", system-ui, sans-serif`;
    for (const part of parts) {
      if (!part) continue;
      const isSpace = /^\s+$/.test(part);
      const partW = ctx.measureText(part).width;
      if (!isSpace && partW > maxWidth) {
        let chunk = '';
        for (const ch of Array.from(part)) {
          const test = chunk + ch;
          if (chunk && ctx.measureText(test).width > maxWidth) {
            tokens.push({
              text: chunk,
              bold: run.bold,
              isSpace: false,
              width: ctx.measureText(chunk).width,
            });
            chunk = ch;
          } else {
            chunk = test;
          }
        }
        if (chunk) {
          tokens.push({
            text: chunk,
            bold: run.bold,
            isSpace: false,
            width: ctx.measureText(chunk).width,
          });
        }
      } else {
        tokens.push({
          text: part,
          bold: run.bold,
          isSpace,
          width: partW,
        });
      }
    }
  }

  const lines: RichWordToken[][] = [];
  let currentLine: RichWordToken[] = [];
  let lineWidth = 0;

  for (const tok of tokens) {
    if (currentLine.length === 0 && tok.isSpace) continue;
    if (lineWidth + tok.width > maxWidth && currentLine.length > 0 && !tok.isSpace) {
      while (currentLine.length > 0 && currentLine[currentLine.length - 1].isSpace) {
        currentLine.pop();
      }
      lines.push(currentLine);
      currentLine = [tok];
      lineWidth = tok.width;
    } else {
      currentLine.push(tok);
      lineWidth += tok.width;
    }
  }

  if (currentLine.length > 0) {
    while (currentLine.length > 0 && currentLine[currentLine.length - 1].isSpace) {
      currentLine.pop();
    }
    lines.push(currentLine);
  }

  return lines.length > 0 ? lines : [[]];
}

function drawRichHtmlBlock(
  ctx: CanvasRenderingContext2D,
  html: string,
  x: number,
  startY: number,
  maxWidth: number,
  fontSize: number,
  lineHeightPx: number,
  color: string,
  dryRun = false
): number {
  const paragraphs = parseRichHtmlToParagraphs(html);
  const lineStep = lineHeightPx;
  let y = startY;

  ctx.save();
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '-0.05em';
  }

  paragraphs.forEach((para, pIdx) => {
    if (pIdx > 0) {
      y += INNER_LAYOUT.paragraphGapPx;
    }
    for (const softLine of para.lines) {
      if (softLine.length === 0) {
        y += lineStep;
        continue;
      }
      const wrapped = wrapRichRuns(ctx, softLine, fontSize, maxWidth);
      for (const line of wrapped) {
        if (!dryRun && line.length > 0) {
          let cursorX = x;
          for (const tok of line) {
            ctx.font = `${tok.bold ? 700 : 400} ${fontSize}px "Proba Pro", system-ui, sans-serif`;
            ctx.fillText(tok.text, cursorX, y);
            cursorX += tok.width;
          }
        }
        y += lineStep;
      }
    }
  });

  ctx.restore();
  return y;
}

/** Set exact Figma Inner Heading font style: Proba Pro Bold + all-small-caps + -5% tracking */
function applyInnerHeadingFont(
  ctx: CanvasRenderingContext2D,
  fontSize: number
): void {
  ctx.font = `700 ${fontSize}px "Proba Pro", system-ui, sans-serif`;
  if ('fontVariantCaps' in ctx) {
    (ctx as CanvasRenderingContext2D & { fontVariantCaps: string }).fontVariantCaps =
      'all-small-caps';
  }
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '-0.05em';
  }
}

export function measureInnerSlideBottomY(
  slide: InnerSlide,
  format: CanvasFormatId
): number {
  const canvas = document.createElement('canvas');
  canvas.width = 10;
  canvas.height = 10;
  const ctx = canvas.getContext('2d')!;
  return drawInnerSlideText(ctx, slide, format, '#062159', '#03122E', true);
}

function drawInnerSlideText(
  ctx: CanvasRenderingContext2D,
  slide: InnerSlide,
  format: CanvasFormatId,
  accentColor: string,
  textColor: string,
  dryRun: boolean
): number {
  const spec = getFormatSpec(format);
  let y: number = spec.safeTop;

  const headingSize = INNER_LAYOUT.headingFontSize;
  const headingStep = INNER_LAYOUT.headingLineHeightPx;
  const bodySize = INNER_LAYOUT.bodyFontSize;
  const bodyStep = INNER_LAYOUT.bodyLineHeightPx;

  if (slide.layout === 'list') {
    ctx.save();
    applyInnerHeadingFont(ctx, headingSize);
    ctx.fillStyle = accentColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const titleLines = wrapPlainText(ctx, slide.listTitle.toLowerCase(), spec.safeWidth);
    for (const line of titleLines) {
      if (!dryRun) ctx.fillText(line, spec.safeLeft, y);
      y += headingStep;
    }
    ctx.restore();

    y += INNER_LAYOUT.listTitleGap;

    const indent =
      slide.listStyle === 'numbered'
        ? INNER_LAYOUT.listNumberIndent
        : INNER_LAYOUT.listBulletIndent;

    for (let i = 0; i < slide.listItemsHtml.length; i++) {
      const itemHtml = slide.listItemsHtml[i];
      if (!dryRun) {
        ctx.save();
        ctx.fillStyle = textColor;
        ctx.textBaseline = 'top';
        if (slide.listStyle === 'numbered') {
          ctx.font = `400 ${INNER_LAYOUT.listNumberFontSize}px "Reggae One Local", "Reggae One", "Proba Pro", sans-serif`;
          ctx.textAlign = 'left';
          ctx.fillText(`${i + 1}.`, spec.safeLeft, y + 2);
        } else {
          ctx.font = `400 ${INNER_LAYOUT.listBulletFontSize}px "Reggae One Local", "Reggae One", "Proba Pro", sans-serif`;
          ctx.textAlign = 'left';
          ctx.fillText('-', spec.safeLeft + 4, y);
        }
        ctx.restore();
      }

      y = drawRichHtmlBlock(
        ctx,
        itemHtml,
        spec.safeLeft + indent,
        y,
        spec.safeWidth - indent,
        bodySize,
        bodyStep,
        textColor,
        dryRun
      );

      if (i < slide.listItemsHtml.length - 1) {
        y += INNER_LAYOUT.listItemGap;
      }
    }

    return y;
  }

  // Layout 2: "Блоки з розділювачем" (1, 2, or 3 blocks) — fixed Figma sizes (130 pt / 50 pt)
  const visibleBlocks = slide.blocks.slice(0, slide.blockCount);
  for (let i = 0; i < visibleBlocks.length; i++) {
    const block = visibleBlocks[i];

    if (block.heading.trim()) {
      ctx.save();
      applyInnerHeadingFont(ctx, headingSize);
      ctx.fillStyle = accentColor;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const headingLines = wrapPlainText(ctx, block.heading.toLowerCase(), spec.safeWidth);
      for (const line of headingLines) {
        if (!dryRun) ctx.fillText(line, spec.safeLeft, y);
        y += headingStep;
      }
      ctx.restore();

      y += INNER_LAYOUT.blockHeadingGap;
    }

    y = drawRichHtmlBlock(
      ctx,
      block.bodyHtml,
      spec.safeLeft,
      y,
      spec.safeWidth,
      bodySize,
      bodyStep,
      textColor,
      dryRun
    );

    if (i < visibleBlocks.length - 1) {
      y += INNER_LAYOUT.blockDividerGapTop;
      if (!dryRun) {
        ctx.save();
        ctx.fillStyle = textColor;
        ctx.globalAlpha = 0.9;
        ctx.fillRect(spec.safeLeft, y, spec.safeWidth, INNER_LAYOUT.dividerHeight);
        ctx.restore();
      }
      y += INNER_LAYOUT.dividerHeight + INNER_LAYOUT.blockDividerGapBottom;
    }
  }

  return y;
}

async function renderPhotosOnCanvas(
  ctx: CanvasRenderingContext2D,
  photos: CoverPhoto[],
  theme: ResolvedTheme,
  textures: FigmaTextures
): Promise<void> {
  for (const photo of photos) {
    try {
      const { duotone, polygons, fitScale } = await getProcessedPhoto(photo, theme);
      const totalScale = fitScale * photo.scale;

      ctx.save();
      ctx.translate(photo.x, photo.y);
      ctx.rotate((photo.rotation * Math.PI) / 180);
      ctx.scale(
        photo.flipX ? -totalScale : totalScale,
        photo.flipY ? -totalScale : totalScale
      );
      ctx.translate(-duotone.width / 2, -duotone.height / 2);

      const isSpecialAsset =
        isKsLogoAsset(photo) ||
        photo.id === GROUP72_ASSET_ID ||
        Array.isArray(photo.group72Colors);
      const effectiveHasCutout =
        photo.withCutout ?? (isSpecialAsset ? false : theme.photoHasCutout);
      if (effectiveHasCutout && polygons.length > 0) {
        drawTexturedPolygonList(
          ctx,
          polygons,
          textures.paperCutout,
          duotone.width,
          duotone.height
        );
      }

      ctx.drawImage(duotone, 0, 0);
      ctx.restore();
    } catch (err) {
      console.warn('Помилка рендеру фото:', err);
    }
  }
}

export async function renderSlideToCanvas(
  canvas: HTMLCanvasElement,
  slide: Slide,
  slideIndex: number,
  theme: ResolvedTheme,
  format: CanvasFormatId,
  options: { includeText: boolean; includeCoverHeadline?: boolean }
): Promise<void> {
  const spec = getFormatSpec(format);
  if (canvas.width !== spec.width) canvas.width = spec.width;
  if (canvas.height !== spec.height) canvas.height = spec.height;

  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, spec.width, spec.height);

  const textures = await loadFigmaTextures();

  if (slide.type === 'cover') {
    await renderCoverSlide(
      ctx,
      slide,
      theme,
      format,
      textures,
      options.includeText,
      options.includeCoverHeadline ?? options.includeText
    );
  } else {
    await renderInnerSlide(ctx, slide, slideIndex, theme, format, textures, options.includeText);
  }
}

async function renderCoverSlide(
  ctx: CanvasRenderingContext2D,
  slide: CoverSlide,
  theme: ResolvedTheme,
  format: CanvasFormatId,
  textures: FigmaTextures,
  includeText: boolean,
  includeCoverHeadline: boolean
): Promise<void> {
  const spec = getFormatSpec(format);

  drawTexturedBackground(
    ctx,
    spec.width,
    spec.height,
    theme.coverBg,
    theme.coverBgTextureOpacity,
    textures
  );

  if (slide.photos.length > 0) {
    await renderPhotosOnCanvas(ctx, slide.photos, theme, textures);
  }

  drawStickersOnCanvas(ctx, slide.stickers, textures);

  if (slide.showArrow) {
    drawKsCoverArrow(
      ctx,
      theme.coverArrowColor,
      spec.arrowX,
      spec.arrowY,
      slide.arrowDirection ?? 'right'
    );
  }

  if (includeText || includeCoverHeadline) {
    const metaTop = format === '9:16' ? 210 : format === '1:1' ? 78 : 108;
    const headlineLayout = computeCoverHeadlineLayout({
      rawHeadline: slide.headline,
      headlineSize: slide.headlineSize,
      headlineLineHeightRatio: COVER_LAYOUT.headlineLineHeight,
      safeWidth: spec.safeWidth,
      safeRight: spec.safeRight,
      showMetadata: slide.showMetadata,
      metadata: slide.metadata,
      metaFontSize: COVER_LAYOUT.metaFontSize,
      rubric: theme.rubric,
      headlineOutline: slide.headlineOutline,
      ctx,
    });

    ctx.save();
    ctx.textBaseline = 'top';

    if (includeText && slide.showMetadata && slide.metadata.trim()) {
      ctx.textAlign = 'right';
      ctx.font = `600 ${COVER_LAYOUT.metaFontSize}px "Proba Pro", system-ui, sans-serif`;
      if ('letterSpacing' in ctx) {
        (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0em';
      }
      ctx.fillStyle = theme.coverMetaColor;
      ctx.fillText(slide.metadata.trim(), spec.safeRight, metaTop);
    }

    const headlineStartY =
      (slide.showMetadata
        ? metaTop + COVER_LAYOUT.metaLineHeight + COVER_LAYOUT.metaGapToHeadline
        : metaTop) + headlineLayout.extraTopOffsetPx;

    if (includeCoverHeadline) {
      const rightAnchor = headlineLayout.effectiveOutline
        ? spec.safeRight - 8
        : spec.safeRight;
      const outlineColors = resolveCoverHeadlineOutlineColors(
        theme.rubric,
        theme.coverTitleColor,
        slide.headlineOutlineColor
      );

      const drawHeadlineRuns = (
        targetCtx: CanvasRenderingContext2D,
        mode: 'stroke' | 'fill',
        offsetX: number,
        offsetY: number
      ) => {
        targetCtx.textAlign = 'left';
        targetCtx.textBaseline = 'top';
        let lineY = headlineStartY + offsetY;

        for (const line of headlineLayout.lines) {
          let cursorX = rightAnchor - line.width + offsetX;
          for (const run of line.runs) {
            if (run.isStar) {
              const starSize = Math.round(headlineLayout.headlineSize * 1.06);
              targetCtx.font = `400 ${starSize}px "Reggae One Local", "Reggae One", cursive, sans-serif`;
              if ('letterSpacing' in targetCtx) {
                (
                  targetCtx as CanvasRenderingContext2D & { letterSpacing: string }
                ).letterSpacing = '-0.02em';
              }
            } else {
              targetCtx.font = `900 ${headlineLayout.headlineSize}px "KyivType Sans", "Proba Pro", system-ui, sans-serif`;
              if ('letterSpacing' in targetCtx) {
                (
                  targetCtx as CanvasRenderingContext2D & { letterSpacing: string }
                ).letterSpacing = `${COVER_LAYOUT.headlineLetterSpacingEm}em`;
              }
            }

            const drawY = run.isStar
              ? lineY + headlineLayout.headlineSize * 0.04
              : lineY;

            if (mode === 'stroke') {
              targetCtx.strokeStyle = outlineColors.stroke;
              targetCtx.lineWidth = HEADLINE_OUTLINE_STROKE_OUTSIDE_PX * 2;
              targetCtx.lineJoin = 'miter';
              targetCtx.miterLimit = 3;
              targetCtx.strokeText(run.text, cursorX, drawY);
            } else {
              targetCtx.fillStyle = headlineLayout.effectiveOutline
                ? outlineColors.fill
                : theme.coverTitleColor;
              targetCtx.fillText(run.text, cursorX, drawY);
            }
            cursorX += run.width;
          }
          lineY += headlineLayout.headlineStep;
        }
      };

      // Two-pass rendering with enclosed-hole auto-fill (fills gaps inside 0, 8, О, А, Д and between glyphs)
      if (headlineLayout.effectiveOutline) {
        const pad = 64;
        const bufW = spec.width + pad * 2;
        const bufH = Math.max(
          160,
          Math.ceil(headlineLayout.totalHeight) + pad * 2 + 60
        );
        const strokeBuf = document.createElement('canvas');
        strokeBuf.width = bufW;
        strokeBuf.height = bufH;
        const sctx = strokeBuf.getContext('2d')!;
        drawHeadlineRuns(sctx, 'stroke', pad, pad - headlineStartY);
        fillEnclosedOutlineHoles(strokeBuf, outlineColors.stroke);
        ctx.drawImage(strokeBuf, -pad, headlineStartY - pad);
      }
      drawHeadlineRuns(ctx, 'fill', 0, 0);
    }

    let y = headlineStartY + headlineLayout.totalHeight;

    if (includeText && slide.showNumber && slide.numberText.trim()) {
      y +=
        COVER_LAYOUT.numberGap +
        (headlineLayout.effectiveOutline ? HEADLINE_OUTLINE_NUMBER_EXTRA_GAP_PX : 0);
      ctx.textAlign = 'right';
      ctx.font = `400 ${COVER_LAYOUT.numberFontSize}px "Reggae One Local", "Reggae One", cursive, sans-serif`;
      if ('letterSpacing' in ctx) {
        (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
          `${COVER_LAYOUT.numberLetterSpacingEm}em`;
      }
      ctx.fillStyle = theme.coverTitleColor;
      ctx.fillText(slide.numberText.trim(), spec.safeRight, y);
    }

    ctx.restore();
  }
}

async function renderInnerSlide(
  ctx: CanvasRenderingContext2D,
  slide: InnerSlide,
  slideIndex: number,
  theme: ResolvedTheme,
  format: CanvasFormatId,
  textures: FigmaTextures,
  includeText: boolean
): Promise<void> {
  const spec = getFormatSpec(format);
  const visuals = resolveInnerSlideVisuals(slide, theme);

  drawTexturedBackground(
    ctx,
    spec.width,
    spec.height,
    visuals.bg,
    visuals.bgTextureOpacity,
    textures
  );

  if (slide.photos && slide.photos.length > 0) {
    await renderPhotosOnCanvas(ctx, slide.photos, visuals.photoTheme, textures);
  }

  if (slide.stickers && slide.stickers.length > 0) {
    drawStickersOnCanvas(ctx, slide.stickers, textures);
  }

  if (includeText) {
    drawInnerSlideText(
      ctx,
      slide,
      format,
      visuals.accentColor,
      visuals.textColor,
      false
    );
  }

  drawInnerPagination(
    ctx,
    slide.pagination,
    slideIndex,
    visuals.accentColor,
    spec.width,
    spec.paginationY
  );
}
