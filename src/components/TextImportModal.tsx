import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileText,
  Link2,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import type { CarouselProject, UiTheme } from '../types';
import {
  fetchGoogleDocText,
  parseCarouselText,
  serializeCarouselToText,
  type ParsedCarouselText,
} from '../utils/carouselTextParser';
import { formatSlidesCount } from '../utils/publicUrl';

interface TextImportModalProps {
  isOpen: boolean;
  project: CarouselProject;
  uiTheme: UiTheme;
  resetKey?: number;
  onClose: () => void;
  onApplyParsed: (parsed: ParsedCarouselText) => void;
}

const EXAMPLE_TEMPLATE = `тайтл: КС тепер в Instagram

слайд 2 без підзаголовка
Більшість могилянців і гадки не мають, що відбувається в студентському самоврядуванні. Ми вважаємо, що це неправильно – **і вирішили виправити це.**

слайд 3 Підзаголовок: Нумо знайомитися!
Ми – Конгрегація студентів (КС), вищий представницький орган студентського самоврядування Могилянки.`;

export const TextImportModal: React.FC<TextImportModalProps> = ({
  isOpen,
  project,
  uiTheme,
  resetKey = 0,
  onClose,
  onApplyParsed,
}) => {
  const [docUrl, setDocUrl] = useState('');
  const [rawText, setRawText] = useState('');
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loadedDocId, setLoadedDocId] = useState<string | null>(null);
  const [copiedCurrent, setCopiedCurrent] = useState(false);

  const isLight = uiTheme === 'light';
  const isTrian = uiTheme === 'trian';

  useEffect(() => {
    if (resetKey === 0) return;
    setDocUrl('');
    setRawText('');
    setErrorMsg(null);
    setLoadedDocId(null);
    setCopiedCurrent(false);
  }, [resetKey]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose]);

  const parsed = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseCarouselText(rawText);
  }, [rawText]);

  const totalDetectedSlides = parsed
    ? (parsed.coverHeadline ? 1 : 0) + parsed.innerSlides.length
    : 0;

  if (!isOpen) return null;

  const handleFetchGoogleDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docUrl.trim()) return;
    setErrorMsg(null);
    setLoadingDoc(true);
    try {
      const { text, docId } = await fetchGoogleDocText(docUrl);
      setRawText(text);
      setLoadedDocId(docId);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Не вдалося завантажити документ'
      );
    } finally {
      setLoadingDoc(false);
    }
  };

  const handleLoadCurrentCarousel = () => {
    setErrorMsg(null);
    setLoadedDocId(null);
    setRawText(serializeCarouselToText(project));
  };

  const handleCopyCurrentText = () => {
    const text = rawText.trim() || serializeCarouselToText(project);
    navigator.clipboard?.writeText(text);
    setCopiedCurrent(true);
    window.setTimeout(() => setCopiedCurrent(false), 1800);
  };

  const handleDownloadTxt = () => {
    const text = rawText.trim() || serializeCarouselToText(project);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ks-carousel-text.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleApply = () => {
    if (!parsed || totalDetectedSlides === 0) return;
    onApplyParsed(parsed);
    onClose();
  };

  const cardBg = isLight
    ? 'bg-[#FFFFFF] shadow-sm'
    : isTrian
    ? 'bg-[#15635D] shadow-sm'
    : 'bg-[#071A40]';
  const inputBg = isLight
    ? 'bg-[#EAF0FF] text-[#03122E] placeholder-[#5A678A]'
    : isTrian
    ? 'bg-[#0A3532] text-[#EFFDFB] placeholder-[#AEE3DD]/75'
    : 'bg-[#03122E] text-[#F7FAFF] placeholder-[#70738B]';
  const mutedText = isLight
    ? 'text-[#5A678A]'
    : isTrian
    ? 'text-[#AEE3DD]'
    : 'text-[#A6ADBF]';
  const neutralActionBtn = isLight
    ? 'bg-[#EAF0FF] text-[#062159]'
    : isTrian
    ? 'bg-[#0A3532] text-[#DDF7F3]'
    : 'bg-[#03122E] text-[#DEE8FF]';

  return (
    <div
      className={`fixed inset-0 z-[60] flex items-center justify-center p-4 backdrop-blur-sm ${
        isTrian ? 'bg-[#082B28]/75' : 'bg-[#03122E]/70'
      }`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="text-import-modal-title"
        className={`flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl shadow-2xl ${
          isLight
            ? 'bg-[#F2F5FF] text-[#03122E]'
            : isTrian
            ? 'bg-[#0C3F3B] text-[#EFFDFB]'
            : 'bg-[#03122E] text-[#F7FAFF]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4 ${
            isLight ? 'bg-[#FFFFFF]' : isTrian ? 'bg-[#135D57]' : 'bg-[#062159]/60'
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0075B2] text-[#F7FAFF] shadow-sm">
              <FileText className="h-5 w-5 shrink-0" />
            </span>
            <div className="min-w-0">
              <h2
                id="text-import-modal-title"
                className="text-sm font-black uppercase tracking-tight sm:text-base"
                style={{ fontFamily: 'var(--font-kyiv)' }}
              >
                Текст та Google Docs
              </h2>
              <p className={`text-[11px] sm:text-xs ${mutedText}`}>
                Підтягуйте тексти прямо з Google Документа на слайди або експортуйте текст каруселі
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className={`shrink-0 cursor-pointer rounded-full p-2 transition-colors ${
              isLight
                ? 'bg-[#EAF0FF] text-[#062159] hover:bg-[#8D0517] hover:text-[#F7FAFF]'
                : 'bg-[#03122E] text-[#DEE8FF] hover:bg-[#8D0517] hover:text-[#F7FAFF]'
            }`}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {/* Google Docs Link Fetch Bar */}
          <form
            onSubmit={handleFetchGoogleDoc}
            className={`space-y-2.5 rounded-2xl p-3.5 sm:p-4 ${cardBg}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-extrabold">
                <Link2 className="h-4 w-4 shrink-0 text-[#0075B2]" />
                Завантажити з Google Документа (посилання)
              </span>
              {loadedDocId && (
                <span className="rounded-full bg-[#006E30]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#006E30]">
                  Завантажено з Google Docs
                </span>
              )}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={docUrl}
                onChange={(e) => setDocUrl(e.target.value)}
                placeholder="https://docs.google.com/document/d/.../edit"
                className={`min-w-0 flex-1 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#0075B2] ${inputBg}`}
              />
              <button
                type="submit"
                disabled={loadingDoc || !docUrl.trim()}
                className={`inline-flex min-h-[40px] w-full shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-extrabold transition-colors hover:bg-[#0075B2] hover:text-[#F7FAFF] hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-55 sm:w-auto ${neutralActionBtn}`}
              >
                {loadingDoc ? (
                  <span key="loading" className="inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                    <span>Завантаження...</span>
                  </span>
                ) : (
                  <span key="idle" className="inline-flex items-center gap-2">
                    <Sparkles className="h-4 w-4 shrink-0" />
                    <span>Підтягнути з Docs</span>
                  </span>
                )}
              </button>
            </div>

            <p className={`text-[11px] ${mutedText}`}>
              Документ має бути відкритий за посиланням («Усі, хто має посилання — Можуть переглядати»). Жирні виділення з Google Docs переносяться автоматично.
            </p>

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl bg-[#8D0517] px-3.5 py-2.5 text-xs font-semibold text-[#F7FAFF]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F5B012]" />
                <span>{errorMsg}</span>
              </div>
            )}
          </form>

          {/* Two-column Editor + Live Slide Preview */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Left: Text Editor / Export */}
            <div className={`flex flex-col space-y-2.5 rounded-2xl p-4 ${cardBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold">
                  Текст каруселі
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleLoadCurrentCarousel}
                    className={`cursor-pointer rounded-full px-2.5 py-1 text-[10px] font-bold transition hover:bg-[#1E8E96] hover:text-[#F7FAFF] ${neutralActionBtn}`}
                  >
                    З поточної каруселі
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyCurrentText}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition hover:bg-[#4D2178] hover:text-[#F7FAFF] ${neutralActionBtn}`}
                  >
                    {copiedCurrent ? (
                      <>
                        <Check className="h-3 w-3" />
                        Скопійовано
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Копіювати
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadTxt}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition hover:bg-[#99338A] hover:text-[#F7FAFF] ${neutralActionBtn}`}
                  >
                    <Download className="h-3 w-3" />
                    .TXT
                  </button>
                </div>
              </div>

              <textarea
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                rows={13}
                placeholder={EXAMPLE_TEMPLATE}
                className={`min-h-[260px] w-full flex-1 resize-none rounded-xl p-3 font-mono text-[11px] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0075B2] ${inputBg}`}
              />

              <p className={`text-[10px] leading-relaxed ${mutedText}`}>
                Підтримувані мітки: <b>тайтл:</b>, <b>слайд 2 без підзаголовка</b>,{' '}
                <b>слайд 3 Підзаголовок: ...</b>, <b>**жирний**</b>, нумеровані (1. 2.) та марковані (- ) списки, розділювач <b>---</b>.
              </p>
            </div>

            {/* Right: Live Parsed Slides Preview */}
            <div className={`flex flex-col space-y-2.5 rounded-2xl p-4 ${cardBg}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold">
                  Попередній перегляд слайдів
                </span>
                {parsed && (
                  <span className="rounded-full bg-[#006E30] px-2.5 py-0.5 text-[10px] font-bold text-[#F7FAFF]">
                    {formatSlidesCount(totalDetectedSlides)}
                  </span>
                )}
              </div>

              {!parsed || totalDetectedSlides === 0 ? (
                <div
                  className={`flex flex-1 flex-col items-center justify-center rounded-xl p-6 text-center ${
                    isLight
                      ? 'bg-[#EAF0FF]/60'
                      : isTrian
                      ? 'bg-[#0A3532]/65'
                      : 'bg-[#03122E]/60'
                  }`}
                >
                  <FileText className="mb-2 h-8 w-8 opacity-40" />
                  <p className="text-xs font-bold opacity-75">
                    Вставте посилання на Google Doc або текст ліворуч
                  </p>
                  <button
                    type="button"
                    onClick={() => setRawText(EXAMPLE_TEMPLATE)}
                    className={`mt-3 cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold transition hover:bg-[#ED6B40] hover:text-[#F7FAFF] ${
                      isLight
                        ? 'bg-[#FFFFFF] text-[#062159] shadow-sm'
                        : isTrian
                        ? 'bg-[#15635D] text-[#EFFDFB]'
                        : 'bg-[#071A40] text-[#DEE8FF]'
                    }`}
                  >
                    Вставити приклад
                  </button>
                </div>
              ) : (
                <div className="max-h-[300px] flex-1 space-y-2 overflow-y-auto pr-1">
                  {parsed.coverHeadline && (
                    <div
                      className={`rounded-xl p-3 ${
                        isLight
                          ? 'bg-[#EAF0FF]'
                          : isTrian
                          ? 'bg-[#0A3532]'
                          : 'bg-[#03122E]'
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between">
                        <span className="rounded-full bg-[#F5B012] px-2 py-0.5 text-[10px] font-extrabold text-[#03122E]">
                          01 · Обкладинка
                        </span>
                        {parsed.coverNumber && (
                          <span className="font-mono text-[10px] font-bold text-[#0075B2]">
                            {parsed.coverNumber}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-black uppercase leading-tight">
                        {parsed.coverHeadline}
                      </div>
                    </div>
                  )}

                  {parsed.innerSlides.map((s, idx) => {
                    const num = String(idx + 2).padStart(2, '0');
                    const title =
                      s.layout === 'list'
                        ? s.listTitle
                        : s.blocks[0]?.heading || 'Без підзаголовка';
                    const previewBody =
                      s.layout === 'list'
                        ? `${s.listItemsHtml.length} пунктів (${
                            s.listStyle === 'numbered' ? 'нумерований' : 'маркований'
                          })`
                        : s.blocks
                            .slice(0, s.blockCount)
                            .map((b) =>
                              b.bodyHtml
                                .replace(/<br\s*\/?>/gi, ' ')
                                .replace(/<[^>]+>/g, '')
                                .trim()
                            )
                            .join(' • ');

                    return (
                      <div
                        key={idx}
                        className={`rounded-xl p-3 ${
                          isLight
                            ? 'bg-[#EAF0FF]'
                            : isTrian
                            ? 'bg-[#0A3532]'
                            : 'bg-[#03122E]'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="rounded-full bg-[#0075B2] px-2 py-0.5 text-[10px] font-extrabold text-[#F7FAFF]">
                            {num} ·{' '}
                            {s.layout === 'list'
                              ? 'Список'
                              : s.blockCount === 1
                              ? '1 блок'
                              : `${s.blockCount} блоки`}
                          </span>
                          <span className={`text-[10px] font-bold ${mutedText}`}>
                            {s.pagination === 'down-arrow' ? '↓ Фінал' : `• ${idx + 1} •`}
                          </span>
                        </div>
                        <div className="truncate text-xs font-extrabold">{title}</div>
                        <div className={`mt-0.5 line-clamp-2 text-[11px] ${mutedText}`}>
                          {previewBody}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 px-6 py-4 ${
            isLight ? 'bg-[#FFFFFF]' : isTrian ? 'bg-[#135D57]' : 'bg-[#062159]/55'
          }`}
        >
          <span className={`text-[11px] ${mutedText}`}>
            Фото, стікери та обрана рубрика обкладинки збережуться
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition ${
                isLight
                  ? 'bg-[#EAF0FF] text-[#062159] hover:bg-[#DAE5FF]'
                  : isTrian
                  ? 'bg-[#0A3532] text-[#DDF7F3] hover:bg-[#1E8E96] hover:text-[#F7FAFF]'
                  : 'bg-[#03122E] text-[#DEE8FF] hover:bg-[#0D2863]'
              }`}
            >
              Скасувати
            </button>
            <button
              type="button"
              disabled={!parsed || totalDetectedSlides === 0}
              onClick={handleApply}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2 text-xs font-extrabold transition hover:bg-[#F5B012] hover:text-[#03122E] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-45 ${neutralActionBtn}`}
            >
              <Sparkles className="h-4 w-4" />
              Застосувати до каруселі
              {totalDetectedSlides > 0 ? ` (${totalDetectedSlides})` : ''}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
