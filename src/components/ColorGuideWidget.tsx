import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Palette, Sparkles, X } from 'lucide-react';
import {
  COLOR_HARMONY_PRESETS,
  type ColorHarmonyPreset,
} from '../constants/brandbook';
import type { UiTheme } from '../types';

interface ColorGuideWidgetProps {
  uiTheme: UiTheme;
  onApplyPreset: (preset: ColorHarmonyPreset) => void;
}

const TABS: Array<{
  id: ColorHarmonyPreset['category'];
  label: string;
  shortHint: string;
}> = [
  {
    id: 'duo',
    label: '2 кольори',
    shortHint: 'Безпрограшні чисті дуети (80% база + 20% контрастний акцент) — виглядають стильно завжди',
  },
  {
    id: 'golden',
    label: 'Золотий φ',
    shortHint: 'φ = 1.618 · золотий кут ~137.5° · 61.8% фон, 23.6% фото, 14.6% заголовок',
  },
  {
    id: 'triad',
    label: 'Тріади',
    shortHint: 'Усі 3 насичені кольори на обкладинці: 1-й фон, 2-й прямо на фото, 3-й заголовок',
  },
  {
    id: 'ks-navy',
    label: 'Синій КС',
    shortHint: 'Фірмова основа #052159 / #03122E + яскраве тонування фото + контрастний акцент',
  },
];

