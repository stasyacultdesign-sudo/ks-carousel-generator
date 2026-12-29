import React, { useEffect, useRef } from 'react';
import { sanitizeRichHtml } from '../utils/richText';

interface EditableTextProps {
  value: string;
  onChange: (next: string) => void;
  mode?: 'plain' | 'rich';
  className?: string;
  style?: React.CSSProperties;
  placeholder?: string;
  singleLine?: boolean;
  ariaLabel?: string;
}

/**
 * Caret-safe contentEditable component supporting both plain text and
 * sanitized rich text (<b> + <br>) with clean Ctrl+V paste handling.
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
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const lastEmittedRef = useRef<string>(value);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (value === lastEmittedRef.current) return;

    if (mode === 'plain') {
      if (el.innerText !== value) {
        el.innerText = value;
      }
    } else {
      if (el.innerHTML !== value) {
        el.innerHTML = value;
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
      el.innerHTML = value;
    }
    lastEmittedRef.current = value;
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
      // Browser often leaves a single trailing \n in empty contentEditable
      if (text === '\n') text = '';
      lastEmittedRef.current = text;
      onChange(text);
    } else {
      const cleaned = sanitizeRichHtml(el.innerHTML);
      lastEmittedRef.current = cleaned;
      onChange(cleaned);
    }
  };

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
        document.execCommand('insertHTML', false, clean);
      } else {
        document.execCommand('insertText', false, plain);
      }
    }
    emitChange();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (singleLine && e.key === 'Enter') {
      e.preventDefault();
      ref.current?.blur();
      return;
    }
    if (mode === 'plain' && (e.ctrlKey || e.metaKey) && ['b', 'i', 'u'].includes(e.key.toLowerCase())) {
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
      onBlur={emitChange}
      onPaste={handlePaste}
      onKeyDown={handleKeyDown}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    />
  );
};
