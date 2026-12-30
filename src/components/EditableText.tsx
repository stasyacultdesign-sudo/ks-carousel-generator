import React, { useEffect, useRef } from 'react';
import { escapeHtml, richHtmlToEditorHtml, sanitizeRichHtml } from '../utils/richText';

interface EditableTextProps {
  value: string;
  onChange: (next: string) => void;
  mode?: 'plain' | 'rich';
  className?: string;
  style?: React.CSSProperties;
  placeholder?: string;
  singleLine?: boolean;
  ariaLabel?: string;
  autoFocus?: boolean;
  onBlurComplete?: () => void;
}

function createSentinelBr(): HTMLBRElement {
  const br = document.createElement('br');
  br.setAttribute('data-sentinel', '1');
  return br;
}

function getNonEmptyPrevSibling(node: Node): Node | null {
  let cur = node.previousSibling;
  while (cur && cur.nodeType === Node.TEXT_NODE && !(cur.textContent || '').length) {
    cur = cur.previousSibling;
  }
  return cur;
}

function getNonEmptyNextSibling(node: Node): Node | null {
  let cur = node.nextSibling;
  while (cur && cur.nodeType === Node.TEXT_NODE && !(cur.textContent || '').length) {
    cur = cur.nextSibling;
  }
  return cur;
}

/** Remove obsolete sentinel <br> nodes once real text has been typed beside them */
function cleanupStaleSentinels(el: HTMLElement): void {
  const sentinels = el.querySelectorAll('br[data-sentinel]');
  sentinels.forEach((sentinel) => {
    const parent = sentinel.parentElement;
    if (!parent) return;
    const prev = getNonEmptyPrevSibling(sentinel);
    const next = getNonEmptyNextSibling(sentinel);
    // Keep sentinel ONLY if:
    //  1) it is the sole non-empty child of an empty <p>, OR
    //  2) it sits immediately after a real <br> at the end of a <p> (trailing soft break)
    const isSoleChild = !prev && !next;
    const isTrailingAfterBr =
      !next &&
      prev?.nodeType === Node.ELEMENT_NODE &&
      (prev as HTMLElement).tagName.toLowerCase() === 'br';
    if (!isSoleChild && !isTrailingAfterBr) {
      sentinel.remove();
    }
  });
}

/** Ensure the current selection caret lives inside a direct <p> child of el */
function ensureCaretInParagraph(el: HTMLDivElement): {
  p: HTMLParagraphElement;
  range: Range;
} | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);

  // Locate direct block child (<p> or <div>) containing range.startContainer
  let node: Node | null = range.startContainer;
  let directBlock: HTMLElement | null = null;
  while (node && node !== el) {
    if (node.parentNode === el && node.nodeType === Node.ELEMENT_NODE) {
      const tag = (node as HTMLElement).tagName.toLowerCase();
      if (tag === 'p' || tag === 'div') {
        directBlock = node as HTMLElement;
        break;
      }
    }
    node = node.parentNode;
  }

  if (directBlock) {
    if (directBlock.tagName.toLowerCase() === 'p') {
      return { p: directBlock as HTMLParagraphElement, range };
    }
    // Convert <div> -> <p> while preserving exact caret
    const startContainer = range.startContainer;
    const startOffset = range.startOffset;
    const p = document.createElement('p');
    while (directBlock.firstChild) {
      p.appendChild(directBlock.firstChild);
    }
    directBlock.replaceWith(p);
    const nextRange = document.createRange();
    if (startContainer === directBlock) {
      nextRange.setStart(p, Math.min(startOffset, p.childNodes.length));
    } else {
      nextRange.setStart(startContainer, startOffset);
    }
    nextRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(nextRange);
    return { p, range: nextRange };
  }

  // Caret is directly inside el (empty or bare text/inline nodes): wrap in a <p>
  const startContainer = range.startContainer;
  const startOffset = range.startOffset;
  const p = document.createElement('p');

  if (el.childNodes.length === 0) {
    p.appendChild(createSentinelBr());
    el.appendChild(p);
    const nextRange = document.createRange();
    nextRange.setStart(p, 0);
    nextRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(nextRange);
    return { p, range: nextRange };
  }

  while (el.firstChild) {
    p.appendChild(el.firstChild);
  }
  el.appendChild(p);

  const nextRange = document.createRange();
  if (startContainer === el) {
    nextRange.setStart(p, Math.min(startOffset, p.childNodes.length));
  } else {
    nextRange.setStart(startContainer, startOffset);
  }
  nextRange.collapse(true);
  sel.removeAllRanges();
  sel.addRange(nextRange);
  return { p, range: nextRange };
}

