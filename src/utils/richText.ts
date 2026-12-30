/**
 * Lightweight safe HTML sanitizer & rich-run parser for contentEditable <-> HTML5 Canvas / SVG parity.
 * Canonical format:
 *   - Paragraphs (Enter): <p>...</p>  (80px baseline-to-baseline = 50px line-height + 30px paragraph gap)
 *   - Soft line breaks (Shift+Enter): <br> inside <p>  (50px baseline-to-baseline)
 *   - Bold spans: <b>...</b>
 *   - Empty paragraph: <p><br></p>
 *   - Empty field: ''
 */

export interface TextRun {
  text: string;
  bold: boolean;
}

export interface RichParagraph {
  /** Soft-break (<br>) lines inside a single <p> paragraph */
  lines: TextRun[][];
}

const BLOCK_TAGS = new Set([
  'p',
  'div',
  'li',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'blockquote',
]);

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Sanitize pasted or edited HTML into canonical <p> + <b> + <br> HTML */
export function sanitizeRichHtml(rawHtml: string): string {
  if (!rawHtml) return '';

  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${rawHtml}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return '';

  const hasBlockElement = (node: Node): boolean => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const tag = (child as HTMLElement).tagName.toLowerCase();
        if (BLOCK_TAGS.has(tag) || hasBlockElement(child)) return true;
      }
    }
    return false;
  };

  const serializeInline = (node: Node, isBold: boolean): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      const raw = (node.textContent || '')
        .replace(/\u00a0/g, ' ')
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n');
      if (!raw) return '';
      // Convert any literal \n inside inline text into <br> soft breaks
      const parts = raw.split('\n');
      return parts
        .map((part) => {
          const escaped = escapeHtml(part);
          return isBold && escaped ? `<b>${escaped}</b>` : escaped;
        })
        .join('<br>');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    if (tag === 'br') {
      // Skip editor caret-sentinel <br data-sentinel="1">
      if (el.hasAttribute('data-sentinel')) return '';
      return '<br>';
    }

    const styleWeight = el.style?.fontWeight;
    const boldHere =
      isBold ||
      tag === 'b' ||
      tag === 'strong' ||
      styleWeight === 'bold' ||
      Number(styleWeight) >= 600;

    let acc = '';
    el.childNodes.forEach((child) => {
      acc += serializeInline(child, boldHere);
    });
    return acc;
  };

  // Legacy flat format (no <p>/<div> blocks, e.g. old saved `a<br><br>b` or plain text `abc`)
  if (!hasBlockElement(root)) {
    let flat = '';
    root.childNodes.forEach((child) => {
      flat += serializeInline(child, false);
    });
    if (!flat || /^(<br>)+$/i.test(flat)) return '';
    // Legacy double <br><br> becomes separate <p> paragraphs; single <br> stays soft line break
    const legacyParas = flat.split(/(?:<br>\s*){2,}/i);
    return legacyParas
      .map((p) => (p ? `<p>${p}</p>` : '<p><br></p>'))
      .join('');
  }

  // Block-structured HTML (<p>, <div>, <li>, etc.)
  const paragraphs: string[] = [];
  let inlineBuf = '';

  const flushInline = () => {
    if (inlineBuf.length > 0) {
      paragraphs.push(inlineBuf === '<br>' ? '' : inlineBuf);
      inlineBuf = '';
    }
  };

  const walkBlock = (container: Node, isBold: boolean) => {
    container.childNodes.forEach((child) => {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as HTMLElement;
        const tag = el.tagName.toLowerCase();
        const styleWeight = el.style?.fontWeight;
        const boldHere =
          isBold ||
          tag === 'b' ||
          tag === 'strong' ||
          styleWeight === 'bold' ||
          Number(styleWeight) >= 600;

        if (BLOCK_TAGS.has(tag)) {
          flushInline();
          if (hasBlockElement(el)) {
            walkBlock(el, boldHere);
            flushInline();
          } else {
            let inner = '';
            el.childNodes.forEach((grand) => {
              inner += serializeInline(grand, boldHere);
            });
            // A paragraph containing only a single placeholder <br> is an empty paragraph
            paragraphs.push(inner === '<br>' ? '' : inner);
          }
          return;
        }
      }
      inlineBuf += serializeInline(child, isBold);
    });
  };

  walkBlock(root, false);
  flushInline();

  // If the entire field is empty (or a single empty <p><br></p>), return '' so placeholder renders
  if (paragraphs.length === 0 || (paragraphs.length === 1 && !paragraphs[0])) {
    return '';
  }

  return paragraphs.map((p) => (p ? `<p>${p}</p>` : '<p><br></p>')).join('');
}

