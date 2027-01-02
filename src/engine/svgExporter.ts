import {
  COLORS,
  GROUP72_ASSET_ID,
  getFormatSpec,
  isKsLogoAsset,
  resolveInnerSlideVisuals,
} from '../constants/brandbook';
import { resolvePublicUrl } from '../utils/publicUrl';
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
  COVER_LAYOUT,
  INNER_LAYOUT,
  KS_COVER_DOWN_ARROW_PATH_D,
  STICKER_BASE_FONT_SIZE,
  STICKER_FIXED_STROKE_OUTSIDE_PX,
  getProcessedPhoto,
  wrapPlainText,
} from './canvasRenderer';
import { drawImageCover, loadFigmaTextures } from './imagePipeline';
import { parseRichHtmlToParagraphs, type TextRun } from '../utils/richText';
import {
  HEADLINE_OUTLINE_NUMBER_EXTRA_GAP_PX,
  HEADLINE_OUTLINE_STROKE_OUTSIDE_PX,
  computeCoverHeadlineLayout,
  fillEnclosedOutlineHoles,
  resolveCoverHeadlineOutlineColors,
} from '../utils/coverHeadline';

/**
 * Figma's SVG importer ignores CSS `font-variant-caps="all-small-caps"`,
 * so we export inner slide headings in UPPERCASE at `87px` Proba Pro Bold
 * with a subtle matching optical stroke (`3.4px`, round join) that reproduces
 * the exact chunky stem weight & cap height of Figma's 130px All Small Caps
 * (`Frame 25` node 87:19612) while keeping the text 100% editable in Figma.
 */
const SVG_INNER_HEADING_UPPER_FONT_SIZE = 87;
const SVG_INNER_HEADING_OPTICAL_STROKE = 3.4;
const SVG_INNER_HEADING_LETTER_SPACING_PX = -2.8;

function xmlEscape(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Convert the grayscale paper-multiply texture into a transparent PNG whose alpha
 * mathematically equals `multiply` blend mode at `opacity` over ANY background color:
 *   multiply(C, L, α) = C * (1 - α * (1 - L))
 *   normalOver(C, black, a) = C * (1 - a), where a = α * (1 - L)
 *
 * This renders 100% identically in Figma (which ignores SVG `mix-blend-mode: multiply`
 * and `<image opacity>` on import) while keeping `<rect id="Background_Color">` editable!
 */
const paperOverlayCache = new Map<string, string>();

function buildFigmaPaperOverlayPng(
  img: HTMLImageElement | null,
  width: number,
  height: number,
  opacity: number
): string | null {
  if (!img || opacity <= 0) return null;
  const key = `${width}x${height}@${opacity.toFixed(2)}`;
  const cached = paperOverlayCache.get(key);
  if (cached) return cached;

  // Render at half-resolution (540px wide) — crisp paper grain while keeping SVG compact
  const tw = Math.round(width * 0.5);
  const th = Math.round(height * 0.5);
  const c = document.createElement('canvas');
  c.width = tw;
  c.height = th;
  const ctx = c.getContext('2d')!;
  drawImageCover(ctx, img, 0, 0, tw, th);

  const imgData = ctx.getImageData(0, 0, tw, th);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
    // Exact multiply darkening alpha: dark paper fibers get alpha, white paper becomes transparent
    const a = Math.max(0, Math.min(255, Math.round((1 - lum) * opacity * 255)));
    d[i] = 0;
    d[i + 1] = 0;
    d[i + 2] = 0;
    d[i + 3] = a;
  }
  ctx.putImageData(imgData, 0, 0);

  const dataUrl = c.toDataURL('image/png');
  paperOverlayCache.set(key, dataUrl);
  return dataUrl;
}

