import React, { useEffect, useRef, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Check,
  Copy,
  Instagram,
  Mail,
  MessageCircle,
  X,
} from 'lucide-react';
import type { UiTheme } from '../types';
import { BrandbookPdfModal } from './BrandbookPdfModal';

interface HelpContactWidgetProps {
  uiTheme: UiTheme;
}

const GUIDE_STEPS = [
  {
    num: '1',
    color: '#F5B012',
    textColor: '#03122E',
    title: 'Формат і рубрика',
    desc: 'Оберіть розмір (1:1, 4:5 або 9:16) та одну з 4 фірмових рубрик КС або вільний режим «Фрістайл».',
  },
  {
    num: '2',
    color: '#0075B2',
    textColor: '#F7FAFF',
    title: 'Текст прямо на макеті',
    desc: 'Клікайте на будь-який текст для редагування або вставляйте через Ctrl+V. На внутрішніх слайдах виділяйте жирним (Ctrl+B).',
  },
  {
    num: '3',
    color: '#1E8E96',
    textColor: '#F7FAFF',
    title: 'Фото, мультифото та висічка',
    desc: 'Тисніть «+ Ще фото» під постом (пак КС або своє фото з AI-вирізкою фону). Перетягуйте мишкою, 2× клік — заміна.',
  },
  {
    num: '4',
    color: '#99338A',
    textColor: '#F7FAFF',
    title: 'Кольори, стікери та слайди',
    desc: 'Додавайте стікери Reggae One, обирайте світлі/темні відтінки факультетів, а в «Поясненнях» і «Фрістайлі» — кольорові внутрішні слайди.',
  },
  {
    num: '5',
    color: '#ED6B40',
    textColor: '#F7FAFF',
    title: 'Навігація та телефон',
    desc: 'Перемикайте слайди кнопками < >, стрілкою -> на обкладинці, бічними слайдами чи клавішами ← →. «Реальний розмір» покаже вигляд на телефоні.',
  },
  {
    num: '6',
    color: '#006E30',
    textColor: '#F7FAFF',
    title: 'Експорт у PNG та Figma',
    desc: '«Завантажити пост» збереже архів із готовими PNG для Instagram і пошаровими SVG, які легко докрутити у Figma.',
  },
];