/** Insert a soft line break (<br>) inside the current <p> (50px line-height) */
function insertSoftBreak(el: HTMLDivElement): boolean {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return false;

  const activeRange = sel.getRangeAt(0);
  if (!activeRange.collapsed) {
    activeRange.deleteContents();
  }

  const ctx = ensureCaretInParagraph(el);
  if (!ctx) return false;
  const { p, range } = ctx;

  const afterRange = document.createRange();
  afterRange.setStart(range.endContainer, range.endOffset);
  afterRange.setEnd(p, p.childNodes.length);
  const afterFrag = afterRange.cloneContents();
  const hasRealContentAfter =
    (afterFrag.textContent || '').length > 0 ||
    Array.from(afterFrag.querySelectorAll('br')).some(
      (b) => !b.hasAttribute('data-sentinel')
    );

  const br = document.createElement('br');
  range.insertNode(br);

  // Prune empty TextNode("") left behind when range.insertNode splits at end of a text node
  while (
    br.nextSibling &&
    br.nextSibling.nodeType === Node.TEXT_NODE &&
    !(br.nextSibling.textContent || '').length
  ) {
    br.nextSibling.remove();
  }

  if (!hasRealContentAfter) {
    const nextEl = getNonEmptyNextSibling(br);
    const alreadyHasSentinel =
      nextEl?.nodeType === Node.ELEMENT_NODE &&
      (nextEl as HTMLElement).tagName.toLowerCase() === 'br';
    if (!alreadyHasSentinel) {
      br.after(createSentinelBr());
    }
  }

  const caret = document.createRange();
  caret.setStartAfter(br);
  caret.collapse(true);
  sel.removeAllRanges();
  sel.addRange(caret);
  return true;
}

/** Split current <p> cleanly into two <p> siblings (80px baseline step = 50px + 30px) */
function insertNewParagraph(el: HTMLDivElement): boolean {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return false;

  const activeRange = sel.getRangeAt(0);
  if (!activeRange.collapsed) {
    activeRange.deleteContents();
  }

  const ctx = ensureCaretInParagraph(el);
  if (!ctx) return false;
  const { p, range } = ctx;

  const tailRange = document.createRange();
  tailRange.setStart(range.endContainer, range.endOffset);
  tailRange.setEnd(p, p.childNodes.length);
  const tailFrag = tailRange.extractContents();

  const newP = document.createElement('p');
  newP.appendChild(tailFrag);

  cleanupStaleSentinels(p);
  cleanupStaleSentinels(newP);

  const pHasContent =
    (p.textContent || '').length > 0 ||
    Array.from(p.querySelectorAll('br')).some((b) => !b.hasAttribute('data-sentinel'));
  if (!pHasContent) {
    p.innerHTML = '';
    p.appendChild(createSentinelBr());
  }

  const newPHasContent =
    (newP.textContent || '').length > 0 ||
    Array.from(newP.querySelectorAll('br')).some((b) => !b.hasAttribute('data-sentinel'));
  if (!newPHasContent) {
    newP.innerHTML = '';
    newP.appendChild(createSentinelBr());
  }

  p.after(newP);

  const caret = document.createRange();
  caret.setStart(newP, 0);
  caret.collapse(true);
  sel.removeAllRanges();
  sel.addRange(caret);
  return true;
}

/**
 * Caret-safe contentEditable component supporting both plain text and
 * deterministic paragraph-aware rich text:
 *   - Enter -> new <p> paragraph (80px baseline step = 50px + 30px margin-top)
 *   - Shift+Enter -> <br> soft break inside the same <p> (50px line-height)
 *   - Bold spans (<b>) + clean Ctrl+V paste handling
 */
