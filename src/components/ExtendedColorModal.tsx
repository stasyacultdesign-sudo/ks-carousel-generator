import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Check, Palette, X } from 'lucide-react';
import {
  BRANDBOOK_EXTENDED_FACULTY_ROWS,
  BRANDBOOK_EXTENDED_KS_ROWS,
  isBrandbookHex,
  isDarkPhotoColorHex,
  isLightHex,
} from '../constants/brandbook';
import type { UiTheme } from '../types';

interface ExtendedColorModalProps {
  isOpen: boolean;
  title: string;
  selectedHex: string;
  mode?: 'standard' | 'photo';
  uiTheme: UiTheme;
  onSelectHex: (hex: string) => void;
  onClose: () => void;
}

const RAINBOW_BG =
  'conic-gradient(from 0deg, #ED6B40, #F5B012, #006E30, #1E8E96, #0075B2, #4D2178, #99338A, #8D0517, #ED6B40)';

function toSafeHexInput(hex: string): string {
  const clean = (hex || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
    return (
      '#' +
      clean
        .slice(1)
        .split('')
        .map((c) => c + c)
        .join('')
        .toLowerCase()
    );
  }
  return '#0d52bf';
}

export const ExtendedColorModal: React.FC<ExtendedColorModalProps> = ({
  isOpen,
  title,
  selectedHex,
  mode = 'standard',
  uiTheme,
  onSelectHex,
  onClose,
}) => {
  const [customWindowOpen, setCustomWindowOpen] = useState(false);
  const [draftCustomHex, setDraftCustomHex] = useState(selectedHex.toUpperCase());

  const isLight = uiTheme === 'light';
  const isTrian = uiTheme === 'trian';

  useEffect(() => {
    if (isOpen) {
      setDraftCustomHex(selectedHex.toUpperCase());
      setCustomWindowOpen(false);
    }
  }, [isOpen, selectedHex]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (customWindowOpen) {
          setCustomWindowOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, customWindowOpen, onClose]);

  if (!isOpen) return null;

  const isOffBrand = !isBrandbookHex(selectedHex);
  const normalizedSelected = selectedHex.toLowerCase();

  const surfaceCls = isLight
    ? 'bg-[#F7FAFF] text-[#03122E]'
    : isTrian
    ? 'bg-[#0C3F3B] text-[#EFFDFB]'
    : 'bg-[#06183D] text-[#F7FAFF]';
  const headerCls = isLight
    ? 'bg-[#FFFFFF]'
    : isTrian
    ? 'bg-[#135D57]'
    : 'bg-[#0A2254]';
  const mutedCls = isLight
    ? 'text-[#5A678A]'
    : isTrian
    ? 'text-[#AEE3DD]'
    : 'text-[#A6ADBF]';
  const neutralBtnCls = isLight
    ? 'bg-[#EAF0FF] text-[#062159]'
    : isTrian
    ? 'bg-[#15635D] text-[#EFFDFB]'
    : 'bg-[#0A2254] text-[#DEE8FF]';

  const handleApplyBrandbookColor = (hex: string) => {
    onSelectHex(hex.toUpperCase());
    onClose();
  };

  const handleApplyCustomColor = () => {
    const clean = draftCustomHex.trim();
    const formatted = clean.startsWith('#') ? clean : `#${clean}`;
    if (/^#[0-9a-fA-F]{6}$/.test(formatted)) {
      onSelectHex(formatted.toUpperCase());
      setCustomWindowOpen(false);
      onClose();
    }
  };

  return createPortal(
    <div
      className={`fixed inset-0 z-[75] flex items-center justify-center p-3 backdrop-blur-sm sm:p-5 ${
        isTrian ? 'bg-[#082B28]/70' : 'bg-[#03122E]/65'
      }`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="extended-color-modal-title"
        className={`relative flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-3xl shadow-2xl ${surfaceCls}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`flex items-center justify-between gap-3 px-5 py-3.5 ${headerCls}`}>
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl shadow-sm"
              style={{ background: RAINBOW_BG }}
            >
              <Palette className="h-4.5 w-4.5 text-[#FFFFFF] drop-shadow" />
            </span>
            <div className="min-w-0">
              <h2
                id="extended-color-modal-title"
                className="truncate text-sm font-black uppercase tracking-tight"
                style={{ fontFamily: 'var(--font-kyiv)' }}
              >
                Додаткові кольори
              </h2>
              <p className={`truncate text-[11px] ${mutedCls}`}>
                {title} · <span className="font-mono">{selectedHex.toUpperCase()}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className={`shrink-0 cursor-pointer rounded-full p-2 transition-colors hover:bg-[#8D0517] hover:text-[#F7FAFF] ${neutralBtnCls}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Brandbook Matrix Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Top Grid: 8 Faculties × 5 Tonal Steps + LAS (exact brandbook layout) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className={`text-[11px] font-bold uppercase tracking-wider ${mutedCls}`}>
                Відтінки факультетів
              </span>
              <span className={`text-[10px] ${mutedCls}`}>Брендбук КС НаУКМА</span>
            </div>

            <div className="space-y-0">
              {BRANDBOOK_EXTENDED_FACULTY_ROWS.map((row, rIdx) => {
                const isFirst = rIdx === 0;
                const isLastMain = rIdx === 7;
                const isLasRow = rIdx === 8;
                return (
                  <div key={row.short} className="grid grid-cols-[44px_1fr] items-center gap-2">
                    <span className={`text-right text-[10px] font-bold ${mutedCls}`}>
                      {row.short}
                    </span>
                    <div className="grid grid-cols-5">
                      {row.colors.map((hex, cIdx) => {
                        if (!hex) {
                          return <div key={`empty-${cIdx}`} className="h-8" />;
                        }
                        const isSel = hex.toLowerCase() === normalizedSelected;
                        const darkCheck = isLightHex(hex);
                        const cornerCls = [
                          isFirst && cIdx === 0 ? 'rounded-tl-xl' : '',
                          isFirst && cIdx === 4 ? 'rounded-tr-xl' : '',
                          isLastMain && cIdx === 0 ? 'rounded-bl-xl' : '',
                          isLasRow && cIdx === 4 ? 'rounded-b-xl' : '',
                        ]
                          .filter(Boolean)
                          .join(' ');
                        return (
                          <button
                            key={hex}
                            type="button"
                            title={`${row.short} — ${row.name} (${hex})`}
                            aria-label={`${row.short} ${hex}`}
                            onClick={() => handleApplyBrandbookColor(hex)}
                            style={{ backgroundColor: hex }}
                            className={`relative flex h-8 w-full cursor-pointer items-center justify-center transition-transform hover:z-10 hover:scale-105 hover:shadow-md ${cornerCls} ${
                              isSel ? 'z-20 ring-2 ring-[#F5B012] ring-inset' : ''
                            }`}
                          >
                            {isSel && (
                              <Check
                                className={`h-3.5 w-3.5 stroke-[3] ${
                                  darkCheck ? 'text-[#03122E]' : 'text-[#FFFFFF]'
                                }`}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Grid: Institutional KS 4×6 Matrix (exact brandbook layout) */}
          <div className="space-y-1.5">
            <span className={`block text-[11px] font-bold uppercase tracking-wider ${mutedCls}`}>
              Основна та додаткова палітра КС
            </span>
            <div className="overflow-hidden rounded-xl shadow-sm ring-1 ring-black/10">
              {BRANDBOOK_EXTENDED_KS_ROWS.map((row) => (
                <div key={row.label} className="grid grid-cols-6">
                  {row.colors.map((hex) => {
                    const isSel = hex.toLowerCase() === normalizedSelected;
                    const darkCheck = isLightHex(hex);
                    return (
                      <button
                        key={hex}
                        type="button"
                        title={`${row.label} (${hex})`}
                        aria-label={`${row.label} ${hex}`}
                        onClick={() => handleApplyBrandbookColor(hex)}
                        style={{ backgroundColor: hex }}
                        className={`relative flex h-9 w-full cursor-pointer items-center justify-center transition-transform hover:z-10 hover:scale-105 hover:shadow-md ${
                          isSel ? 'z-20 ring-2 ring-[#F5B012] ring-inset' : ''
                        }`}
                      >
                        {isSel && (
                          <Check
                            className={`h-3.5 w-3.5 stroke-[3] ${
                              darkCheck ? 'text-[#03122E]' : 'text-[#FFFFFF]'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {mode === 'photo' && (
            <p className={`text-[11px] leading-snug ${mutedCls}`}>
              Світлі відтінки замінюють білу частину фото, а темні — автоматично перефарбовують тіні (світла частина стає синьою).
            </p>
          )}
        </div>

        {/* Footer: Trigger for nested Custom Off-Brand Color Window */}
        <div
          className={`flex items-center justify-between gap-2 px-5 py-3.5 ${headerCls}`}
        >
          <button
            type="button"
            onClick={() => setCustomWindowOpen(true)}
            className={`flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 text-left text-xs font-bold transition-colors hover:bg-[#ED6B40] hover:text-[#F7FAFF] ${neutralBtnCls}`}
          >
            <span className="flex items-center gap-2.5">
              <span
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full shadow-sm"
                style={{
                  background: isOffBrand ? selectedHex : RAINBOW_BG,
                }}
              />
              <span>Обрати свій довільний колір</span>
            </span>
            <span className="rounded-full bg-[#F5B012]/20 px-2 py-0.5 text-[10px] font-extrabold text-[#F5B012]">
              Поза брендбуком
            </span>
          </button>
        </div>

        {/* Nested Sub-Window: Custom Off-Brand Color Picker with Brandbook Warning */}
        {customWindowOpen && (
          <div
            className="absolute inset-0 z-30 flex items-center justify-center bg-[#03122E]/70 p-4 backdrop-blur-[2px]"
            onClick={() => setCustomWindowOpen(false)}
          >
            <div
              className={`w-full max-w-sm space-y-4 rounded-3xl p-5 shadow-2xl ${surfaceCls}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3
                  className="text-sm font-black uppercase tracking-tight"
                  style={{ fontFamily: 'var(--font-kyiv)' }}
                >
                  Свій колір
                </h3>
                <button
                  type="button"
                  onClick={() => setCustomWindowOpen(false)}
                  aria-label="Закрити вікно свого кольору"
                  className={`cursor-pointer rounded-full p-1.5 transition-colors hover:bg-[#8D0517] hover:text-[#F7FAFF] ${neutralBtnCls}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Mandatory Brandbook Warning */}
              <div
                className={`flex items-start gap-2.5 rounded-2xl p-3 text-xs leading-snug ${
                  isLight
                    ? 'bg-[#FAF0D9] text-[#6C141A]'
                    : 'bg-[#F5B012]/15 text-[#F7E0B2]'
                }`}
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#ED6B40]" />
                <div>
                  <strong className="font-extrabold">Увага: це не по брендбуку.</strong>{' '}
                  Довільний колір не входить до офіційної палітри Конгрегації Студентів НаУКМА — використовуйте його лише за потреби.
                </div>
              </div>

              {/* Full-spectrum color input + HEX text input */}
              <div className="flex items-center gap-3">
                <label
                  className="relative flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-2xl shadow-md ring-2 ring-white/20"
                  style={{ backgroundColor: toSafeHexInput(draftCustomHex) }}
                  title="Відкрити повний вибір кольору"
                >
                  <input
                    type="color"
                    aria-label="Повний вибір довільного кольору"
                    value={toSafeHexInput(draftCustomHex)}
                    onChange={(e) => setDraftCustomHex(e.target.value.toUpperCase())}
                    className="h-20 w-20 cursor-pointer border-0 bg-transparent p-0 opacity-0"
                  />
                </label>

                <div className="min-w-0 flex-1 space-y-1">
                  <span className={`block text-[10px] font-bold uppercase ${mutedCls}`}>
                    HEX-код кольору
                  </span>
                  <input
                    type="text"
                    value={draftCustomHex}
                    maxLength={7}
                    onChange={(e) => setDraftCustomHex(e.target.value.toUpperCase())}
                    placeholder="#0D52BF"
                    className={`w-full rounded-xl px-3 py-2 font-mono text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#F5B012] ${
                      isLight
                        ? 'bg-[#FFFFFF] text-[#03122E] ring-1 ring-[#062159]/15'
                        : isTrian
                        ? 'bg-[#0A3532] text-[#EFFDFB]'
                        : 'bg-[#03122E] text-[#F7FAFF]'
                    }`}
                  />
                </div>
              </div>

              {mode === 'photo' && isDarkPhotoColorHex(draftCustomHex) && (
                <p
                  className={`text-[11px] font-medium ${
                    isLight
                      ? 'text-[#0075B2]'
                      : isTrian
                      ? 'text-[#8DE97B]'
                      : 'text-[#8BB9FF]'
                  }`}
                >
                  Обрано темний колір: тіні фото зафарбуються ним, а світла частина стане синьою.
                </p>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setCustomWindowOpen(false)}
                  className={`flex-1 cursor-pointer rounded-xl py-2 text-xs font-bold transition-colors hover:bg-[#062159] hover:text-[#F7FAFF] ${neutralBtnCls}`}
                >
                  Назад до палітри
                </button>
                <button
                  type="button"
                  onClick={handleApplyCustomColor}
                  disabled={!/^#?[0-9a-fA-F]{6}$/.test(draftCustomHex.trim())}
                  className="flex-1 cursor-pointer rounded-xl bg-[#ED6B40] py-2 text-xs font-extrabold text-[#F7FAFF] shadow-sm transition-colors hover:bg-[#8D0517] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Застосувати
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