function wrapRichLinesForSvg(
  runs: TextRun[],
  fontSize: number,
  letterSpacingPx: number,
  maxWidth: number
): TextRun[][] {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d')!;
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
      `${letterSpacingPx}px`;
  }
  if (runs.length === 0) return [[]];

  const tokens: Array<{ text: string; bold: boolean; isSpace: boolean; width: number }> = [];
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

  const lines: TextRun[][] = [];
  let current: TextRun[] = [];
  let w = 0;

  const pushRun = (arr: TextRun[], text: string, bold: boolean) => {
    const last = arr[arr.length - 1];
    if (last && last.bold === bold) last.text += text;
    else arr.push({ text, bold });
  };

  for (const tok of tokens) {
    if (current.length === 0 && tok.isSpace) continue;
    if (w + tok.width > maxWidth && current.length > 0 && !tok.isSpace) {
      lines.push(current);
      current = [{ text: tok.text, bold: tok.bold }];
      w = tok.width;
    } else {
      pushRun(current, tok.text, tok.bold);
      w += tok.width;
    }
  }
  if (current.length > 0) lines.push(current);
  return lines.length > 0 ? lines : [[]];
}

export async function renderSlideToEditableSvg(
  slide: Slide,
  slideIndex: number,
  theme: ResolvedTheme,
  format: CanvasFormatId
): Promise<string> {
  const spec = getFormatSpec(format);
  const textures = await loadFigmaTextures();
  const layers: string[] = [];

  if (slide.type === 'cover') {
    const paperOverlay = buildFigmaPaperOverlayPng(
      textures.paperMultiply,
      spec.width,
      spec.height,
      theme.coverBgTextureOpacity
    );
    await buildCoverSvgLayers(slide, theme, format, paperOverlay, layers);
  } else {
    const visuals = resolveInnerSlideVisuals(slide, theme);
    const paperOverlay = buildFigmaPaperOverlayPng(
      textures.paperMultiply,
      spec.width,
      spec.height,
      visuals.bgTextureOpacity
    );
    await buildInnerSvgLayers(slide, slideIndex, theme, format, paperOverlay, layers);
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${spec.width}" height="${spec.height}" viewBox="0 0 ${spec.width} ${spec.height}">
  <defs>
    <clipPath id="Artboard_Clip">
      <rect x="0" y="0" width="${spec.width}" height="${spec.height}" />
    </clipPath>
  </defs>
  ${layers.join('\n  ')}
</svg>`;
}

const rawLogoSvgCache = new Map<
  string,
  { vx: number; vy: number; vw: number; vh: number; innerMarkup: string } | null
>();

async function loadRawLogoSvgData(
  src: string
): Promise<{ vx: number; vy: number; vw: number; vh: number; innerMarkup: string } | null> {
  if (rawLogoSvgCache.has(src)) return rawLogoSvgCache.get(src) ?? null;
  try {
    const res = await fetch(resolvePublicUrl(src));
    if (!res.ok) throw new Error('Logo SVG fetch failed');
    const text = await res.text();
    const vbMatch = text.match(/viewBox="([^"]+)"/i);
    const bodyMatch = text.match(/<svg[^>]*>([\s\S]*?)<\/svg>/i);
    if (!vbMatch || !bodyMatch) {
      rawLogoSvgCache.set(src, null);
      return null;
    }
    const nums = vbMatch[1].trim().split(/[\s,]+/).map(Number);
    if (nums.length !== 4 || nums.some((n) => !Number.isFinite(n)) || nums[2] <= 0 || nums[3] <= 0) {
      rawLogoSvgCache.set(src, null);
      return null;
    }
    const data = {
      vx: nums[0],
      vy: nums[1],
      vw: nums[2],
      vh: nums[3],
      innerMarkup: bodyMatch[1].trim(),
    };
    rawLogoSvgCache.set(src, data);
    return data;
  } catch {
    rawLogoSvgCache.set(src, null);
    return null;
  }
}

async function appendPhotoGroupsSvg(
  photos: CoverPhoto[],
  theme: ResolvedTheme,
  layers: string[]
): Promise<void> {
  const photoGroups: string[] = [];
  for (let i = 0; i < photos.length; i++) {
    const photo = photos[i];
    try {
      const { duotone, polygons, fitScale } = await getProcessedPhoto(photo, theme);
      const totalScale = fitScale * photo.scale;
      const sx = (photo.flipX ? -totalScale : totalScale).toFixed(4);
      const sy = (photo.flipY ? -totalScale : totalScale).toFixed(4);
      const transform = `translate(${photo.x} ${photo.y}) rotate(${photo.rotation}) scale(${sx} ${sy}) translate(${(-duotone.width / 2).toFixed(2)} ${(-duotone.height / 2).toFixed(2)})`;

      const isKsLogo = isKsLogoAsset(photo);
      const isSpecialAsset =
        isKsLogo || photo.id === GROUP72_ASSET_ID || Array.isArray(photo.group72Colors);
      const effectiveHasCutout =
        photo.withCutout ?? (isSpecialAsset ? false : theme.photoHasCutout);
      const polyMarkup =
        effectiveHasCutout && polygons.length > 0
          ? polygons
              .map((poly, idx) => {
                const pts = poly
                  .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                  .join(' ');
                return `<polygon id="Cutout_${i + 1}_${idx + 1}" points="${pts}" fill="${COLORS.cutoutWhite}" />`;
              })
              .join('\n        ')
          : '';

      if (isKsLogo) {
        const vec = await loadRawLogoSvgData(photo.src);
        if (vec) {
          const vecSx = (duotone.width / vec.vw).toFixed(4);
          const vecSy = (duotone.height / vec.vh).toFixed(4);
          photoGroups.push(`<g id="KS_Logo_${i + 1}" transform="${transform}">
        ${polyMarkup}
        <g id="KS_Logo_Vector_${i + 1}" transform="scale(${vecSx} ${vecSy}) translate(${(-vec.vx).toFixed(2)} ${(-vec.vy).toFixed(2)})">
          ${vec.innerMarkup}
        </g>
      </g>`);
          continue;
        }
      }

      const photoDataUrl = duotone.toDataURL('image/png');
      photoGroups.push(`<g id="Photo_${i + 1}" transform="${transform}">
        ${polyMarkup}
        <image id="Processed_Photo_${i + 1}" href="${photoDataUrl}" x="0" y="0" width="${duotone.width}" height="${duotone.height}" />
      </g>`);
    } catch {
      // skip
    }
  }
  if (photoGroups.length > 0) {
    layers.push(`<g id="Photos" clip-path="url(#Artboard_Clip)">
      ${photoGroups.join('\n      ')}
    </g>`);
  }
}

function appendStickerGroupsSvg(stickers: StickerItem[], layers: string[]): void {
  if (!stickers || stickers.length === 0) return;
  const stickerEls = stickers
    .map((st, idx) => {
      const fontSize = Math.max(44, Math.round(STICKER_BASE_FONT_SIZE * st.scale));
      const baselineY = (fontSize * 0.34).toFixed(1);
      const strokeAttrs = st.withCutout
        ? ` stroke="${st.strokeColor || COLORS.cutoutWhite}" stroke-width="${STICKER_FIXED_STROKE_OUTSIDE_PX * 2}" stroke-linejoin="miter" stroke-miterlimit="4" paint-order="stroke fill"`
        : '';
      return `<text id="Sticker_${idx + 1}" x="0" y="${baselineY}" transform="translate(${st.x} ${st.y}) rotate(${st.rotation})" text-anchor="middle" font-family="Reggae One" font-weight="400" font-size="${fontSize}" fill="${st.color}"${strokeAttrs}>${xmlEscape(st.text)}</text>`;
    })
    .join('\n    ');
  layers.push(`<g id="Stickers" clip-path="url(#Artboard_Clip)">\n    ${stickerEls}\n  </g>`);
}

async function buildCoverSvgLayers(
  slide: CoverSlide,
  theme: ResolvedTheme,
  format: CanvasFormatId,
  paperOverlayUrl: string | null,
  layers: string[]
): Promise<void> {
  const spec = getFormatSpec(format);

  layers.push(`<g id="Background">
    <rect id="Background_Color" x="0" y="0" width="${spec.width}" height="${spec.height}" fill="${theme.coverBg}" />${
      paperOverlayUrl
        ? `\n    <image id="Paper_Texture" href="${paperOverlayUrl}" x="0" y="0" width="${spec.width}" height="${spec.height}" preserveAspectRatio="none" />`
        : ''
    }
  </g>`);

  if (slide.photos.length > 0) {
    await appendPhotoGroupsSvg(slide.photos, theme, layers);
  }

  appendStickerGroupsSvg(slide.stickers, layers);

  if (slide.showArrow) {
    if (slide.arrowDirection === 'down') {
      // Exact Figma Group 90.svg down arrow (WhatsApp)
      const dx = spec.arrowX - 774;
      const dy = spec.arrowY - 974;
      const transformAttr =
        dx !== 0 || dy !== 0 ? ` transform="translate(${dx} ${dy})"` : '';
      layers.push(
        `<path id="KS_Arrow_Down" d="${KS_COVER_DOWN_ARROW_PATH_D}" fill="${theme.coverArrowColor}"${transformAttr} />`
      );
    } else {
      // Exact Figma 87:19655: Reggae One "->" 220px, -14% tracking (-30.8px)
      const arrowLsPx = (COVER_LAYOUT.arrowFontSize * COVER_LAYOUT.arrowLetterSpacingEm).toFixed(1);
      layers.push(
        `<text id="KS_Arrow" x="${spec.arrowX}" y="${spec.arrowY + 255}" font-family="Reggae One" font-weight="400" font-size="${COVER_LAYOUT.arrowFontSize}" letter-spacing="${arrowLsPx}" fill="${theme.coverArrowColor}">-&gt;</text>`
      );
    }
  }

  const mctx = document.createElement('canvas').getContext('2d')!;
  const metaTop = format === '9:16' ? 210 : format === '1:1' ? 78 : 108;
  const textEls: string[] = [];

  if (slide.showMetadata && slide.metadata.trim()) {
    textEls.push(
      `<text id="Metadata" x="${spec.safeRight}" y="${(metaTop + 36).toFixed(1)}" text-anchor="end" font-family="Proba Pro" font-weight="600" font-size="${COVER_LAYOUT.metaFontSize}" fill="${theme.coverMetaColor}">${xmlEscape(slide.metadata.trim())}</text>`
    );
  }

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
    ctx: mctx,
  });

  let y =
    (slide.showMetadata
      ? metaTop + COVER_LAYOUT.metaLineHeight + COVER_LAYOUT.metaGapToHeadline
      : metaTop) + headlineLayout.extraTopOffsetPx;
  const headlineSize = headlineLayout.headlineSize;
  const headlineLsPx = headlineSize * COVER_LAYOUT.headlineLetterSpacingEm;
  const headlineStep = headlineLayout.headlineStep;
  const headlineX = headlineLayout.effectiveOutline ? spec.safeRight - 8 : spec.safeRight;
  const outlineColors = resolveCoverHeadlineOutlineColors(
    theme.rubric,
    theme.coverTitleColor,
    slide.headlineOutlineColor
  );
  const headlineFill = headlineLayout.effectiveOutline
    ? outlineColors.fill
    : theme.coverTitleColor;
  const headlineStrokeAttrs = headlineLayout.effectiveOutline
    ? ` stroke="${outlineColors.stroke}" stroke-width="${HEADLINE_OUTLINE_STROKE_OUTSIDE_PX * 2}" stroke-linejoin="miter" stroke-miterlimit="3" paint-order="stroke fill"`
    : '';
  const starSize = Math.round(headlineSize * 1.06);

  const renderHeadlineLineInner = (runs: typeof headlineLayout.lines[number]['runs']) =>
    runs
      .map((run) =>
        run.isStar
          ? `<tspan font-family="Reggae One" font-weight="400" font-size="${starSize}" letter-spacing="-2">${xmlEscape(run.text)}</tspan>`
          : xmlEscape(run.text)
      )
      .join('');

  // Auto-fill enclosed interior gaps behind outlined headline for 1:1 Figma parity
  if (headlineLayout.effectiveOutline) {
    const pad = 64;
    const strokeBuf = document.createElement('canvas');
    strokeBuf.width = spec.width + pad * 2;
    strokeBuf.height = Math.max(
      160,
      Math.ceil(headlineLayout.totalHeight) + pad * 2 + 60
    );
    const sctx = strokeBuf.getContext('2d')!;
    sctx.textAlign = 'left';
    sctx.textBaseline = 'top';
    let lineY = pad;
    for (const line of headlineLayout.lines) {
      let cursorX = headlineX - line.width + pad;
      for (const run of line.runs) {
        if (run.isStar) {
          sctx.font = `400 ${starSize}px "Reggae One Local", "Reggae One", cursive, sans-serif`;
          if ('letterSpacing' in sctx) {
            (sctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
              '-0.02em';
          }
        } else {
          sctx.font = `900 ${headlineSize}px "KyivType Sans", "Proba Pro", system-ui, sans-serif`;
          if ('letterSpacing' in sctx) {
            (sctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
              `${COVER_LAYOUT.headlineLetterSpacingEm}em`;
          }
        }
        sctx.strokeStyle = outlineColors.stroke;
        sctx.lineWidth = HEADLINE_OUTLINE_STROKE_OUTSIDE_PX * 2;
        sctx.lineJoin = 'miter';
        sctx.miterLimit = 3;
        sctx.strokeText(
          run.text,
          cursorX,
          run.isStar ? lineY + headlineSize * 0.04 : lineY
        );
        cursorX += run.width;
      }
      lineY += headlineStep;
    }
    const holePathD = fillEnclosedOutlineHoles(strokeBuf, outlineColors.stroke, {
      offsetX: -pad,
      offsetY: Math.round(y - pad),
    });
    if (holePathD) {
      textEls.push(
        `<path id="Headline_Outline_Hole_Fills" d="${holePathD}" fill="${outlineColors.stroke}" />`
      );
    }
  }

  if (headlineLayout.lines.length === 1) {
    textEls.push(
      `<text id="Headline" x="${headlineX}" y="${(y + headlineSize * 0.84).toFixed(1)}" text-anchor="end" font-family="KyivType Sans" font-weight="900" font-size="${headlineSize}" letter-spacing="${headlineLsPx.toFixed(2)}" fill="${headlineFill}"${headlineStrokeAttrs}>${renderHeadlineLineInner(headlineLayout.lines[0].runs)}</text>`
    );
  } else {
    const headlineTspans = headlineLayout.lines
      .map(
        (line, idx) =>
          `<tspan x="${headlineX}" y="${(y + headlineSize * 0.84 + idx * headlineStep).toFixed(1)}" font-family="KyivType Sans" font-weight="900">${renderHeadlineLineInner(line.runs)}</tspan>`
      )
      .join('');
    textEls.push(
      `<text id="Headline" text-anchor="end" font-family="KyivType Sans" font-weight="900" font-size="${headlineSize}" letter-spacing="${headlineLsPx.toFixed(2)}" fill="${headlineFill}"${headlineStrokeAttrs}>${headlineTspans}</text>`
    );
  }

  y += headlineLayout.totalHeight;

  if (slide.showNumber && slide.numberText.trim()) {
    y +=
      COVER_LAYOUT.numberGap +
      (headlineLayout.effectiveOutline ? HEADLINE_OUTLINE_NUMBER_EXTRA_GAP_PX : 0);
    const numLsPx = (COVER_LAYOUT.numberFontSize * COVER_LAYOUT.numberLetterSpacingEm).toFixed(2);
    textEls.push(
      `<text id="Number" x="${spec.safeRight}" y="${(y + COVER_LAYOUT.numberFontSize * 0.82).toFixed(1)}" text-anchor="end" font-family="Reggae One" font-weight="400" font-size="${COVER_LAYOUT.numberFontSize}" letter-spacing="${numLsPx}" fill="${theme.coverTitleColor}">${xmlEscape(slide.numberText.trim())}</text>`
    );
  }

  layers.push(`<g id="Typography">\n    ${textEls.join('\n    ')}\n  </g>`);
}

async function buildInnerSvgLayers(
  slide: InnerSlide,
  slideIndex: number,
  theme: ResolvedTheme,
  format: CanvasFormatId,
  paperOverlayUrl: string | null,
  layers: string[]
): Promise<void> {
  const spec = getFormatSpec(format);
  const visuals = resolveInnerSlideVisuals(slide, theme);

  layers.push(`<g id="Background">
    <rect id="Background_Color" x="0" y="0" width="${spec.width}" height="${spec.height}" fill="${visuals.bg}" />${
      paperOverlayUrl
        ? `\n    <image id="Paper_Texture" href="${paperOverlayUrl}" x="0" y="0" width="${spec.width}" height="${spec.height}" preserveAspectRatio="none" />`
        : ''
    }
  </g>`);

  if (slide.photos && slide.photos.length > 0) {
    await appendPhotoGroupsSvg(slide.photos, visuals.photoTheme, layers);
  }

  appendStickerGroupsSvg(slide.stickers ?? [], layers);

  const mctx = document.createElement('canvas').getContext('2d')!;
  const contentEls: string[] = [];
  let y: number = spec.safeTop;

  const headingUpperSize = SVG_INNER_HEADING_UPPER_FONT_SIZE;
  const headingLsPx = SVG_INNER_HEADING_LETTER_SPACING_PX;
  const headingStep = INNER_LAYOUT.headingLineHeightPx; // 80px
  const bodySize = INNER_LAYOUT.bodyFontSize; // 50px
  const bodyLsPx = bodySize * -0.05; // -2.5px (-5%)
  const bodyStep = INNER_LAYOUT.bodyLineHeightPx; // 50px

  const buildHeadingSvgEl = (id: string, rawHeading: string, startY: number): { svg: string; linesCount: number } => {
    mctx.font = `700 ${headingUpperSize}px "Proba Pro", sans-serif`;
    if ('letterSpacing' in mctx) {
      (mctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
        `${headingLsPx}px`;
    }
    const hLines = wrapPlainText(mctx, rawHeading.toUpperCase(), spec.safeWidth - 12);
    const commonAttrs = `font-family="Proba Pro" font-weight="700" font-size="${headingUpperSize}" letter-spacing="${headingLsPx.toFixed(2)}" fill="${visuals.accentColor}" stroke="${visuals.accentColor}" stroke-width="${SVG_INNER_HEADING_OPTICAL_STROKE}" stroke-linejoin="round"`;
    if (hLines.length === 1) {
      return {
        svg: `<text id="${id}" x="${spec.safeLeft}" y="${(startY + 70).toFixed(1)}" ${commonAttrs}>${xmlEscape(hLines[0])}</text>`,
        linesCount: 1,
      };
    }
    const tspans = hLines
      .map(
        (line, lidx) =>
          `<tspan x="${spec.safeLeft}" y="${(startY + 70 + lidx * headingStep).toFixed(1)}" font-family="Proba Pro" font-weight="700">${xmlEscape(line)}</tspan>`
      )
      .join('');
    return {
      svg: `<text id="${id}" ${commonAttrs}>${tspans}</text>`,
      linesCount: hLines.length,
    };
  };

  const appendRichBlockSvg = (
    id: string,
    html: string,
    x: number,
    maxWidth: number
  ) => {
    const paragraphs = parseRichHtmlToParagraphs(html);
    const lineNodes: string[] = [];

    paragraphs.forEach((para, pIdx) => {
      if (pIdx > 0) {
        y += INNER_LAYOUT.paragraphGapPx;
      }
      for (const softLine of para.lines) {
        if (softLine.length === 0) {
          y += bodyStep;
          continue;
        }
        // Small 18px safety margin accounts for minor Chrome vs Figma HarfBuzz width differences
        const wrapped = wrapRichLinesForSvg(
          softLine,
          bodySize,
          bodyLsPx,
          Math.max(200, maxWidth - 18)
        );
        for (const line of wrapped) {
          if (line.length > 0) {
            const tspans = line
              .map((run) =>
                run.bold
                  ? `<tspan font-weight="700">${xmlEscape(run.text)}</tspan>`
                  : xmlEscape(run.text)
              )
              .join('');
            lineNodes.push(
              `<text x="${x}" y="${(y + bodySize * 0.82).toFixed(1)}" font-family="Proba Pro" font-weight="400" font-size="${bodySize}" letter-spacing="${bodyLsPx.toFixed(2)}" fill="${visuals.textColor}">${tspans}</text>`
            );
          }
          y += bodyStep;
        }
      }
    });

    contentEls.push(`<g id="${id}">\n      ${lineNodes.join('\n      ')}\n    </g>`);
  };

  if (slide.layout === 'list') {
    const titleOut = buildHeadingSvgEl('Slide_Title', slide.listTitle, y);
    contentEls.push(titleOut.svg);
    y += titleOut.linesCount * headingStep + INNER_LAYOUT.listTitleGap;

    const indent =
      slide.listStyle === 'numbered'
        ? INNER_LAYOUT.listNumberIndent
        : INNER_LAYOUT.listBulletIndent;

    slide.listItemsHtml.forEach((itemHtml, idx) => {
      const markerText = slide.listStyle === 'numbered' ? `${idx + 1}.` : '-';
      const markerSize =
        slide.listStyle === 'numbered'
          ? INNER_LAYOUT.listNumberFontSize
          : INNER_LAYOUT.listBulletFontSize;
      const markerLsPx = (markerSize * -0.05).toFixed(2);
      contentEls.push(
        `<text id="List_Marker_${idx + 1}" x="${spec.safeLeft}" y="${(y + bodySize * 0.82).toFixed(1)}" font-family="Reggae One" font-weight="400" font-size="${markerSize}" letter-spacing="${markerLsPx}" fill="${visuals.textColor}">${markerText}</text>`
      );

      appendRichBlockSvg(
        `List_Item_${idx + 1}`,
        itemHtml,
        spec.safeLeft + indent,
        spec.safeWidth - indent
      );

      if (idx < slide.listItemsHtml.length - 1) {
        y += INNER_LAYOUT.listItemGap;
      }
    });
  } else {
    const visibleBlocks = slide.blocks.slice(0, slide.blockCount);
    visibleBlocks.forEach((block, idx) => {
      if (block.heading.trim()) {
        const headOut = buildHeadingSvgEl(`Block_${idx + 1}_Heading`, block.heading, y);
        contentEls.push(headOut.svg);
        y += headOut.linesCount * headingStep + INNER_LAYOUT.blockHeadingGap;
      }

      appendRichBlockSvg(
        `Block_${idx + 1}_Body`,
        block.bodyHtml,
        spec.safeLeft,
        spec.safeWidth
      );

      if (idx < visibleBlocks.length - 1) {
        y += INNER_LAYOUT.blockDividerGapTop;
        contentEls.push(
          `<rect id="Divider_${idx + 1}" x="${spec.safeLeft}" y="${y.toFixed(1)}" width="${spec.safeWidth}" height="${INNER_LAYOUT.dividerHeight}" fill="${visuals.dividerColor}" />`
        );
        y += INNER_LAYOUT.dividerHeight + INNER_LAYOUT.blockDividerGapBottom;
      }
    });
  }

  layers.push(`<g id="Content">\n    ${contentEls.join('\n    ')}\n  </g>`);

  if (slide.pagination !== 'none') {
    const cx = spec.width / 2;
    const cy = spec.paginationY;
    if (slide.pagination === 'down-arrow') {
      // Exact Figma 87:19610: Reggae One "→" 90px rotated 90deg clockwise (explicit baseline)
      layers.push(
        `<text id="Pagination_Final_Arrow" x="0" y="31" transform="translate(${cx} ${cy}) rotate(90)" text-anchor="middle" font-family="Reggae One" font-weight="400" font-size="${INNER_LAYOUT.paginationArrowSize}" fill="${visuals.accentColor}">→</text>`
      );
    } else {
      // Exact Figma 87:19614: Reggae One "•1•" 70px (explicit alphabetic baseline = cy + 24)
      layers.push(
        `<text id="Pagination" x="${cx}" y="${(cy + 24).toFixed(1)}" text-anchor="middle" font-family="Reggae One" font-weight="400" font-size="${INNER_LAYOUT.paginationNumberSize}" fill="${visuals.accentColor}">•${slideIndex}•</text>`
      );
    }
  }
}