export const ColorGuideWidget: React.FC<ColorGuideWidgetProps> = ({
  uiTheme,
  onApplyPreset,
}) => {
  const widgetRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<ColorHarmonyPreset['category']>('duo');
  const [appliedId, setAppliedId] = useState<string | null>(null);

  const isLight = uiTheme === 'light';
  const isTrian = uiTheme === 'trian';

  // Auto-close popover the moment user clicks or focuses outside it (capture phase)
  useEffect(() => {
    if (!open) return;
    const closeIfOutside = (target: EventTarget | null) => {
      if (!widgetRef.current) return;
      if (target instanceof Node && !widgetRef.current.contains(target)) {
        setOpen(false);
      }
    };
    const onPointerDown = (e: PointerEvent) => closeIfOutside(e.target);
    const onFocusIn = (e: FocusEvent) => closeIfOutside(e.target);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('focusin', onFocusIn, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('focusin', onFocusIn, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const visiblePresets = useMemo(
    () => COLOR_HARMONY_PRESETS.filter((p) => p.category === tab),
    [tab]
  );

  const activeTabInfo = TABS.find((t) => t.id === tab) ?? TABS[0];

  const handleApply = (preset: ColorHarmonyPreset) => {
    onApplyPreset(preset);
    setAppliedId(preset.id);
    window.setTimeout(() => {
      setAppliedId((cur) => (cur === preset.id ? null : cur));
    }, 1400);
  };

  return (
    <div
      ref={widgetRef}
      className="pointer-events-auto absolute bottom-14 left-3 z-40 flex flex-col items-start sm:bottom-5 sm:left-5"
    >
      {/* Expanded Color Harmony Guide & One-Click Applier Popover */}
      {open && (
        <div
          className={`mb-3 flex max-h-[78vh] w-[min(92vw,420px)] flex-col overflow-hidden rounded-3xl shadow-2xl transition-all ${
            isLight
              ? 'bg-[#F7FAFF] text-[#03122E] shadow-[0_24px_64px_rgba(6,33,89,0.28)]'
              : isTrian
              ? 'bg-[#0C3F3B] text-[#EFFDFB] shadow-[0_26px_68px_rgba(5,32,29,0.65)]'
              : 'bg-[#06183D] text-[#F7FAFF] shadow-[0_28px_72px_rgba(0,0,0,0.75)]'
          }`}
        >
          {/* Header */}
          <div
            className={`flex items-center justify-between gap-2 px-4 py-3 sm:gap-3 sm:px-5 sm:py-3.5 ${
              isLight ? 'bg-[#FFFFFF]' : isTrian ? 'bg-[#135D57]' : 'bg-[#0A2254]'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1E8E96] text-xs text-[#F7FAFF] shadow-sm sm:h-8 sm:w-8 sm:text-sm"
                style={{ fontFamily: 'var(--font-reggae)' }}
              >
                φ
              </span>
              <div className="min-w-0">
                <h2
                  className="text-[12.5px] font-black uppercase tracking-tight sm:truncate sm:text-sm"
                  style={{ fontFamily: 'var(--font-kyiv)' }}
                >
                  Кольори · Золотий перетин
                </h2>
                <p
                  className={`truncate text-[11px] ${
                    isLight
                      ? 'text-[#5A678A]'
                      : isTrian
                      ? 'text-[#AEE3DD]'
                      : 'text-[#A6ADBF]'
                  }`}
                >
                  Готові поєднання брендбуку — клікніть, щоб застосувати
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Закрити кольоровий гайд"
              className={`shrink-0 cursor-pointer rounded-full p-2 transition-colors ${
                isLight
                  ? 'bg-[#EAF0FF] text-[#062159] hover:bg-[#8D0517] hover:text-[#F7FAFF]'
                  : isTrian
                  ? 'bg-[#0A3532] text-[#DDF7F3] hover:bg-[#8D0517] hover:text-[#F7FAFF]'
                  : 'bg-[#03122E] text-[#DEE8FF] hover:bg-[#8D0517] hover:text-[#F7FAFF]'
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Dynamic Visual Proportion Rule Card (80/20 for 2-Color Duos, 61.8/23.6/14.6 for 3-Color Harmonies) */}
          <div
            className={`space-y-2 px-5 pt-3.5 pb-2.5 ${
              isLight ? 'bg-[#EAF0FF]/55' : isTrian ? 'bg-[#0A3532]/65' : 'bg-[#03122E]/65'
            }`}
          >
            {tab === 'duo' ? (
              <>
                <div className="flex h-3 w-full overflow-hidden rounded-full shadow-inner">
                  <div
                    className="h-full bg-[#03122E]"
                    style={{ width: '78%' }}
                    title="80% — Надійна база (фон обкладинки)"
                  />
                  <div
                    className="h-full bg-[#F5B012]"
                    style={{ width: '22%' }}
                    title="20% — Яскравий контрастний акцент (заголовок, стрілка, символи)"
                  />
                </div>
                <div
                  className={`flex items-center justify-between text-[10px] leading-tight ${
                    isLight
                      ? 'text-[#062159]'
                      : isTrian
                      ? 'text-[#DDF7F3]'
                      : 'text-[#DEE8FF]'
                  }`}
                >
                  <div>
                    <span className="font-extrabold text-[#F5B012]">80%</span> · База + чистий дуотон фото
                  </div>
                  <div>
                    <span className="font-extrabold text-[#ED6B40]">20%</span> · Акцент
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex h-3 w-full overflow-hidden rounded-full shadow-inner">
                  <div
                    className="h-full bg-[#3A205D]"
                    style={{ width: '61.8%' }}
                    title="61.8% — Основний фон обкладинки (φ)"
                  />
                  <div
                    className="h-full bg-[#1BB0B9]"
                    style={{ width: '23.6%' }}
                    title="23.6% — Тонування фото та акценти слайдів (38.2% × 0.618)"
                  />
                  <div
                    className="h-full bg-[#F5B012]"
                    style={{ width: '14.6%' }}
                    title="14.6% — Заголовок, стрілка й символи (38.2% × 0.382)"
                  />
                </div>
                <div
                  className={`grid grid-cols-3 gap-1.5 text-[10px] leading-tight ${
                    isLight
                      ? 'text-[#062159]'
                      : isTrian
                      ? 'text-[#DDF7F3]'
                      : 'text-[#DEE8FF]'
                  }`}
                >
                  <div>
                    <span className="font-extrabold text-[#F5B012]">61.8%</span> · Фон
                  </div>
                  <div>
                    <span className="font-extrabold text-[#1BB0B9]">23.6%</span> · Фото й слайди
                  </div>
                  <div>
                    <span className="font-extrabold text-[#ED6B40]">14.6%</span> · Заголовок
                  </div>
                </div>
              </>
            )}

            {/* Category Tabs (4 clean tabs: 2 кольори default, Золотий φ, Тріади, Синій КС) */}
            <div
              className={`grid grid-cols-4 gap-1 rounded-xl p-1 ${
                isLight ? 'bg-[#FFFFFF]' : isTrian ? 'bg-[#0C3F3B]' : 'bg-[#06183D]'
              }`}
            >
              {TABS.map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`cursor-pointer rounded-lg px-2 py-1.5 text-[10px] font-extrabold transition ${
                      active
                        ? 'bg-[#0075B2] text-[#F7FAFF] shadow-sm'
                        : isLight
                        ? 'text-[#062159]/75 hover:bg-[#EAF0FF] hover:text-[#03122E]'
                        : isTrian
                        ? 'text-[#DDF7F3]/75 hover:bg-[#15635D] hover:text-[#EFFDFB]'
                        : 'text-[#DEE8FF]/75 hover:bg-[#0D2863] hover:text-[#F7FAFF]'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
            <p
              className={`text-[10px] leading-snug ${
                isLight
                  ? 'text-[#5A678A]'
                  : isTrian
                  ? 'text-[#AEE3DD]'
                  : 'text-[#A6ADBF]'
              }`}
            >
              {activeTabInfo.shortHint}
            </p>
          </div>

          {/* Scrollable Presets List */}
          <div className="flex-1 space-y-2 overflow-y-auto px-4 py-3">
            {visiblePresets.map((preset) => {
              const isApplied = appliedId === preset.id;
              return (
                <div
                  key={preset.id}
                  className={`flex items-center justify-between gap-2.5 rounded-2xl p-2.5 transition ${
                    isLight
                      ? 'bg-[#FFFFFF] shadow-sm hover:shadow-md'
                      : isTrian
                      ? 'bg-[#15635D]/85 hover:bg-[#15635D]'
                      : 'bg-[#0A2254]/70 hover:bg-[#0D2A66]'
                  }`}
                >
                  {/* Proportional Swatch Bar (75/25 for 2-color duos, 61.8/23.6/14.6 for 3-color harmonies) + Name */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex h-6 w-full overflow-hidden rounded-xl shadow-inner ring-1 ring-black/10">
                      {preset.secondary ? (
                        <>
                          <span
                            style={{ backgroundColor: preset.base, width: '61.8%' }}
                            title={`61.8% Фон: ${preset.base}`}
                          />
                          <span
                            style={{ backgroundColor: preset.secondary, width: '23.6%' }}
                            title={`23.6% Фото: ${preset.secondary}`}
                          />
                          <span
                            style={{ backgroundColor: preset.accent, width: '14.6%' }}
                            title={`14.6% Заголовок: ${preset.accent}`}
                          />
                        </>
                      ) : (
                        <>
                          <span
                            style={{ backgroundColor: preset.base, width: '74%' }}
                            title={`Фон (база): ${preset.base}`}
                          />
                          <span
                            style={{ backgroundColor: preset.accent, width: '26%' }}
                            title={`Акцент (заголовок і деталі): ${preset.accent}`}
                          />
                        </>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <span className="truncate text-[11px] font-bold">
                        {preset.name}
                      </span>
                      <span
                        className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                          isLight
                            ? 'bg-[#EAF0FF] text-[#062159]'
                            : isTrian
                            ? 'bg-[#0A3532] text-[#8DE97B]'
                            : 'bg-[#03122E] text-[#DEE8FF]'
                        }`}
                      >
                        {preset.harmonyBadge}
                      </span>
                    </div>
                  </div>

                  {/* One-click Apply button */}
                  <button
                    type="button"
                    onClick={() => handleApply(preset)}
                    className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl px-3 py-2 text-[11px] font-extrabold transition ${
                      isApplied
                        ? 'bg-[#006E30] text-[#F7FAFF] shadow-sm'
                        : isLight
                        ? 'bg-[#EAF0FF] text-[#062159] hover:bg-[#F5B012] hover:text-[#03122E]'
                        : isTrian
                        ? 'bg-[#0A3532] text-[#DDF7F3] hover:bg-[#8DE97B] hover:text-[#0A3532]'
                        : 'bg-[#03122E] text-[#DEE8FF] hover:bg-[#F5B012] hover:text-[#03122E]'
                    }`}
                  >
                    {isApplied ? (
                      <>
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                        Готово
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3 w-3" />
                        Взяти
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Floating Bottom-Left Trigger Pill (mirrors bottom-right HelpContactWidget) */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title="Кольоровий гайд і готові поєднання за золотим перетином"
        className={`group flex cursor-pointer items-center gap-2 rounded-full p-1.5 shadow-lg transition-all hover:scale-105 sm:gap-2.5 sm:px-4 sm:py-2.5 ${
          open
            ? 'bg-[#1E8E96] text-[#F7FAFF]'
            : isLight
            ? 'bg-[#FFFFFF] text-[#062159] hover:bg-[#1E8E96] hover:text-[#F7FAFF]'
            : isTrian
            ? 'bg-[#15635D] text-[#EFFDFB] hover:bg-[#8DE97B] hover:text-[#0A3532]'
            : 'bg-[#071A40] text-[#F7FAFF] hover:bg-[#1E8E96] hover:text-[#F7FAFF]'
        }`}
      >
        <span
          className={`flex h-7 w-7 items-center justify-center rounded-full text-sm leading-none transition ${
            open
              ? 'bg-white/20 text-[#F7FAFF]'
              : isLight
              ? 'bg-[#EAF0FF] text-[#062159] group-hover:bg-[#F5B012] group-hover:text-[#03122E]'
              : isTrian
              ? 'bg-[#0A3532] text-[#8DE97B] group-hover:bg-[#0A3532] group-hover:text-[#8DE97B]'
              : 'bg-[#03122E] text-[#DEE8FF] group-hover:bg-[#F5B012] group-hover:text-[#03122E]'
          }`}
        >
          <Palette className="h-3.5 w-3.5" />
        </span>
        <span
          className="hidden pr-1 text-xs font-black uppercase tracking-wide sm:inline"
          style={{ fontFamily: 'var(--font-kyiv)' }}
        >
          {open ? 'Закрити' : 'Кольори'}
        </span>
      </button>
    </div>
  );
};
