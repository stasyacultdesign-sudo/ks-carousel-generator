import {
  createDefaultInnerSlide,
  createId,
} from '../constants/brandbook';
import type {
  CarouselProject,
  ContentBlock,
  CoverSlide,
  InnerSlide,
  RubricId,
} from '../types';
import { sanitizeRichHtml } from './richText';

export interface ParsedCarouselText {
  coverHeadline?: string;
  coverMetadata?: string;
  coverNumber?: string;
  innerSlides: Array<{
    layout: 'list' | 'blocks';
    listStyle: 'numbered' | 'bulleted';
    listTitle: string;
    listItemsHtml: string[];
    blockCount: 1 | 2 | 3;
    blocks: Array<{ heading: string; bodyHtml: string }>;
    pagination: 'number' | 'down-arrow';
  }>;
}

/** Extract Google Docs document ID from any Google Docs link or raw ID */
export function extractGoogleDocId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/document\/d\/([a-zA-Z0-9_-]{15,})/);
  if (urlMatch) return urlMatch[1];
  const idParam = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
  if (idParam) return idParam[1];
  if (/^[a-zA-Z0-9_-]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

/**
 * Fetch a public Google Doc directly in the browser via Google's CORS-enabled
 * Markdown export (preserves **bold** formatting!) with plain-text fallback.
 */
export async function fetchGoogleDocText(urlOrId: string): Promise<{
  text: string;
  docId: string;
}> {
  const docId = extractGoogleDocId(urlOrId);
  if (!docId) {
    throw new Error(
      'Не вдалося розпізнати посилання на Google Документ. Вставте повне посилання виду https://docs.google.com/document/d/...'
    );
  }

  const endpoints = [
    `https://docs.google.com/document/d/${docId}/export?format=md`,
    `https://docs.google.com/document/d/${docId}/export?format=txt`,
  ];

  let lastError: Error | null = null;
  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, { mode: 'cors' });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          throw new Error(
            'Документ закритий для перегляду. У Google Документі натисніть «Поділитися» → «Усі, хто має посилання (Можуть переглядати)», або просто скопіюйте текст у вкладку «Вставити текст».'
          );
        }
        throw new Error(`HTTP ${res.status}`);
      }
      const text = await res.text();
      // Guard against Google login HTML page when doc is private
      if (/^\s*<!doctype html/i.test(text) || /<html[\s>]/i.test(text.slice(0, 300))) {
        throw new Error(
          'Документ закритий для доступу за посиланням. Відкрийте доступ «Усі, хто має посилання» або скопіюйте текст у вкладку «Вставити текст».'
        );
      }
      return { text: text.replace(/^\uFEFF/, ''), docId };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }

  throw (
    lastError ??
    new Error(
      'Не вдалося завантажити Google Документ. Перевірте доступ за посиланням або скопіюйте текст у вкладку «Вставити текст».'
    )
  );
}