/**
 * Parse rich HTML into structured paragraphs (<p>), where each paragraph contains
 * one or more soft-break (<br>) lines of { text, bold } runs.
 */
export function parseRichHtmlToParagraphs(html: string): RichParagraph[] {
  const canonical = sanitizeRichHtml(html);
  if (!canonical) return [{ lines: [[]] }];

  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${canonical}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return [{ lines: [[]] }];

  const result: RichParagraph[] = [];

  const parseInlineIntoLines = (pEl: Node): TextRun[][] => {
    const lines: TextRun[][] = [[]];

    const pushText = (text: string, bold: boolean) => {
      const clean = text.replace(/\u00a0/g, ' ');
      const parts = clean.split('\n');
      parts.forEach((part, idx) => {
        if (idx > 0) lines.push([]);
        if (part.length > 0) {
          const current = lines[lines.length - 1];
          const prev = current[current.length - 1];
          if (prev && prev.bold === bold) {
            prev.text += part;
          } else {
            current.push({ text: part, bold });
          }
        }
      });
    };

    const walk = (node: Node, isBold: boolean) => {
      if (node.nodeType === Node.TEXT_NODE) {
        pushText(node.textContent || '', isBold);
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (tag === 'br') {
        lines.push([]);
        return;
      }
      const boldHere =
        isBold ||
        tag === 'b' ||
        tag === 'strong' ||
        el.style?.fontWeight === 'bold' ||
        Number(el.style?.fontWeight) >= 600;
      el.childNodes.forEach((child) => walk(child, boldHere));
    };

    pEl.childNodes.forEach((child) => walk(child, false));

    // An empty paragraph `<p><br></p>` has a single placeholder <br> -> represents 1 empty line (50px)
    if (lines.length === 2 && lines[0].length === 0 && lines[1].length === 0) {
      return [[]];
    }
    return lines;
  };

  root.childNodes.forEach((child) => {
    if (
      child.nodeType === Node.ELEMENT_NODE &&
      (child as HTMLElement).tagName.toLowerCase() === 'p'
    ) {
      result.push({ lines: parseInlineIntoLines(child) });
    }
  });

  return result.length > 0 ? result : [{ lines: [[]] }];
}

/**
 * Convert stored rich HTML into contentEditable DOM HTML (<p> blocks with data-sentinel <br> where needed)
 * so CSS paragraph spacing (80px) vs soft line-break spacing (50px) matches PNG/SVG 1:1.
 */
export function richHtmlToEditorHtml(html: string): string {
  const canonical = sanitizeRichHtml(html);
  if (!canonical) return '';
  return canonical
    .replace(/<p><br><\/p>/gi, '<p><br data-sentinel="1"></p>')
    .replace(
      /<p>((?:(?!<\/p>).)+)<br><\/p>/gi,
      '<p>$1<br><br data-sentinel="1"></p>'
    );
}

/** Convert rich HTML to plain text */
export function richHtmlToPlainText(html: string): string {
  return parseRichHtmlToParagraphs(html)
    .map((para) =>
      para.lines.map((runs) => runs.map((r) => r.text).join('')).join('\n')
    )
    .join('\n\n');
}