export const HelpContactWidget: React.FC<HelpContactWidgetProps> = ({ uiTheme }) => {
  const widgetRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [brandbookOpen, setBrandbookOpen] = useState(false);
  const [copiedField, setCopiedField] = useState<'phone' | 'email' | 'instagram' | null>(null);
  const isLight = uiTheme === 'light';
  const isTrian = uiTheme === 'trian';

  // Auto-close Guide & Contact popover the instant the user interacts anywhere outside it
  // (capture phase guarantees it fires even when canvas text/photos call stopPropagation())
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

  const copyText = (field: 'phone' | 'email' | 'instagram', text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedField(field);
    window.setTimeout(() => setCopiedField(null), 1600);
  };

  return (
    <div
      ref={widgetRef}
      className="fixed bottom-14 right-3 z-40 flex flex-col items-end sm:bottom-5 sm:right-5"
    >
      {/* Expanded Guide & Contact Popover */}
      {open && (
        <div
          className={`mb-3 flex max-h-[80vh] w-[min(92vw,400px)] flex-col overflow-hidden rounded-3xl shadow-2xl transition-all ${
            isLight
              ? 'bg-[#F7FAFF] text-[#03122E] shadow-[0_24px_64px_rgba(6,33,89,0.28)]'
              : isTrian
              ? 'bg-[#0C3F3B] text-[#EFFDFB] shadow-[0_26px_68px_rgba(5,32,29,0.65)]'
              : 'bg-[#06183D] text-[#F7FAFF] shadow-[0_28px_72px_rgba(0,0,0,0.75)]'
          }`}
        >
          {/* Header */}
          <div
            className={`flex items-center justify-between px-5 py-4 ${
              isLight ? 'bg-[#FFFFFF]' : isTrian ? 'bg-[#135D57]' : 'bg-[#0A2254]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5B012] text-sm text-[#03122E] shadow-sm"
                style={{ fontFamily: 'var(--font-reggae)' }}
              >
                ?!
              </span>
              <div>
                <h2
                  className="text-sm font-black uppercase tracking-tight"
                  style={{ fontFamily: 'var(--font-kyiv)' }}
                >
                  Гайд та зв&apos;язок
                </h2>
                <p
                  className={`text-[11px] ${
                    isLight ? 'text-[#5A678A]' : 'text-[#A6ADBF]'
                  }`}
                >
                  Швидка інструкція з генератора КС НаУКМА
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Закрити"
              className={`rounded-full p-2 transition ${
                isLight
                  ? 'bg-[#EAF0FF] text-[#062159] hover:bg-[#8D0517] hover:text-[#F7FAFF]'
                  : 'bg-[#03122E] text-[#DEE8FF] hover:bg-[#8D0517] hover:text-[#F7FAFF]'
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Scrollable Guide Body */}
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            {/* Featured Brandbook PDF Button (neutral by default, lights up on hover) */}
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setBrandbookOpen(true);
              }}
              className={`group flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition hover:scale-[1.01] hover:bg-[#0075B2] hover:text-[#F7FAFF] hover:shadow-md ${
                isLight
                  ? 'bg-[#FFFFFF] text-[#03122E] shadow-sm'
                  : isTrian
                  ? 'bg-[#15635D] text-[#EFFDFB] shadow-sm'
                  : 'bg-[#03122E]/85 text-[#F7FAFF]'
              }`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition group-hover:bg-white/15 ${
                    isLight
                      ? 'bg-[#EAF0FF] text-[#0075B2] group-hover:text-[#F5B012]'
                      : isTrian
                      ? 'bg-[#0A3532] text-[#8DE97B] group-hover:text-[#F5B012]'
                      : 'bg-[#071A40] text-[#F5B012]'
                  }`}
                >
                  <BookMarked className="h-5 w-5" />
                </span>
                <div>
                  <div
                    className="text-xs font-black uppercase tracking-wide"
                    style={{ fontFamily: 'var(--font-kyiv)' }}
                  >
                    Брендбук КС НаУКМА
                  </div>
                  <div className="text-[11px] opacity-80">
                    Відкрити PDF-керівництво прямо на сайті
                  </div>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold transition group-hover:bg-[#F5B012] group-hover:text-[#03122E] ${
                  isLight
                    ? 'bg-[#EAF0FF] text-[#062159]'
                    : isTrian
                    ? 'bg-[#0A3532] text-[#DDF7F3]'
                    : 'bg-[#071A40] text-[#DEE8FF]'
                }`}
              >
                PDF
              </span>
            </button>

            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5 text-[#0075B2]" />
                <span
                  className={`text-[11px] font-extrabold uppercase tracking-[0.1em] ${
                    isLight ? 'text-[#062159]/70' : 'text-[#DEE8FF]/75'
                  }`}
                >
                  Як користуватися
                </span>
              </div>

              <div className="space-y-2">
                {GUIDE_STEPS.map((step) => (
                  <div
                    key={step.num}
                    className={`flex items-start gap-2.5 rounded-2xl p-2.5 ${
                      isLight
                        ? 'bg-[#FFFFFF] shadow-sm'
                        : isTrian
                        ? 'bg-[#15635D]'
                        : 'bg-[#03122E]/75'
                    }`}
                  >
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs shadow-sm"
                      style={{
                        backgroundColor: step.color,
                        color: step.textColor,
                        fontFamily: 'var(--font-reggae)',
                      }}
                    >
                      {step.num}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold leading-tight">
                        {step.title}
                      </div>
                      <p
                        className={`mt-0.5 text-[11px] leading-snug ${
                          isLight ? 'text-[#4B587A]' : 'text-[#BDD0F5]/85'
                        }`}
                      >
                        {step.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Direct Author Contact */}
            <div className="space-y-2 pt-1">
              <span
                className={`block text-[11px] font-extrabold uppercase tracking-[0.1em] ${
                  isLight ? 'text-[#062159]/70' : 'text-[#DEE8FF]/75'
                }`}
              >
                Є питання або ідеї? Напишіть мені
              </span>

              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <a
                    href="https://www.instagram.com/stasya.cult/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`flex flex-1 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold shadow-sm transition hover:bg-[#99338A] hover:text-[#F7FAFF] ${
                      isLight
                        ? 'bg-[#FFFFFF] text-[#03122E]'
                        : isTrian
                        ? 'bg-[#15635D] text-[#EFFDFB]'
                        : 'bg-[#03122E] text-[#F7FAFF]'
                    }`}
                  >
                    <Instagram className="h-4 w-4 shrink-0" />
                    <div className="min-w-0 leading-tight">
                      <div>Instagram</div>
                      <div className="truncate font-mono text-[11px] opacity-85">
                        @stasya.cult
                      </div>
                    </div>
                  </a>
                  <button
                    type="button"
                    onClick={() => copyText('instagram', '@stasya.cult')}
                    title="Скопіювати Instagram"
                    aria-label="Скопіювати Instagram"
                    className={`cursor-pointer rounded-xl p-3 transition ${
                      isLight
                        ? 'bg-[#FFFFFF] text-[#062159] shadow-sm hover:bg-[#EAF0FF]'
                        : isTrian
                        ? 'bg-[#15635D] text-[#DDF7F3] hover:bg-[#1E8E96] hover:text-[#F7FAFF]'
                        : 'bg-[#03122E] text-[#DEE8FF] hover:bg-[#0D2863]'
                    }`}
                  >
                    {copiedField === 'instagram' ? (
                      <Check className="h-4 w-4 text-[#006E30]" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <a
                    href="https://wa.me/380956993024"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`flex flex-1 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold shadow-sm transition hover:bg-[#006E30] hover:text-[#F7FAFF] ${
                      isLight
                        ? 'bg-[#FFFFFF] text-[#03122E]'
                        : isTrian
                        ? 'bg-[#15635D] text-[#EFFDFB]'
                        : 'bg-[#03122E] text-[#F7FAFF]'
                    }`}
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" />
                    <div className="min-w-0 leading-tight">
                      <div>WhatsApp</div>
                      <div className="font-mono text-[11px] opacity-85">095 699 3024</div>
                    </div>
                  </a>
                  <button
                    type="button"
                    onClick={() => copyText('phone', '095 699 3024')}
                    title="Скопіювати номер"
                    aria-label="Скопіювати номер телефону"
                    className={`cursor-pointer rounded-xl p-3 transition ${
                      isLight
                        ? 'bg-[#FFFFFF] text-[#062159] shadow-sm hover:bg-[#EAF0FF]'
                        : isTrian
                        ? 'bg-[#15635D] text-[#DDF7F3] hover:bg-[#1E8E96] hover:text-[#F7FAFF]'
                        : 'bg-[#03122E] text-[#DEE8FF] hover:bg-[#0D2863]'
                    }`}
                  >
                    {copiedField === 'phone' ? (
                      <Check className="h-4 w-4 text-[#006E30]" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <a
                    href="mailto:sl.lytvynenko@ukma.edu.ua?subject=%D0%93%D0%B5%D0%BD%D0%B5%D1%80%D0%B0%D1%82%D0%BE%D1%80%20%D0%BF%D0%BE%D1%81%D1%82%D1%96%D0%B2%20%D0%9A%D0%A1%20%D0%9D%D0%B0%D0%A3%D0%9A%D0%9C%D0%90"
                    className={`flex flex-1 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold shadow-sm transition hover:bg-[#0075B2] hover:text-[#F7FAFF] ${
                      isLight
                        ? 'bg-[#FFFFFF] text-[#03122E]'
                        : isTrian
                        ? 'bg-[#15635D] text-[#EFFDFB]'
                        : 'bg-[#03122E] text-[#F7FAFF]'
                    }`}
                  >
                    <Mail className="h-4 w-4 shrink-0" />
                    <div className="min-w-0 leading-tight">
                      <div>Пошта</div>
                      <div className="truncate font-mono text-[11px] opacity-85">
                        sl.lytvynenko@ukma.edu.ua
                      </div>
                    </div>
                  </a>
                  <button
                    type="button"
                    onClick={() => copyText('email', 'sl.lytvynenko@ukma.edu.ua')}
                    title="Скопіювати пошту"
                    aria-label="Скопіювати пошту"
                    className={`cursor-pointer rounded-xl p-3 transition ${
                      isLight
                        ? 'bg-[#FFFFFF] text-[#062159] shadow-sm hover:bg-[#EAF0FF]'
                        : isTrian
                        ? 'bg-[#15635D] text-[#DDF7F3] hover:bg-[#1E8E96] hover:text-[#F7FAFF]'
                        : 'bg-[#03122E] text-[#DEE8FF] hover:bg-[#0D2863]'
                    }`}
                  >
                    {copiedField === 'email' ? (
                      <Check className="h-4 w-4 text-[#006E30]" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Bottom-Right Accent Font Trigger Button (compact circle on mobile, full pill on sm+) */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Гайд користування, брендбук та контакти автора"
        className={`group flex cursor-pointer items-center gap-2 rounded-full p-1.5 shadow-lg transition-all hover:scale-105 sm:gap-2.5 sm:px-4 sm:py-2.5 ${
          open
            ? 'bg-[#8D0517] text-[#F7FAFF]'
            : isLight
            ? 'bg-[#FFFFFF] text-[#062159] hover:bg-[#062159] hover:text-[#F7FAFF]'
            : isTrian
            ? 'bg-[#15635D] text-[#EFFDFB] hover:bg-[#8DE97B] hover:text-[#0A3532]'
            : 'bg-[#071A40] text-[#F7FAFF] hover:bg-[#F5B012] hover:text-[#03122E]'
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
              : 'bg-[#03122E] text-[#DEE8FF] group-hover:bg-[#03122E] group-hover:text-[#F5B012]'
          }`}
          style={{ fontFamily: 'var(--font-reggae)' }}
        >
          {open ? '×' : '?!'}
        </span>
        <span
          className="hidden pr-1 text-xs font-black uppercase tracking-wide sm:inline"
          style={{ fontFamily: 'var(--font-kyiv)' }}
        >
          {open ? 'Закрити' : "Гайд · Зв'язок"}
        </span>
      </button>

      {/* In-Site Canvas Brandbook PDF Overlay Modal */}
      <BrandbookPdfModal
        isOpen={brandbookOpen}
        uiTheme={uiTheme}
        onClose={() => setBrandbookOpen(false)}
      />
    </div>
  );
};
