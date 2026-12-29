import { COLORS, getFormatSpec, resolveInnerSlideVisuals } from '../constants/brandbook';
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
  STICKER_BASE_FONT_SIZE,
  STICKER_FIXED_STROKE_OUTSIDE_PX,
  getProcessedPhoto,
  wrapPlainText,
} from './canvasRenderer';
import { drawImageCover, loadFigmaTextures } from './imagePipeline';
import { parseRichHtmlToParagraphs, type TextRun } from '../utils/richText';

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
      tokens.push({
        text: part,
        bold: run.bold,
        isSpace: /^\s+$/.test(part),
        width: ctx.measureText(part).width,
      });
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
      const photoDataUrl = duotone.toDataURL('image/png');
      const transform = `translate(${photo.x} ${photo.y}) rotate(${photo.rotation}) scale(${totalScale.toFixed(4)}) translate(${(-duotone.width / 2).toFixed(2)} ${(-duotone.height / 2).toFixed(2)})`;

      const polyMarkup =
        theme.photoHasCutout && polygons.length > 0
          ? polygons
              .map((poly, idx) => {
                const pts = poly
                  .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                  .join(' ');
                return `<polygon id="Cutout_${i + 1}_${idx + 1}" points="${pts}" fill="${COLORS.cutoutWhite}" />`;
              })
              .join('\n        ')
          : '';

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
    // Exact Figma 87:19655: Reggae One "->" 220px, -14% tracking (-30.8px)
    const arrowLsPx = (COVER_LAYOUT.arrowFontSize * COVER_LAYOUT.arrowLetterSpacingEm).toFixed(1);
    layers.push(
      `<text id="KS_Arrow" x="${spec.arrowX}" y="${spec.arrowY + 255}" font-family="Reggae One" font-weight="400" font-size="${COVER_LAYOUT.arrowFontSize}" letter-spacing="${arrowLsPx}" fill="${theme.coverArrowColor}">-&gt;</text>`
    );
  }

  const mctx = document.createElement('canvas').getContext('2d')!;
  const metaTop = format === '9:16' ? 210 : format === '1:1' ? 78 : 108;
  const textEls: string[] = [];

  if (slide.showMetadata && slide.metadata.trim()) {
    textEls.push(
      `<text id="Metadata" x="${spec.safeRight}" y="${(metaTop + 36).toFixed(1)}" text-anchor="end" font-family="Proba Pro" font-weight="600" font-size="${COVER_LAYOUT.metaFontSize}" fill="${theme.coverMetaColor}">${xmlEscape(slide.metadata.trim())}</text>`
    );
  }

  let y = slide.showMetadata
    ? metaTop + COVER_LAYOUT.metaLineHeight + COVER_LAYOUT.metaGapToHeadline
    : metaTop;
  const headlineSize = Math.max(
    COVER_LAYOUT.headlineMinSize,
    Math.min(COVER_LAYOUT.headlineMaxSize, slide.headlineSize)
  );
  const headlineLsPx = headlineSize * COVER_LAYOUT.headlineLetterSpacingEm;

  mctx.font = `900 ${headlineSize}px "KyivType Sans", "Proba Pro", sans-serif`;
  if ('letterSpacing' in mctx) {
    (mctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
      `${headlineLsPx}px`;
  }
  const headlineLines = wrapPlainText(mctx, slide.headline.toUpperCase(), spec.safeWidth);
  const headlineStep = headlineSize * COVER_LAYOUT.headlineLineHeight;
  if (headlineLines.length === 1) {
    textEls.push(
      `<text id="Headline" x="${spec.safeRight}" y="${(y + headlineSize * 0.84).toFixed(1)}" text-anchor="end" font-family="KyivType Sans" font-weight="900" font-size="${headlineSize}" letter-spacing="${headlineLsPx.toFixed(2)}" fill="${theme.coverTitleColor}">${xmlEscape(headlineLines[0])}</text>`
    );
  } else {
    const headlineTspans = headlineLines
      .map(
        (line, idx) =>
          `<tspan x="${spec.safeRight}" y="${(y + headlineSize * 0.84 + idx * headlineStep).toFixed(1)}" font-family="KyivType Sans" font-weight="900">${xmlEscape(line)}</tspan>`
      )
      .join('');
    textEls.push(
      `<text id="Headline" text-anchor="end" font-family="KyivType Sans" font-weight="900" font-size="${headlineSize}" letter-spacing="${headlineLsPx.toFixed(2)}" fill="${theme.coverTitleColor}">${headlineTspans}</text>`
    );
  }

  y += headlineLines.length * headlineStep;

  if (slide.showNumber && slide.numberText.trim()) {
    y += COVER_LAYOUT.numberGap;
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

    for (const para of paragraphs) {
      // Small 18px safety margin accounts for minor Chrome vs Figma HarfBuzz width differences
      const wrapped = wrapRichLinesForSvg(
        para,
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