export const EditableText: React.FC<EditableTextProps> = ({
  value,
  onChange,
  mode = 'plain',
  className = '',
  style,
  placeholder,
  singleLine = false,
  ariaLabel,
  autoFocus = false,
  onBlurComplete,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const lastEmittedRef = useRef<string>(value);
  const lastSoftBreakAtRef = useRef(0);
  const emitChangeRef = useRef<() => void>(() => {});

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (value === lastEmittedRef.current) return;

    if (mode === 'plain') {
      if (el.innerText !== value) {
        el.innerText = value;
      }
    } else {
      const editorHtml = richHtmlToEditorHtml(value);
      if (el.innerHTML !== editorHtml) {
        el.innerHTML = editorHtml;
      }
    }
    lastEmittedRef.current = value;
  }, [value, mode]);

  // Initial hydration on mount
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (mode === 'plain') {
      el.innerText = value;
    } else {
      el.innerHTML = richHtmlToEditorHtml(value);
    }
    lastEmittedRef.current = value;
    if (autoFocus) {
      el.focus();
      const sel = window.getSelection();
      if (sel) {
        const r = document.createRange();
        r.selectNodeContents(el);
        r.collapse(false);
        sel.removeAllRanges();
        sel.addRange(r);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const emitChange = () => {
    const el = ref.current;
    if (!el) return;
    if (mode === 'plain') {
      let text = el.innerText.replace(/\r\n/g, '\n');
      if (singleLine) {
        text = text.replace(/\n+/g, ' ');
      }
      if (text === '\n') text = '';
      lastEmittedRef.current = text;
      onChange(text);
    } else {
      cleanupStaleSentinels(el);
      const cleaned = sanitizeRichHtml(el.innerHTML);
      lastEmittedRef.current = cleaned;
      onChange(cleaned);
    }
  };
  emitChangeRef.current = emitChange;

  // Native beforeinput listener:
  // - Enter (insertParagraph) is handled exclusively here (exact 1 new <p>, 80px step)
  // - Shift+Enter (insertLineBreak) is handled in keydown with a 40ms dedup guard here for mobile/IME
  useEffect(() => {
    const el = ref.current;
    if (!el || mode !== 'rich' || singleLine) return;

    const onBeforeInput = (e: InputEvent) => {
      if (e.inputType !== 'insertParagraph' && e.inputType !== 'insertLineBreak') {
        return;
      }
      e.preventDefault();

      // Suppress any follow-up beforeinput fired right after our Shift+Enter keydown handler
      if (performance.now() - lastSoftBreakAtRef.current < 40) {
        return;
      }

      const changed =
        e.inputType === 'insertLineBreak'
          ? insertSoftBreak(el)
          : insertNewParagraph(el);
      if (changed) {
        emitChangeRef.current();
      }
    };

    el.addEventListener('beforeinput', onBeforeInput);
    return () => {
      el.removeEventListener('beforeinput', onBeforeInput);
    };
  }, [mode, singleLine]);

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (mode === 'plain') {
      let text = e.clipboardData.getData('text/plain');
      if (singleLine) {
        text = text.replace(/[\r\n]+/g, ' ');
      }
      document.execCommand('insertText', false, text);
    } else {
      const html = e.clipboardData.getData('text/html');
      const plain = e.clipboardData.getData('text/plain');
      if (html) {
        const clean = sanitizeRichHtml(html);
        const singleParaMatch = clean.match(/^<p>((?:(?!<\/p>).)*)<\/p>$/i);
        if (singleParaMatch && !/<br>/i.test(singleParaMatch[1])) {
          document.execCommand('insertHTML', false, singleParaMatch[1]);
        } else {
          document.execCommand('insertHTML', false, richHtmlToEditorHtml(clean));
        }
      } else if (plain) {
        const normalized = plain.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
        if (!normalized.includes('\n')) {
          document.execCommand('insertText', false, normalized);
        } else {
          const paras = normalized
            .split('\n')
            .map((line) =>
              line ? `<p>${escapeHtml(line)}</p>` : '<p><br data-sentinel="1"></p>'
            )
            .join('');
          document.execCommand('insertHTML', false, paras);
        }
      }
    }
    emitChange();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape' && onBlurComplete) {
      e.preventDefault();
      ref.current?.blur();
      return;
    }
    if (singleLine && e.key === 'Enter') {
      e.preventDefault();
      ref.current?.blur();
      return;
    }

    if (mode === 'rich' && e.key === 'Enter') {
      if (e.shiftKey) {
        // Shift+Enter -> soft line break (<br>) inside the SAME <p> (50px line-height)
        const el = ref.current;
        if (!el) return;
        e.preventDefault();
        lastSoftBreakAtRef.current = performance.now();
        if (insertSoftBreak(el)) {
          emitChange();
        }
      }
      // Plain Enter -> handled once by native beforeinput('insertParagraph') (80px paragraph step)
      return;
    }

    if (
      mode === 'plain' &&
      (e.ctrlKey || e.metaKey) &&
      ['b', 'i', 'u'].includes(e.key.toLowerCase())
    ) {
      e.preventDefault();
    }
  };

  return (
    <div
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={ariaLabel}
      aria-multiline={!singleLine}
      data-placeholder={placeholder}
      className={`ks-editable ${className}`}
      style={style}
      onInput={emitChange}
      onBlur={() => {
        emitChange();
        onBlurComplete?.();
      }}
      onPaste={handlePaste}
      onKeyDown={handleKeyDown}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    />
  );
};
