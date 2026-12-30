import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookMarked,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Loader2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { UiTheme } from '../types';
import { resolvePublicUrl } from '../utils/publicUrl';

const pdfWorkerUrl = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

interface BrandbookPdfModalProps {
  isOpen: boolean;
  uiTheme: UiTheme;
  onClose: () => void;
}

let cachedPdfPromise: Promise<PDFDocumentProxy> | null = null;

async function loadBrandbookPdf(): Promise<PDFDocumentProxy> {
  if (!cachedPdfPromise) {
    cachedPdfPromise = (async () => {
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
      const loadingTask = pdfjs.getDocument({ url: resolvePublicUrl('brandbook.pdf') });
      return loadingTask.promise;
    })();
  }
  return cachedPdfPromise;
}

interface PdfPageCanvasProps {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  targetWidth: number;
  onVisible: (pageNumber: number) => void;
}

const PdfPageCanvas: React.FC<PdfPageCanvasProps> = ({
  pdf,
  pageNumber,
  targetWidth,
  onVisible,
}) => {
  const holderRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [shouldRender, setShouldRender] = useState(pageNumber <= 3);
  const [aspectRatio, setAspectRatio] = useState(16 / 9);
  const [rendered, setRendered] = useState(false);

  // Lazy-activate rendering when near viewport + track active visible page
  useEffect(() => {
    const el = holderRef.current;
    if (!el) return;

    const renderObs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShouldRender(true);
        }
      },
      { rootMargin: '600px 0px' }
    );
    renderObs.observe(el);

    const activeObs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && entries[0].intersectionRatio >= 0.45) {
          onVisible(pageNumber);
        }
      },
      { threshold: [0.45, 0.7] }
    );
    activeObs.observe(el);

    return () => {
      renderObs.disconnect();
      activeObs.disconnect();
    };
  }, [pageNumber, onVisible]);

  // Render crisp HiDPI canvas when visible or zoom/width changes
  useEffect(() => {
    if (!shouldRender) return;
    let cancelled = false;
    let activeRenderTask: { cancel: () => void } | null = null;

    const draw = async () => {
      try {
        const page = await pdf.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        setAspectRatio(baseViewport.width / baseViewport.height);

        const cssScale = targetWidth / baseViewport.width;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: cssScale * dpr });

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        canvas.style.width = `${Math.round(targetWidth)}px`;
        canvas.style.height = `${Math.round(targetWidth / (baseViewport.width / baseViewport.height))}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const task = page.render({
          canvas,
          canvasContext: ctx,
          viewport,
        });
        activeRenderTask = task;
        await task.promise;
        if (!cancelled) setRendered(true);
      } catch (err) {
        // Ignore expected render cancellation on rapid zoom
        if (!cancelled && !(err instanceof Error && err.name === 'RenderingCancelledException')) {
          console.warn(`PDF page ${pageNumber} render error:`, err);
        }
      }
    };

    draw();
    return () => {
      cancelled = true;
      try {
        activeRenderTask?.cancel();
      } catch {
        // ignore
      }
    };
  }, [pdf, pageNumber, targetWidth, shouldRender]);

  const estHeight = Math.round(targetWidth / aspectRatio);

  return (
    <div
      ref={holderRef}
      data-pdf-page={pageNumber}
      className="relative flex flex-col items-center"
    >
      <div
        className="relative overflow-hidden rounded-xl bg-white shadow-[0_12px_36px_rgba(3,18,46,0.35)]"
        style={{
          width: Math.round(targetWidth),
          minHeight: estHeight,
        }}
      >
        <canvas ref={canvasRef} className="block" />
        {!rendered && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-100/90 text-xs font-bold text-[#062159]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0075B2]" />
            Сторінка {pageNumber}...
          </div>
        )}
      </div>
      <span className="mt-1.5 text-[11px] font-bold opacity-65">
        {pageNumber}
      </span>
    </div>
  );
};

export const BrandbookPdfModal: React.FC<BrandbookPdfModalProps> = ({
  isOpen,
  uiTheme,
  onClose,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [viewportW, setViewportW] = useState(960);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isLight = uiTheme === 'light';
  const isTrian = uiTheme === 'trian';

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoading(true);
    setErrorMsg(null);

    loadBrandbookPdf()
      .then((doc) => {
        if (!active) return;
        setPdf(doc);
        setNumPages(doc.numPages);
        setCurrentPage(1);
      })
      .catch((err) => {
        if (!active) return;
        cachedPdfPromise = null;
        setErrorMsg(
          err instanceof Error ? err.message : 'Не вдалося завантажити брендбук PDF'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen]);

  // Measure scroll viewport width so pages fit cleanly at 100% zoom
  useEffect(() => {
    if (!isOpen) return;
    const el = scrollRef.current;
    if (!el) return;
    const update = () => {
      setViewportW(Math.max(300, el.clientWidth - 48));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isOpen]);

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

  const jumpToPage = (pageNum: number) => {
    const clamped = Math.max(1, Math.min(numPages || 1, pageNum));
    setCurrentPage(clamped);
    const node = scrollRef.current?.querySelector<HTMLElement>(
      `[data-pdf-page="${clamped}"]`
    );
    node?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (!isOpen) return null;

  const basePageWidth = Math.min(viewportW, 980);
  const targetWidth = Math.round(basePageWidth * zoom);

  const brandbookPdfHref = resolvePublicUrl('brandbook.pdf');

  return createPortal(
    <div
      className={`fixed inset-0 z-[70] flex items-center justify-center p-2.5 backdrop-blur-sm sm:p-5 ${
        isTrian ? 'bg-[#082B28]/80' : 'bg-[#03122E]/78'
      }`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="brandbook-pdf-modal-title"
        className={`flex h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl shadow-2xl ${
          isLight
            ? 'bg-[#E8EFFD] text-[#03122E]'
            : isTrian
            ? 'bg-[#0C3F3B] text-[#EFFDFB]'
            : 'bg-[#03122E] text-[#F7FAFF]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Toolbar */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5 ${
            isLight
              ? 'bg-[#FFFFFF] shadow-sm'
              : isTrian
              ? 'bg-[#135D57]'
              : 'bg-[#062159]/80'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl shadow-sm ${
                isLight
                  ? 'bg-[#EAF0FF] text-[#062159]'
                  : isTrian
                  ? 'bg-[#0A3532] text-[#8DE97B]'
                  : 'bg-[#03122E] text-[#F5B012]'
              }`}
            >
              <BookMarked className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2
                id="brandbook-pdf-modal-title"
                className="truncate text-sm font-black uppercase tracking-tight sm:text-base"
                style={{ fontFamily: 'var(--font-kyiv)' }}
              >
                Брендбук КС НаУКМА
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
                Офіційне керівництво з візуальної комунікації
              </p>
            </div>
          </div>

          {/* Center Page + Zoom Controls */}
          {numPages > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <div
                className={`flex items-center gap-1 rounded-full px-1.5 py-1 ${
                  isLight
                    ? 'bg-[#EAF0FF] text-[#062159]'
                    : isTrian
                    ? 'bg-[#0A3532] text-[#EFFDFB]'
                    : 'bg-[#03122E] text-[#DEE8FF]'
                }`}
              >
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => jumpToPage(currentPage - 1)}
                  title="Попередня сторінка"
                  aria-label="Попередня сторінка"
                  className="cursor-pointer rounded-full p-1 transition hover:bg-black/10 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-1.5 font-mono text-xs font-bold">
                  {currentPage} / {numPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= numPages}
                  onClick={() => jumpToPage(currentPage + 1)}
                  title="Наступна сторінка"
                  aria-label="Наступна сторінка"
                  className="cursor-pointer rounded-full p-1 transition hover:bg-black/10 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div
                className={`flex items-center gap-1 rounded-full px-1.5 py-1 ${
                  isLight
                    ? 'bg-[#EAF0FF] text-[#062159]'
                    : isTrian
                    ? 'bg-[#0A3532] text-[#EFFDFB]'
                    : 'bg-[#03122E] text-[#DEE8FF]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
                  title="Зменшити"
                  aria-label="Зменшити масштаб"
                  className="cursor-pointer rounded-full p-1 transition hover:bg-black/10"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  title="Скинути масштаб (100%)"
                  aria-label="Скинути масштаб до 100%"
                  className="cursor-pointer px-1 font-mono text-[11px] font-bold"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
                  title="Збільшити"
                  aria-label="Збільшити масштаб"
                  className="cursor-pointer rounded-full p-1 transition hover:bg-black/10"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Right Action Buttons (neutral by default, accent on hover) */}
          <div className="flex items-center gap-1.5">
            <a
              href={brandbookPdfHref}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition hover:bg-[#1E8E96] hover:text-[#F7FAFF] ${
                isLight
                  ? 'bg-[#EAF0FF] text-[#062159]'
                  : isTrian
                  ? 'bg-[#0A3532] text-[#DDF7F3]'
                  : 'bg-[#03122E] text-[#DEE8FF]'
              }`}
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Нова вкладка</span>
            </a>
            <a
              href={brandbookPdfHref}
              download="Брендбук_КС_НаУКМА.pdf"
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold transition hover:bg-[#F5B012] hover:text-[#03122E] ${
                isLight
                  ? 'bg-[#EAF0FF] text-[#062159]'
                  : isTrian
                  ? 'bg-[#0A3532] text-[#DDF7F3]'
                  : 'bg-[#03122E] text-[#DEE8FF]'
              }`}
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Завантажити</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрити брендбук"
              className={`cursor-pointer rounded-full p-2 transition ${
                isLight
                  ? 'bg-[#EAF0FF] text-[#062159] hover:bg-[#8D0517] hover:text-[#F7FAFF]'
                  : isTrian
                  ? 'bg-[#0A3532] text-[#DDF7F3] hover:bg-[#8D0517] hover:text-[#F7FAFF]'
                  : 'bg-[#03122E] text-[#DEE8FF] hover:bg-[#8D0517] hover:text-[#F7FAFF]'
              }`}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable PDF Pages Body */}
        <div
          ref={scrollRef}
          className={`flex-1 overflow-auto px-4 py-6 sm:px-6 ${
            isLight
              ? 'bg-[#DCE5F9]'
              : isTrian
              ? 'bg-[#10504B]'
              : 'bg-[#051026]'
          }`}
        >
          {loading ? (
            <div className="flex h-full flex-col items-center justify-center gap-3">
              <Loader2 className="h-9 w-9 animate-spin text-[#F5B012]" />
              <p className="text-sm font-bold">Завантаження брендбуку КС НаУКМА...</p>
            </div>
          ) : errorMsg ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              <p className="max-w-md rounded-2xl bg-[#8D0517] px-5 py-3 text-xs font-bold text-[#F7FAFF]">
                {errorMsg}
              </p>
              <a
                href={brandbookPdfHref}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-[#0075B2] px-4 py-2 text-xs font-bold text-[#F7FAFF]"
              >
                Відкрити PDF у новій вкладці
              </a>
            </div>
          ) : pdf ? (
            <div className="mx-auto flex flex-col items-center gap-5">
              {Array.from({ length: numPages }, (_, i) => i + 1).map((pageNum) => (
                <PdfPageCanvas
                  key={pageNum}
                  pdf={pdf}
                  pageNumber={pageNum}
                  targetWidth={targetWidth}
                  onVisible={setCurrentPage}
                />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>,
    document.body
  );
};