/** Remove Google Docs markdown backslash escapes and strip outer markdown markers for plain headings */
function cleanPlainMarkdown(raw: string): string {
  return raw
    .replace(/^\s*#{1,6}\s+/, '')
    .replace(/\*\*\*(.+?)\*\*\*/g, '$1')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/(^|[^\wа-яіїєґА-ЯІЇЄҐ])\*([^*]+)\*(?=$|[^\wа-яіїєґА-ЯІЇЄҐ])/g, '$1$2')
    .replace(/\\([\\`*_{}[\]()#+\-.!~>])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Convert markdown bold/italic (**bold**, ***bold***, *accent*) to inline <b> HTML */
function markdownInlineToInlineHtml(raw: string): string {
  const escaped = raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const unescapedMd = escaped.replace(/\\([\\`*_{}[\]()#+\-.!~>])/g, '$1');

  return unescapedMd
    // ***bold italic*** -> <b>
    .replace(/\*\*\*(.+?)\*\*\*/g, '<b>$1</b>')
    // **bold** -> <b>
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    // __bold__ -> <b>
    .replace(/__(.+?)__/g, '<b>$1</b>')
    // *emphasis* (KS brandbook uses Bold for emphasis)
    .replace(/(^|[\s([«"„—–-])\*([^*\n]+?)\*(?=$|[\s.,;:!?)\]»"“—–-])/g, '$1<b>$2</b>');
}

/** Convert markdown bold/italic to sanitized rich HTML */
function markdownInlineToRichHtml(raw: string): string {
  return sanitizeRichHtml(markdownInlineToInlineHtml(raw));
}

/** Join paragraph lines into canonical <p> paragraphs (80px) with <br> soft breaks (50px) for bullet sub-lines */
function paragraphsToRichHtml(lines: string[]): string {
  const paragraphs: string[][] = [];
  let currentPara: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (currentPara.length > 0) {
        paragraphs.push(currentPara);
        currentPara = [];
      }
    } else if (/^[-–—•▸▪*]\s+/.test(trimmed)) {
      // Consecutive bullet lines stay inside the same paragraph as soft <br> breaks (50px)
      currentPara.push(trimmed);
    } else if (currentPara.length > 0) {
      // Append prose continuation to the last line of the current paragraph
      const prevIdx = currentPara.length - 1;
      if (/^[-–—•▸▪*]\s+/.test(currentPara[prevIdx])) {
        paragraphs.push(currentPara);
        currentPara = [trimmed];
      } else {
        currentPara[prevIdx] = `${currentPara[prevIdx]} ${trimmed}`;
      }
    } else {
      currentPara.push(trimmed);
    }
  }
  if (currentPara.length > 0) {
    paragraphs.push(currentPara);
  }

  return paragraphs
    .map(
      (softLines) =>
        `<p>${softLines.map((l) => markdownInlineToInlineHtml(l)).join('<br>')}</p>`
    )
    .join('');
}

/** Parse structured or semi-structured Google Docs / Markdown text into carousel slides */
export function parseCarouselText(rawInput: string): ParsedCarouselText {
  const normalized = rawInput
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  const lines = normalized.split('\n');

  interface RawSlideSection {
    isCover: boolean;
    headerRest: string;
    noHeading: boolean;
    lines: string[];
  }

  const sections: RawSlideSection[] = [];
  let current: RawSlideSection | null = null;

  // Slide marker regexes:
  // "слайд 2", "слайд 2 без підзаголовка", "слайд 3 Підзаголовок: Нумо знайомитися!", "Slide 2:", "2 слайд:"
  const slideHeaderRe =
    /^\s*(?:#{1,6}\s*)?(?:\*{1,3}\s*)?(?:слайд|slide)\s*(\d+)\b(.*)$/i;
  const coverMarkerRe =
    /^\s*(?:#{1,6}\s*)?(?:\*{1,3}\s*)?(?:тайтл|обкладинка|заголовок\s+обкладинки|cover|title)\s*[:\-–—]?\s*(.*)$/i;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    // Check explicit "слайд N ..." marker
    const slideMatch = trimmed.match(slideHeaderRe);
    if (slideMatch) {
      const slideNum = parseInt(slideMatch[1], 10);
      const rest = cleanPlainMarkdown(slideMatch[2] || '').replace(/^[:\-–—.\s]+/, '');
      const noHeading = /без\s+підзаголовк/i.test(rest);
      const cleanedRest = rest
        .replace(/без\s+підзаголовк[ау]?/i, '')
        .replace(/^(?:підзаголовок|заголовок|heading|title)\s*[:\-–—]\s*/i, '')
        .trim();

      current = {
        isCover: slideNum === 1,
        headerRest: cleanedRest,
        noHeading,
        lines: [],
      };
      sections.push(current);
      continue;
    }

    // Check explicit "тайтл: ..." / "обкладинка: ..." marker before any inner slides
    if (!current || (sections.length === 1 && current.isCover)) {
      const coverMatch = trimmed.match(coverMarkerRe);
      if (coverMatch) {
        if (!current) {
          current = {
            isCover: true,
            headerRest: cleanPlainMarkdown(coverMatch[1] || ''),
            noHeading: false,
            lines: [],
          };
          sections.push(current);
        } else if (coverMatch[1]?.trim()) {
          current.headerRest = current.headerRest
            ? `${current.headerRest}\n${cleanPlainMarkdown(coverMatch[1])}`
            : cleanPlainMarkdown(coverMatch[1]);
        }
        continue;
      }
    }

    if (!current) {
      if (!trimmed) continue;
      // Start implicit cover section if doc begins with text before "слайд 2"
      current = {
        isCover: true,
        headerRest: '',
        noHeading: false,
        lines: [rawLine],
      };
      sections.push(current);
    } else {
      current.lines.push(rawLine);
    }
  }

  let coverHeadline: string | undefined;
  let coverMetadata: string | undefined;
  let coverNumber: string | undefined;

  const innerSlides: ParsedCarouselText['innerSlides'] = [];

  for (const sec of sections) {
    if (sec.isCover) {
      const coverLines: string[] = [];
      if (sec.headerRest) coverLines.push(sec.headerRest);

      for (const l of sec.lines) {
        const clean = cleanPlainMarkdown(l);
        if (!clean) continue;
        const metaMatch = clean.match(/^(?:метадані|дата|скликання)\s*[:\-–—]\s*(.+)$/i);
        if (metaMatch) {
          coverMetadata = metaMatch[1].trim();
          continue;
        }
        const numMatch = clean.match(/^(?:номер|засідання)\s*[:\-–—]\s*(.+)$/i);
        if (numMatch) {
          coverNumber = numMatch[1].trim();
          continue;
        }
        if (/^(?:№|no\.?)\s*\d+/i.test(clean)) {
          coverNumber = clean;
          continue;
        }
        coverLines.push(clean);
      }

      if (coverLines.length > 0) {
        coverHeadline = coverLines.join('\n');
      }
      continue;
    }

    // Parse Inner Slide
    const nonEmptyLines = sec.lines.map((l) => l.trim()).filter(Boolean);
    if (!sec.headerRest && nonEmptyLines.length === 0) continue;

    // Check if the slide contains multiple subheadings ("Підзаголовок: ..." / "## ..." / "---")
    const subheadingRe =
      /^(?:#{1,6}\s+)?(?:\*{1,3}\s*)?(?:підзаголовок(?:\s*\d+)?|блок\s*\d+)\s*[:\-–—]\s*(.+)$/i;

    const rawBlocks: Array<{ heading: string; lines: string[] }> = [];
    let activeBlock: { heading: string; lines: string[] } = {
      heading: sec.noHeading ? '' : sec.headerRest,
      lines: [],
    };
    rawBlocks.push(activeBlock);

    for (const rawLine of sec.lines) {
      const trimmed = rawLine.trim();
      if (/^[-—_]{3,}$/.test(trimmed)) {
        // Explicit divider -> start a new block
        if (activeBlock.heading || activeBlock.lines.some((x) => x.trim())) {
          activeBlock = { heading: '', lines: [] };
          rawBlocks.push(activeBlock);
        }
        continue;
      }

      const subMatch = trimmed.match(subheadingRe);
      if (subMatch) {
        const subTitle = cleanPlainMarkdown(subMatch[1]);
        if (!activeBlock.heading && !activeBlock.lines.some((x) => x.trim())) {
          activeBlock.heading = subTitle;
        } else {
          activeBlock = { heading: subTitle, lines: [] };
          rawBlocks.push(activeBlock);
        }
        continue;
      }

      activeBlock.lines.push(rawLine);
    }

    // Filter out empty trailing blocks
    const validBlocks = rawBlocks.filter(
      (b) => b.heading.trim() !== '' || b.lines.some((l) => l.trim() !== '')
    );

    // Detect if this single-block slide is actually a numbered or bulleted list
    if (validBlocks.length === 1) {
      const blk = validBlocks[0];
      const itemLines = blk.lines.map((l) => l.trim()).filter(Boolean);
      const numberedItems = itemLines.filter((l) => /^\d+[.)]\s+/.test(l));
      const bulletedItems = itemLines.filter((l) => /^[-–—•▸*]\s+/.test(l));

      if (
        numberedItems.length >= 2 &&
        numberedItems.length >= itemLines.length * 0.6
      ) {
        const listItemsHtml = itemLines.map((l) =>
          markdownInlineToRichHtml(l.replace(/^\d+[.)]\s+/, '').trim())
        );
        innerSlides.push({
          layout: 'list',
          listStyle: 'numbered',
          listTitle: blk.heading || 'СПИСОК',
          listItemsHtml,
          blockCount: 1,
          blocks: [
            { heading: blk.heading, bodyHtml: paragraphsToRichHtml(blk.lines) },
            { heading: '', bodyHtml: '' },
            { heading: '', bodyHtml: '' },
          ],
          pagination: 'number',
        });
        continue;
      }

      if (
        bulletedItems.length >= 2 &&
        bulletedItems.length >= itemLines.length * 0.6 &&
        blk.heading.trim() !== ''
      ) {
        const listItemsHtml = itemLines.map((l) =>
          markdownInlineToRichHtml(l.replace(/^[-–—•▸*]\s+/, '').trim())
        );
        innerSlides.push({
          layout: 'list',
          listStyle: 'bulleted',
          listTitle: blk.heading,
          listItemsHtml,
          blockCount: 1,
          blocks: [
            { heading: blk.heading, bodyHtml: paragraphsToRichHtml(blk.lines) },
            { heading: '', bodyHtml: '' },
            { heading: '', bodyHtml: '' },
          ],
          pagination: 'number',
        });
        continue;
      }
    }

    // Build blocks layout (1, 2, or 3 blocks)
    const count = Math.max(1, Math.min(3, validBlocks.length)) as 1 | 2 | 3;
    const mappedBlocks = [0, 1, 2].map((i) => {
      const b = validBlocks[i];
      if (!b) return { heading: '', bodyHtml: '' };
      return {
        heading: b.heading,
        bodyHtml: paragraphsToRichHtml(b.lines),
      };
    });

    innerSlides.push({
      layout: 'blocks',
      listStyle: 'numbered',
      listTitle: mappedBlocks[0].heading || 'СПИСОК',
      listItemsHtml: ['Пункт 1', 'Пункт 2'],
      blockCount: count,
      blocks: mappedBlocks,
      pagination: 'number',
    });
  }

  // Last inner slide gets the signature KS final down-arrow (↓) automatically
  if (innerSlides.length > 0) {
    innerSlides[innerSlides.length - 1].pagination = 'down-arrow';
  }

  return {
    coverHeadline,
    coverMetadata,
    coverNumber,
    innerSlides,
  };
}

/** Build new project slides from parsed text while preserving cover photos/stickers/config */
export function applyParsedTextToProject(
  prev: CarouselProject,
  parsed: ParsedCarouselText
): CarouselProject {
  const prevCover = prev.slides[0] as CoverSlide;
  const rubric: RubricId = prev.config.rubric;

  const nextCover: CoverSlide = {
    ...prevCover,
    headline: parsed.coverHeadline ?? prevCover.headline,
    metadata: parsed.coverMetadata ?? prevCover.metadata,
    numberText: parsed.coverNumber ?? prevCover.numberText,
    showNumber: parsed.coverNumber ? true : prevCover.showNumber,
  };

  const nextEditedInner: Record<string, boolean> = {};
  const nextInners: InnerSlide[] =
    parsed.innerSlides.length > 0
      ? parsed.innerSlides.map((s) => {
          const base = createDefaultInnerSlide(rubric, s.layout);
          const id = createId('slide');
          nextEditedInner[id] = true;
          const blocks: ContentBlock[] = s.blocks.map((b) => ({
            id: createId('blk'),
            heading: b.heading,
            bodyHtml: b.bodyHtml,
          }));
          return {
            ...base,
            id,
            layout: s.layout,
            listStyle: s.listStyle,
            listTitle: s.listTitle,
            listItemsHtml: s.listItemsHtml,
            blockCount: s.blockCount,
            blocks,
            pagination: s.pagination,
          };
        })
      : (prev.slides.slice(1) as InnerSlide[]);

  return {
    ...prev,
    slides: [nextCover, ...nextInners],
    activeSlideIndex: 0,
    edited: {
      coverHeadline: parsed.coverHeadline ? true : prev.edited.coverHeadline,
      coverMetadata: parsed.coverMetadata ? true : prev.edited.coverMetadata,
      coverNumber: parsed.coverNumber ? true : prev.edited.coverNumber,
      innerSlides: nextEditedInner,
    },
  };
}

/** Convert rich HTML (<b> + <br>) back into readable Markdown text for export/copy */
function richHtmlToMarkdown(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(?:b|strong)>/gi, '**')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .trim();
}

/** Export the current carousel back to clean KS Google Docs text format */
export function serializeCarouselToText(project: CarouselProject): string {
  const parts: string[] = [];
  const cover = project.slides[0];
  if (cover && cover.type === 'cover') {
    const coverLines = [`тайтл: ${cover.headline.replace(/\n/g, ' ')}`];
    if (cover.showMetadata && cover.metadata.trim()) {
      coverLines.push(`метадані: ${cover.metadata.trim()}`);
    }
    if (cover.showNumber && cover.numberText.trim()) {
      coverLines.push(`номер: ${cover.numberText.trim()}`);
    }
    parts.push(coverLines.join('\n'));
  }

  project.slides.slice(1).forEach((slide, idx) => {
    if (slide.type !== 'inner') return;
    const num = idx + 2;
    if (slide.layout === 'list') {
      const header = slide.listTitle.trim()
        ? `слайд ${num} Підзаголовок: ${slide.listTitle.trim()}`
        : `слайд ${num} без підзаголовка`;
      const items = slide.listItemsHtml.map((html, i) =>
        slide.listStyle === 'numbered'
          ? `${i + 1}. ${richHtmlToMarkdown(html)}`
          : `- ${richHtmlToMarkdown(html)}`
      );
      parts.push(`${header}\n${items.join('\n')}`);
    } else {
      const visible = slide.blocks.slice(0, slide.blockCount);
      const blockChunks = visible.map((b, bi) => {
        const heading = b.heading.trim();
        const body = richHtmlToMarkdown(b.bodyHtml);
        if (bi === 0) {
          const headLine = heading
            ? `слайд ${num} Підзаголовок: ${heading}`
            : `слайд ${num} без підзаголовка`;
          return body ? `${headLine}\n${body}` : headLine;
        }
        return heading ? `Підзаголовок: ${heading}\n${body}` : `---\n${body}`;
      });
      parts.push(blockChunks.join('\n\n'));
    }
  });

  return parts.join('\n\n\n');
}
