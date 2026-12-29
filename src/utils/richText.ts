/**
 * Lightweight safe HTML sanitizer & rich-run parser for contentEditable <-> HTML5 Canvas parity.
 * Supports bold spans (<b>/<strong>) and explicit line breaks (<br>/<div>/<p>).
 */

export interface TextRun {
  text: string;
  bold: boolean;
}

/** Sanitize pasted or edited HTML down to plain text + <b> + <br> */
export function sanitizeRichHtml(rawHtml: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${rawHtml}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return '';

  const walk = (node: Node, isBold: boolean): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent || '').replace(/\u00a0/g, ' ');
      const escaped = escapeHtml(text);
      return isBold && escaped ? `<b>${escaped}</b>` : escaped;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    if (tag === 'br') return '<br>';

    const styleWeight = el.style?.fontWeight;
    const boldHere =
      isBold ||
      tag === 'b' ||
      tag === 'strong' ||
      styleWeight === 'bold' ||
      Number(styleWeight) >= 600;

    let inner = '';
    el.childNodes.forEach((child) => {
      inner += walk(child, boldHere);
    });

    if (tag === 'div' || tag === 'p' || tag === 'li') {
      return inner ? `${inner}<br>` : '<br>';
    }
    return inner;
  };

  let out = '';
  root.childNodes.forEach((child) => {
    out += walk(child, false);
  });

  // Remove trailing redundant <br> added by wrapper block elements
  out = out.replace(/(<br>)+$/i, '');
  return out;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Parse sanitized HTML into logical paragraphs, each an array of { text, bold } runs.
 */
export function parseRichHtmlToParagraphs(html: string): TextRun[][] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${html || ''}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return [[]];

  const paragraphs: TextRun[][] = [[]];

  const pushText = (text: string, bold: boolean) => {
    const clean = text.replace(/\u00a0/g, ' ');
    const parts = clean.split('\n');
    parts.forEach((part, idx) => {
      if (idx > 0) paragraphs.push([]);
      if (part.length > 0) {
        const current = paragraphs[paragraphs.length - 1];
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
      paragraphs.push([]);
      return;
    }

    const boldHere =
      isBold ||
      tag === 'b' ||
      tag === 'strong' ||
      el.style?.fontWeight === 'bold' ||
      Number(el.style?.fontWeight) >= 600;

    const isBlock = tag === 'div' || tag === 'p';
    if (isBlock && paragraphs[paragraphs.length - 1].length > 0) {
      paragraphs.push([]);
    }

    el.childNodes.forEach((child) => walk(child, boldHere));

    if (isBlock) {
      paragraphs.push([]);
    }
  };

  root.childNodes.forEach((child) => walk(child, false));

  // Trim trailing empty paragraph if created solely by block boundary
  while (paragraphs.length > 1 && paragraphs[paragraphs.length - 1].length === 0) {
    paragraphs.pop();
  }
  return paragraphs;
}

/** Convert rich HTML to plain text */
export function richHtmlToPlainText(html: string): string {
  return parseRichHtmlToParagraphs(html)
    .map((runs) => runs.map((r) => r.text).join(''))
    .join('\n');
}
