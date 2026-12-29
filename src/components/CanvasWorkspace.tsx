import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bold,
  ChevronLeft,
  ChevronRight,
  FileText,
  ImagePlus,
  Moon,
  Move,
  PanelLeftOpen,
  Plus,
  SlidersHorizontal,
  Smartphone,
  Sticker,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import {
  COLORS,
  STICKER_SYMBOLS,
  createId,
  getFormatSpec,
  isLightHex,
  resolveInnerSlideVisuals,
} from '../constants/brandbook';
import {
  COVER_LAYOUT,
  INNER_LAYOUT,
  PHOTO_BASE_BOX,
  STICKER_BASE_FONT_SIZE,
  STICKER_FIXED_STROKE_OUTSIDE_PX,
  measureInnerSlideBottomY,
  renderSlideToCanvas,
} from '../engine/canvasRenderer';
import type {
  CanvasFormatId,
  CoverPhoto,
  CoverSlide,
  InnerSlide,
  ResolvedTheme,
  Slide,
  StickerItem,
  UiTheme,
} from '../types';
import { EditableText } from './EditableText';

interface SideSlidePreviewProps {
  slide: Slide;
  slideIndex: number;
  side: 'left' | 'right';
  theme: ResolvedTheme;
  format: CanvasFormatId;
  width: number;
  height: number;
  slotWidth: number;
  onClick: () => void;
}

/** Miniature neighboring slide that softly blurs and fades out into the edges */
const SideSlidePreview: React.FC<SideSlidePreviewProps> = ({
  slide,
  slideIndex,
  side,
  theme,
  format,
  width,
  height,
  slotWidth,
  onClick,
}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const spec = getFormatSpec(format);

  useEffect(() => {
    let cancelled = false;
    const canvas = ref.current;
    if (!canvas) return;
    const run = async () => {
      if ('fonts' in document) await document.fonts.ready;
      if (cancelled) return;
      await renderSlideToCanvas(canvas, slide, slideIndex, theme, format, {
        includeText: true,
      });
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [slide, slideIndex, theme, format]);

  const fadeMask =
    side === 'left'
      ? 'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.06) 16%, rgba(0,0,0,0.42) 52%, rgba(0,0,0,0.88) 84%, black 100%)'
      : 'linear-gradient(to left, transparent 0%, rgba(0,0,0,0.06) 16%, rgba(0,0,0,0.42) 52%, rgba(0,0,0,0.88) 84%, black 100%)';

  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      title={`Перейти до слайду ${slideIndex + 1}`}
      className={`group relative flex shrink-0 cursor-pointer items-center overflow-hidden transition-transform duration-300 hover:scale-[1.02] focus:outline-none ${
        side === 'left' ? 'justify-end' : 'justify-start'
      }`}
      style={{
        width: slotWidth,
        height: height + 24,
        WebkitMaskImage: fadeMask,
        maskImage: fadeMask,
      }}
    >
      <div
        className={`relative shrink-0 overflow-hidden ${
          side === 'left' ? 'rounded-r-2xl' : 'rounded-l-2xl'
        }`}
        style={{ width, height }}
      >
        <canvas
          ref={ref}
          width={spec.width}
          height={spec.height}
          className="block h-full w-full scale-[1.03] opacity-75 blur-[3.5px] transition-all duration-300 group-hover:opacity-95 group-hover:blur-[1.5px]"
        />
      </div>
    </button>
  );
};

interface CanvasWorkspaceProps {
  slides: Slide[];
  slide: Slide;
  slideIndex: number;
  totalSlides: number;
  theme: ResolvedTheme;
  format: CanvasFormatId;
  uiTheme: UiTheme;
  selectedPhotoUid: string | null;
  selectedStickerId: string | null;
  sidebarCollapsed?: boolean;
  onExpandSidebar?: () => void;
  onOpenMobileSettings?: () => void;
  onCycleUiTheme?: () => void;
  onSelectPhoto: (uid: string | null) => void;
  onSelectSticker: (id: string | null) => void;
  onUpdateCover: (
    updater: (prev: CoverSlide) => CoverSlide,
    editedField?: 'headline' | 'number' | 'metadata'
  ) => void;
  onUpdateInner: (
    updater: (prev: InnerSlide) => InnerSlide,
    markEdited?: boolean
  ) => void;
  onOpenAssetPicker: (mode: 'add' | 'replace', replaceUid?: string) => void;
  onOpenTextImport: () => void;
  onSelectSlide: (index: number) => void;
  onPrevSlide: () => void;
  onNextOrAddSlide: () => void;
  onOverflowChange: (isOverflowing: boolean) => void;
}

export const CanvasWorkspace: React.FC<CanvasWorkspaceProps> = ({
  slides,
  slide,
  slideIndex,
  totalSlides,
  theme,
  format,
  uiTheme,
  selectedPhotoUid,
  selectedStickerId,
  sidebarCollapsed = false,
  onExpandSidebar,
  onOpenMobileSettings,
  onCycleUiTheme,
  onSelectPhoto,
  onSelectSticker,
  onUpdateCover,
  onUpdateInner,
  onOpenAssetPicker,
  onOpenTextImport,
  onSelectSlide,
  onPrevSlide,
  onNextOrAddSlide,
  onOverflowChange,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const artboardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const innerFlowRef = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState(0.5);
  const [realPhoneSize, setRealPhoneSize] = useState(false);
  const [containerWidth, setContainerWidth] = useState(1000);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const [symbolPopoverOpen, setSymbolPopoverOpen] = useState(false);
  const [quickSymbolText, setQuickSymbolText] = useState('');

  const spec = getFormatSpec(format);
  const isLight = uiTheme === 'light';
  const isTrian = uiTheme === 'trian';
  const surfaceBtnCls = isLight
    ? 'bg-[#FFFFFF] text-[#062159] shadow-sm'
    : isTrian
    ? 'bg-[#15635D] text-[#EFFDFB] shadow-sm'
    : 'bg-[#071A40] text-[#DEE8FF] shadow-sm';

  // ~290 CSS px ≈ 6.8–7.2 cm physical width on desktop/laptop screens (real smartphone screen width)
  const PHONE_REAL_WIDTH_PX = 290;
  const scale = realPhoneSize
    ? Math.min(fitScale, PHONE_REAL_WIDTH_PX / spec.width)
    : fitScale;

  const innerVisuals = useMemo(
    () => (slide.type === 'inner' ? resolveInnerSlideVisuals(slide, theme) : null),
    [slide, theme]
  );

  const slidePhotos: CoverPhoto[] = slide.photos ?? [];
  const slideStickers: StickerItem[] = slide.stickers ?? [];

  const dragStateRef = useRef<
    | {
        kind: 'photo';
        photoUid: string;
        slideType: 'cover' | 'inner';
        startClientX: number;
        startClientY: number;
        origX: number;
        origY: number;
      }
    | {
        kind: 'sticker';
        stickerId: string;
        slideType: 'cover' | 'inner';
        startClientX: number;
        startClientY: number;
        origX: number;
        origY: number;
      }
    | null
  >(null);

  // Responsive artboard scaling for 1080x1080, 1080x1350, and 1080x1920 across mobile & desktop
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const compute = () => {
      const rect = el.getBoundingClientRect();
      setContainerWidth(rect.width);
      const isPhone = rect.width < 640;
      const showFlanks = rect.width >= 980;
      const horizReserve = isPhone ? 84 : showFlanks ? 240 : 138;
      const vertReserve = isPhone ? 132 : 140;
      const availW = Math.max(180, rect.width - horizReserve);
      const availH = Math.max(220, rect.height - vertReserve);
      const nextScale = Math.min(availW / spec.width, availH / spec.height, 0.85);
      setFitScale(Math.max(0.16, nextScale));
    };
    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(el);
    return () => ro.disconnect();
  }, [spec.width, spec.height]);

  // Render visual backdrop onto HTML5 <canvas>
  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const run = async () => {
      if ('fonts' in document) {
        await document.fonts.ready;
      }
      if (cancelled) return;
      await renderSlideToCanvas(canvas, slide, slideIndex, theme, format, {
        includeText: false,
      });
    };
    run();

    return () => {
      cancelled = true;
    };
  }, [slide, slideIndex, theme, format]);

  // Safe-zone overflow measurement for inner slides
  useLayoutEffect(() => {
    if (slide.type !== 'inner') {
      setIsOverflowing(false);
      onOverflowChange(false);
      return;
    }

    const measure = () => {
      const domH = innerFlowRef.current ? innerFlowRef.current.scrollHeight : 0;
      const domBottom = spec.safeTop + domH;
      const canvasBottom = measureInnerSlideBottomY(slide, format);
      const overflow = Math.max(domBottom, canvasBottom) > spec.safeBottom;
      setIsOverflowing(overflow);
      onOverflowChange(overflow);
    };

    measure();
    const ro = new ResizeObserver(measure);
    if (innerFlowRef.current) ro.observe(innerFlowRef.current);
    return () => ro.disconnect();
  }, [slide, format, spec.safeTop, spec.safeBottom, onOverflowChange]);

  // Keyboard ArrowLeft / ArrowRight navigation when not typing inside an editable element
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowLeft' && slideIndex > 0) {
        e.preventDefault();
        onPrevSlide();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onNextOrAddSlide();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [slideIndex, onPrevSlide, onNextOrAddSlide]);

  // Global pointer move / up listeners for photo & sticker dragging
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const ds = dragStateRef.current;
      if (!ds) return;
      const dx = (e.clientX - ds.startClientX) / scale;
      const dy = (e.clientY - ds.startClientY) / scale;

      if (ds.kind === 'photo') {
        const nextX = Math.round(ds.origX + dx);
        const nextY = Math.round(ds.origY + dy);
        if (ds.slideType === 'cover') {
          onUpdateCover((prev) => ({
            ...prev,
            photos: prev.photos.map((p) =>
              p.uid === ds.photoUid ? { ...p, x: nextX, y: nextY } : p
            ),
          }));
        } else {
          onUpdateInner((prev) => ({
            ...prev,
            photos: (prev.photos ?? []).map((p) =>
              p.uid === ds.photoUid ? { ...p, x: nextX, y: nextY } : p
            ),
          }));
        }
      } else if (ds.kind === 'sticker') {
        const nextX = Math.round(ds.origX + dx);
        const nextY = Math.round(ds.origY + dy);
        if (ds.slideType === 'cover') {
          onUpdateCover((prev) => ({
            ...prev,
            stickers: prev.stickers.map((st) =>
              st.id === ds.stickerId ? { ...st, x: nextX, y: nextY } : st
            ),
          }));
        } else {
          onUpdateInner((prev) => ({
            ...prev,
            stickers: (prev.stickers ?? []).map((st) =>
              st.id === ds.stickerId ? { ...st, x: nextX, y: nextY } : st
            ),
          }));
        }
      }
    };

    const onPointerUp = () => {
      if (dragStateRef.current) {
        dragStateRef.current = null;
        setIsDraggingPhoto(false);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [scale, onUpdateCover, onUpdateInner]);

  /** Hit-test topmost photo under pointer (falls back to active/last photo) */
  const findPhotoAtClientPoint = (clientX: number, clientY: number): CoverPhoto | null => {
    if (slidePhotos.length === 0) return null;
    const rect = artboardRef.current?.getBoundingClientRect();
    if (!rect) return slidePhotos[slidePhotos.length - 1];
    const cx = (clientX - rect.left) / scale;
    const cy = (clientY - rect.top) / scale;

    // Check top-to-bottom (last drawn = topmost)
    for (let i = slidePhotos.length - 1; i >= 0; i--) {
      const p = slidePhotos[i];
      const half = (PHOTO_BASE_BOX * p.scale) / 2;
      if (Math.abs(cx - p.x) <= half && Math.abs(cy - p.y) <= half) {
        return p;
      }
    }
    return (
      slidePhotos.find((p) => p.uid === selectedPhotoUid) ??
      slidePhotos[slidePhotos.length - 1]
    );
  };

  const startPhotoDrag = (e: React.PointerEvent) => {
    if (slidePhotos.length === 0) return;
    const targetPhoto = findPhotoAtClientPoint(e.clientX, e.clientY);
    if (!targetPhoto) return;
    e.preventDefault();
    onSelectSticker(null);
    onSelectPhoto(targetPhoto.uid);
    setIsDraggingPhoto(true);
    dragStateRef.current = {
      kind: 'photo',
      photoUid: targetPhoto.uid,
      slideType: slide.type,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: targetPhoto.x,
      origY: targetPhoto.y,
    };
  };

  const startStickerDrag = (e: React.PointerEvent, sticker: StickerItem) => {
    e.preventDefault();
    e.stopPropagation();
    onSelectSticker(sticker.id);
    dragStateRef.current = {
      kind: 'sticker',
      stickerId: sticker.id,
      slideType: slide.type,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: sticker.x,
      origY: sticker.y,
    };
  };

  const quickAddSymbol = (rawText: string) => {
    const clean = rawText.trim();
    if (!clean) return;
    const isCover = slide.type === 'cover';
    const isDarkSurface = isCover
      ? !isLightHex(theme.coverBg)
      : !!innerVisuals?.isDarkBg;
    const defaultColor = isDarkSurface
      ? '#0A3D8F'
      : isCover
      ? theme.coverTitleColor
      : innerVisuals?.accentColor || '#0A3D8F';

    const newSticker: StickerItem = {
      id: createId('stk'),
      text: clean,
      x: Math.round(
        spec.width * (isCover ? 0.72 : 0.78) + (Math.random() - 0.5) * 140
      ),
      y: Math.round(
        spec.height * (isCover ? 0.48 : 0.76) + (Math.random() - 0.5) * 140
      ),
      scale: isCover ? 0.95 : 0.78,
      rotation: Math.round((Math.random() - 0.5) * 26),
      withCutout: isDarkSurface,
      color: defaultColor,
      strokeColor: COLORS.cutoutWhite,
      cutoutSeed: Math.floor(Math.random() * 1000) + 1,
    };

    if (isCover) {
      onUpdateCover((prev) => ({
        ...prev,
        stickers: [...prev.stickers, newSticker],
      }));
    } else {
      onUpdateInner((prev) => ({
        ...prev,
        stickers: [...(prev.stickers ?? []), newSticker],
      }));
    }
    onSelectSticker(newSticker.id);
    setSymbolPopoverOpen(false);
    setQuickSymbolText('');
  };

  const applyInlineBold = () => {
    document.execCommand('bold', false);
  };

  const isLastSlide = slideIndex === totalSlides - 1;
  const scaledW = Math.round(spec.width * scale);
  const scaledH = Math.round(spec.height * scale);
  const coverMetaTop = format === '9:16' ? 210 : format === '1:1' ? 78 : 108;

  // Desktop flanking blurred side previews (soft feathered fade into edges)
  const showSidePreviews = containerWidth >= 960;
  const sideScale = 0.74;
  const sideW = Math.round(scaledW * sideScale);
  const sideH = Math.round(scaledH * sideScale);
  const sideSlotW = Math.min(sideW, 240);
  const prevSlideObj = slideIndex > 0 ? slides[slideIndex - 1] : null;
  const nextSlideObj = slideIndex < totalSlides - 1 ? slides[slideIndex + 1] : null;

  const activePhoto =
    slidePhotos.find((p) => p.uid === selectedPhotoUid) ??
    slidePhotos[slidePhotos.length - 1] ??
    null;

  return (
    <main
      ref={containerRef}
      className={`relative flex min-h-0 flex-1 flex-col items-center justify-between overflow-hidden px-2 py-2.5 select-none transition-colors duration-200 sm:justify-center sm:px-4 sm:py-4 ${
        isLight
          ? 'bg-[#E6EEFF] bg-[radial-gradient(circle_at_top,_rgba(13,82,191,0.08),_transparent_62%)]'
          : isTrian
          ? 'bg-[#10504B] bg-[radial-gradient(circle_at_top,_rgba(141,233,123,0.22),_transparent_62%)]'
          : 'bg-[#03122E] bg-[radial-gradient(circle_at_top,_rgba(13,82,191,0.22),_transparent_58%)]'
      }`}
    >
      {/* Top status bar above artboard — compact mobile header on < lg, full status bar on desktop */}
      <div className="mb-2 flex w-full flex-wrap items-center justify-between gap-1.5 px-1 sm:mb-3 sm:gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Mobile KS brand mark */}
          <img
            src={isLight ? './ks-logo-light.svg' : './ks-logo-dark.svg'}
            alt="КС НаУКМА"
            className="h-7 w-8 shrink-0 object-contain lg:hidden"
            draggable={false}
          />

          {/* Desktop Expand Sidebar button when panel is collapsed */}
          {sidebarCollapsed && onExpandSidebar && (
            <button
              type="button"
              onClick={onExpandSidebar}
              title="Показати панель керування"
              className={`hidden cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition hover:bg-[#0075B2] hover:text-[#F7FAFF] lg:inline-flex ${surfaceBtnCls}`}
            >
              <PanelLeftOpen className="h-3.5 w-3.5" />
              Панель
            </button>
          )}

          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm sm:px-3.5 sm:py-1.5 sm:text-xs ${
              isLight
                ? 'bg-[#FFFFFF] text-[#062159]'
                : isTrian
                ? 'bg-[#0A3532] text-[#EFFDFB]'
                : 'bg-[#071A40] text-[#F7FAFF]'
            }`}
          >
            {slideIndex + 1} / {totalSlides}
          </span>
          <button
            type="button"
            onClick={() => setRealPhoneSize((v) => !v)}
            title="Переглянути пост у реальному фізичному розмірі екрана смартфона"
            className={`hidden cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition sm:inline-flex ${
              realPhoneSize
                ? 'bg-[#99338A] text-[#F7FAFF] shadow-md'
                : `${surfaceBtnCls} hover:bg-[#99338A] hover:text-[#F7FAFF]`
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            Реальний розмір
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          {slide.type === 'inner' && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                applyInlineBold();
              }}
              title="Зробити виділений текст жирним (Ctrl+B)"
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold transition hover:bg-[#ED6B40] hover:text-[#F7FAFF] sm:px-3.5 sm:py-1.5 sm:text-xs ${surfaceBtnCls}`}
            >
              <Bold className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Жирний (Ctrl+B)</span>
            </button>
          )}

          {slide.type === 'inner' && isOverflowing && (
            <button
              type="button"
              onClick={onNextOrAddSlide}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#8D0517] px-2.5 py-1 text-[11px] font-bold text-[#F7FAFF] shadow-sm transition hover:bg-[#A80A1F] sm:gap-1.5 sm:px-3.5 sm:py-1.5 sm:text-xs"
            >
              <AlertTriangle className="h-3.5 w-3.5 text-[#F5B012]" />
              <span className="hidden sm:inline">Переповнення! Додати слайд</span>
              <span className="sm:hidden">+ Слайд</span>
              <Plus className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenTextImport}
            title="Імпортувати текст з Google Docs або експортувати текст каруселі"
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold transition hover:scale-[1.03] hover:bg-[#0075B2] hover:text-[#F7FAFF] hover:shadow-md sm:gap-2 sm:px-4 sm:py-1.5 sm:text-xs ${surfaceBtnCls}`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span
              className="uppercase tracking-wide"
              style={{ fontFamily: 'var(--font-kyiv)' }}
            >
              <span className="hidden sm:inline">Google Docs / Текст</span>
              <span className="sm:hidden">Docs</span>
            </span>
          </button>

          {/* Mobile quick Theme Cycle button (< lg) */}
          {onCycleUiTheme && (
            <button
              type="button"
              onClick={onCycleUiTheme}
              title="Перемкнути тему (День / Ніч / Trian)"
              aria-label="Перемкнути тему"
              className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition lg:hidden ${
                isLight
                  ? 'bg-[#FFFFFF] text-[#062159] shadow-sm hover:bg-[#062159] hover:text-[#F7FAFF]'
                  : isTrian
                  ? 'bg-[#15635D] text-[#8DE97B] shadow-sm hover:bg-[#8DE97B] hover:text-[#0A3532]'
                  : 'bg-[#071A40] text-[#DEE8FF] shadow-sm hover:bg-[#F5B012] hover:text-[#03122E]'
              }`}
            >
              {uiTheme === 'light' ? (
                <Sun className="h-3.5 w-3.5" />
              ) : uiTheme === 'dark' ? (
                <Moon className="h-3.5 w-3.5" />
              ) : (
                <svg viewBox="0 0 24 24" fill="none" className="h-[19px] w-[19px]" aria-hidden="true">
                  <polygon points="7.2,6.2 18.6,10.6 9.4,18.6" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                  <polygon points="12.0,5.8 15.4,7.1 14.5,3.0" fill="currentColor" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                  <polygon points="6.5,10.7 7.1,14.3 3.2,13.0" fill="currentColor" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                  <polygon points="13.5,17.3 16.3,14.9 17.2,18.8" fill="currentColor" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                </svg>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Stage + Blurred Desktop Side Slides + Left/Right Slide Navigation Arrows */}
      <div className="relative flex w-full flex-1 items-center justify-center gap-1.5 sm:flex-none sm:gap-4">
        {/* Left blurred neighboring slide (feathered fade, never hard-clipped) */}
        {showSidePreviews && (
          <div
            className="hidden shrink-0 items-center justify-end xl:flex"
            style={{ width: sideSlotW, height: sideH + 24 }}
          >
            {prevSlideObj && (
              <SideSlidePreview
                slide={prevSlideObj}
                slideIndex={slideIndex - 1}
                side="left"
                theme={theme}
                format={format}
                width={sideW}
                height={sideH}
                slotWidth={sideSlotW}
                onClick={() => onSelectSlide(slideIndex - 1)}
              />
            )}
          </div>
        )}

        {/* Left Arrow (Previous Slide) — immune to contentEditable blur race */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (slideIndex > 0) onPrevSlide();
          }}
          disabled={slideIndex === 0}
          title="Попередній слайд (←)"
          className={`z-30 flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition sm:h-11 sm:w-11 ${
            slideIndex === 0
              ? isLight
                ? 'cursor-not-allowed bg-[#D4E0FA] text-[#70738B]/60'
                : isTrian
                ? 'cursor-not-allowed bg-[#0A3532]/55 text-[#AEE3DD]/45 opacity-60'
                : 'cursor-not-allowed bg-[#062159]/35 text-[#70738B] opacity-50'
              : `${surfaceBtnCls} cursor-pointer shadow-md hover:scale-105 hover:bg-[#0D52BF] hover:text-[#F7FAFF]`
          }`}
        >
          <ChevronLeft className="h-5 w-5 sm:h-6 sm:w-6" />
        </button>

        {/* Scaled Active Artboard Wrapper (with sleek phone bezel in Real Phone Size mode) */}
        <div
          className={`relative z-20 flex shrink-0 flex-col items-center transition-all duration-300 ${
            realPhoneSize
              ? isLight
                ? 'rounded-[34px] bg-[#03122E] px-2.5 pb-4 pt-3 shadow-[0_24px_60px_rgba(6,33,89,0.3)]'
                : isTrian
                ? 'rounded-[34px] bg-[#09322F] px-2.5 pb-4 pt-3 shadow-[0_24px_60px_rgba(5,32,29,0.58)]'
                : 'rounded-[34px] bg-[#0A1F4A] px-2.5 pb-4 pt-3 shadow-[0_28px_70px_rgba(0,0,0,0.75)]'
              : ''
          }`}
        >
          {realPhoneSize && (
            <div className="mb-2.5 flex w-full items-center justify-center">
              <div className="h-1.5 w-14 rounded-full bg-white/25" />
            </div>
          )}

          <div
            ref={artboardRef}
            className={`relative shrink-0 overflow-clip transition-all duration-300 ${
              realPhoneSize ? 'rounded-xl' : 'rounded-2xl'
            } ${isOverflowing ? 'ring-2 ring-[#8D0517]' : ''}`}
            style={{
              width: scaledW,
              height: scaledH,
              boxShadow: realPhoneSize
                ? 'none'
                : isLight
                ? '0 24px 60px rgba(6, 33, 89, 0.22)'
                : isTrian
                ? '0 24px 64px rgba(12, 38, 19, 0.45)'
                : '0 24px 70px rgba(0, 0, 0, 0.65)',
            }}
          >
          <div
            className="relative origin-top-left touch-none"
            style={{
              width: spec.width,
              height: spec.height,
              transform: `scale(${scale})`,
            }}
            onPointerDown={(e) => {
              if (slidePhotos.length > 0) {
                startPhotoDrag(e);
              } else {
                onSelectSticker(null);
              }
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              const hit = findPhotoAtClientPoint(e.clientX, e.clientY);
              if (hit) {
                onOpenAssetPicker('replace', hit.uid);
              } else {
                onOpenAssetPicker('add');
              }
            }}
          >
            {/* Base HTML5 Canvas layer */}
            <canvas
              ref={canvasRef}
              width={spec.width}
              height={spec.height}
              className={`block h-full w-full ${
                slidePhotos.length > 0
                  ? isDraggingPhoto
                    ? 'cursor-grabbing'
                    : 'cursor-grab'
                  : ''
              }`}
            />

            {/* Interactive Accent-Font Sticker Hitboxes & Selection Frames (Cover + Inner Slides) */}
            {slideStickers.map((sticker) => {
              const isSelected = sticker.id === selectedStickerId;
              const fontSize = Math.max(
                44,
                Math.round(STICKER_BASE_FONT_SIZE * sticker.scale)
              );
              const strokePad = sticker.withCutout
                ? STICKER_FIXED_STROKE_OUTSIDE_PX * 2
                : 12;
              const boxW =
                Math.max(fontSize * 0.9, sticker.text.length * fontSize * 0.65) +
                strokePad * 2;
              const boxH = fontSize * 1.15 + strokePad * 2;
              return (
                <div
                  key={sticker.id}
                  onPointerDown={(e) => startStickerDrag(e, sticker)}
                  onDoubleClick={(e) => e.stopPropagation()}
                  className={`absolute z-40 flex touch-none items-center justify-center ${
                    isSelected
                      ? 'cursor-grabbing rounded-2xl border-[4px] border-dashed border-[#F5B012] bg-[#F5B012]/10'
                      : 'cursor-grab rounded-2xl border-[3px] border-transparent hover:border-[#ED6B40]/55'
                  }`}
                  style={{
                    left: sticker.x - boxW / 2,
                    top: sticker.y - boxH / 2,
                    width: boxW,
                    height: boxH,
                    transform: `rotate(${sticker.rotation}deg)`,
                  }}
                >
                  {isSelected && (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (slide.type === 'cover') {
                          onUpdateCover((prev) => ({
                            ...prev,
                            stickers: prev.stickers.filter((s) => s.id !== sticker.id),
                          }));
                        } else {
                          onUpdateInner((prev) => ({
                            ...prev,
                            stickers: (prev.stickers ?? []).filter(
                              (s) => s.id !== sticker.id
                            ),
                          }));
                        }
                        onSelectSticker(null);
                      }}
                      title="Видалити символ"
                      className="absolute -right-7 -top-7 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-[#8D0517] text-white shadow-lg transition hover:bg-[#AD091F]"
                    >
                      <Trash2 className="h-6 w-6" />
                    </button>
                  )}
                </div>
              );
            })}

            {/* COVER OVERLAYS */}
            {slide.type === 'cover' && (
              <>
                {/* Clickable hitbox over the Cover "->" arrow to jump to next slide */}
                {slide.showArrow && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.preventDefault()}
                    onDoubleClick={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onNextOrAddSlide();
                    }}
                    title="Перейти до наступного слайду"
                    aria-label="Перейти до наступного слайду"
                    className="absolute z-40 cursor-pointer rounded-2xl bg-transparent transition hover:bg-white/10 focus:outline-none"
                    style={{
                      left: spec.arrowX - 10,
                      top: spec.arrowY + 75,
                      width: 245,
                      height: 215,
                    }}
                  />
                )}

                {/* Cover Hybrid contentEditable Typography Layer (exact Figma Brandbook sizes) */}
                <div
                  className="pointer-events-none absolute z-50 flex flex-col items-end"
                  style={{
                    left: spec.safeLeft,
                    top: coverMetaTop,
                    width: spec.safeWidth,
                  }}
                >
                  {slide.showMetadata && (
                    <div
                      className="pointer-events-none w-full text-right"
                      style={{ marginBottom: `${COVER_LAYOUT.metaGapToHeadline}px` }}
                    >
                      <EditableText
                        mode="plain"
                        singleLine
                        ariaLabel="Метадані обкладинки"
                        placeholder="XIII скликання • ДД.ММ.РРРР"
                        value={slide.metadata}
                        onChange={(val) =>
                          onUpdateCover(
                            (prev) => ({ ...prev, metadata: val }),
                            'metadata'
                          )
                        }
                        className="pointer-events-auto inline-block min-w-[260px] px-2 text-right"
                        style={{
                          fontFamily: '"Proba Pro", system-ui, sans-serif',
                          fontWeight: 600,
                          fontSize: `${COVER_LAYOUT.metaFontSize}px`,
                          lineHeight: `${COVER_LAYOUT.metaLineHeight}px`,
                          letterSpacing: '0em',
                          color: theme.coverMetaColor,
                          opacity: 1,
                        }}
                      />
                    </div>
                  )}

                  <div className="pointer-events-none w-full text-right">
                    <EditableText
                      mode="plain"
                      ariaLabel="Заголовок обкладинки"
                      placeholder="ЗАГОЛОВОК ПОСТА"
                      value={slide.headline}
                      onChange={(val) =>
                        onUpdateCover(
                          (prev) => ({ ...prev, headline: val }),
                          'headline'
                        )
                      }
                      className="pointer-events-auto w-full px-1 text-right uppercase"
                      style={{
                        fontFamily: '"KyivType Sans", "Proba Pro", system-ui, sans-serif',
                        fontWeight: 900,
                        fontSize: `${Math.max(COVER_LAYOUT.headlineMinSize, Math.min(COVER_LAYOUT.headlineMaxSize, slide.headlineSize))}px`,
                        lineHeight: COVER_LAYOUT.headlineLineHeight,
                        letterSpacing: `${COVER_LAYOUT.headlineLetterSpacingEm}em`,
                        color: theme.coverTitleColor,
                        opacity: 1,
                      }}
                    />
                  </div>

                  {slide.showNumber && (
                    <div
                      className="pointer-events-none w-full text-right"
                      style={{ marginTop: `${COVER_LAYOUT.numberGap}px` }}
                    >
                      <EditableText
                        mode="plain"
                        singleLine
                        ariaLabel="Номер засідання"
                        placeholder="№ 2"
                        value={slide.numberText}
                        onChange={(val) =>
                          onUpdateCover(
                            (prev) => ({ ...prev, numberText: val }),
                            'number'
                          )
                        }
                        className="pointer-events-auto inline-block min-h-[132px] min-w-[200px] px-2 text-right"
                        style={{
                          fontFamily: '"Reggae One Local", "Reggae One", cursive, sans-serif',
                          fontWeight: 400,
                          fontSize: `${COVER_LAYOUT.numberFontSize}px`,
                          lineHeight: `${COVER_LAYOUT.numberLineHeight}px`,
                          letterSpacing: `${COVER_LAYOUT.numberLetterSpacingEm}em`,
                          color: theme.coverTitleColor,
                          opacity: 1,
                        }}
                      />
                    </div>
                  )}
                </div>
              </>
            )}

            {/* INNER SLIDE OVERLAYS */}
            {slide.type === 'inner' && innerVisuals && (
              <>
                {isOverflowing && (
                  <div
                    className="pointer-events-none absolute z-40 rounded-lg border-[6px] border-dashed border-[#8D0517]/95 bg-[#8D0517]/5"
                    style={{
                      left: spec.safeLeft - 18,
                      top: spec.safeTop - 18,
                      width: spec.safeWidth + 36,
                      height: spec.safeBottom - spec.safeTop + 36,
                    }}
                  >
                    <div className="absolute -bottom-11 right-0 rounded-md bg-[#8D0517] px-4 py-1 text-[22px] font-bold text-white shadow">
                      Текст виходить за безпечну зону!
                    </div>
                  </div>
                )}

                <div
                  ref={innerFlowRef}
                  className="pointer-events-none absolute z-30"
                  style={{
                    left: spec.safeLeft,
                    top: spec.safeTop,
                    width: spec.safeWidth,
                    color: innerVisuals.textColor,
                  }}
                >
                  {slide.layout === 'list' ? (
                    <div>
                      <EditableText
                        mode="plain"
                        ariaLabel="Заголовок списку"
                        placeholder="ПЛАН ЗАСІДАННЯ"
                        value={slide.listTitle}
                        onChange={(val) =>
                          onUpdateInner((prev) => ({ ...prev, listTitle: val }), true)
                        }
                        className="pointer-events-auto w-full"
                        style={{
                          fontFamily: '"Proba Pro", system-ui, sans-serif',
                          fontWeight: 700,
                          fontSize: `${INNER_LAYOUT.headingFontSize}px`,
                          lineHeight: `${INNER_LAYOUT.headingLineHeightPx}px`,
                          letterSpacing: '-0.05em',
                          fontVariantCaps: 'all-small-caps',
                          fontFeatureSettings: '"c2sc", "smcp"',
                          color: innerVisuals.accentColor,
                          marginBottom: `${INNER_LAYOUT.listTitleGap}px`,
                        }}
                      />

                      <div
                        className="flex flex-col"
                        style={{ gap: `${INNER_LAYOUT.listItemGap}px` }}
                      >
                        {slide.listItemsHtml.map((itemHtml, idx) => (
                          <div key={idx} className="group relative flex items-start">
                            <div
                              className="shrink-0 select-none"
                              style={{
                                width: `${
                                  slide.listStyle === 'numbered'
                                    ? INNER_LAYOUT.listNumberIndent
                                    : INNER_LAYOUT.listBulletIndent
                                }px`,
                                fontFamily:
                                  '"Reggae One Local", "Reggae One", "Proba Pro", sans-serif',
                                fontWeight: 400,
                                fontSize: `${
                                  slide.listStyle === 'numbered'
                                    ? INNER_LAYOUT.listNumberFontSize
                                    : INNER_LAYOUT.listBulletFontSize
                                }px`,
                                lineHeight: `${INNER_LAYOUT.bodyLineHeightPx}px`,
                                letterSpacing: '-0.05em',
                                color: innerVisuals.textColor,
                              }}
                            >
                              {slide.listStyle === 'numbered' ? `${idx + 1}.` : '-'}
                            </div>

                            <EditableText
                              mode="rich"
                              ariaLabel={`Пункт списку ${idx + 1}`}
                              placeholder="Введіть текст пункту..."
                              value={itemHtml}
                              onChange={(html) =>
                                onUpdateInner((prev) => {
                                  const next = [...prev.listItemsHtml];
                                  next[idx] = html;
                                  return { ...prev, listItemsHtml: next };
                                }, true)
                              }
                              className="pointer-events-auto min-w-0 flex-1"
                              style={{
                                fontFamily: '"Proba Pro", system-ui, sans-serif',
                                fontWeight: 400,
                                fontSize: `${INNER_LAYOUT.bodyFontSize}px`,
                                lineHeight: `${INNER_LAYOUT.bodyLineHeightPx}px`,
                                letterSpacing: '-0.05em',
                                color: innerVisuals.textColor,
                              }}
                            />

                            {slide.listItemsHtml.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateInner(
                                    (prev) => ({
                                      ...prev,
                                      listItemsHtml: prev.listItemsHtml.filter(
                                        (_, i) => i !== idx
                                      ),
                                    }),
                                    true
                                  )
                                }
                                title="Видалити пункт"
                                className="pointer-events-auto absolute -right-12 top-1 flex h-10 w-10 items-center justify-center rounded-full bg-[#8D0517]/90 text-white opacity-0 shadow transition hover:bg-[#AD091F] group-hover:opacity-100"
                              >
                                <Trash2 className="h-5 w-5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div>
                      {slide.blocks.slice(0, slide.blockCount).map((block, idx, arr) => (
                        <React.Fragment key={block.id}>
                          <div className="group/blk">
                            {block.heading.trim() !== '' ? (
                              <EditableText
                                mode="plain"
                                ariaLabel={`Підзаголовок блоку ${idx + 1}`}
                                placeholder="ПІДЗАГОЛОВОК БЛОКУ"
                                value={block.heading}
                                onChange={(val) =>
                                  onUpdateInner(
                                    (prev) => ({
                                      ...prev,
                                      blocks: prev.blocks.map((b) =>
                                        b.id === block.id ? { ...b, heading: val } : b
                                      ),
                                    }),
                                    true
                                  )
                                }
                                className="pointer-events-auto w-full"
                                style={{
                                  fontFamily: '"Proba Pro", system-ui, sans-serif',
                                  fontWeight: 700,
                                  fontSize: `${INNER_LAYOUT.headingFontSize}px`,
                                  lineHeight: `${INNER_LAYOUT.headingLineHeightPx}px`,
                                  letterSpacing: '-0.05em',
                                  fontVariantCaps: 'all-small-caps',
                                  fontFeatureSettings: '"c2sc", "smcp"',
                                  color: innerVisuals.accentColor,
                                  marginBottom: `${INNER_LAYOUT.blockHeadingGap}px`,
                                }}
                              />
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateInner(
                                    (prev) => ({
                                      ...prev,
                                      blocks: prev.blocks.map((b) =>
                                        b.id === block.id
                                          ? { ...b, heading: 'ПІДЗАГОЛОВОК' }
                                          : b
                                      ),
                                    }),
                                    true
                                  )
                                }
                                className="pointer-events-auto mb-2 rounded-full bg-black/10 px-4 py-1 text-[22px] font-bold opacity-0 transition hover:bg-black/20 group-hover/blk:opacity-80"
                                style={{ color: innerVisuals.accentColor }}
                              >
                                + Додати підзаголовок
                              </button>
                            )}

                            <EditableText
                              mode="rich"
                              ariaLabel={`Текст блоку ${idx + 1}`}
                              placeholder="Введіть або вставте текст блоку..."
                              value={block.bodyHtml}
                              onChange={(html) =>
                                onUpdateInner(
                                  (prev) => ({
                                    ...prev,
                                    blocks: prev.blocks.map((b) =>
                                      b.id === block.id ? { ...b, bodyHtml: html } : b
                                    ),
                                  }),
                                  true
                                )
                              }
                              className="pointer-events-auto w-full"
                              style={{
                                fontFamily: '"Proba Pro", system-ui, sans-serif',
                                fontWeight: 400,
                                fontSize: `${INNER_LAYOUT.bodyFontSize}px`,
                                lineHeight: `${INNER_LAYOUT.bodyLineHeightPx}px`,
                                letterSpacing: '-0.05em',
                                color: innerVisuals.textColor,
                              }}
                            />
                          </div>

                          {idx < arr.length - 1 && (
                            <div
                              style={{
                                marginTop: `${INNER_LAYOUT.blockDividerGapTop}px`,
                                marginBottom: `${INNER_LAYOUT.blockDividerGapBottom}px`,
                                height: `${INNER_LAYOUT.dividerHeight}px`,
                                backgroundColor: innerVisuals.dividerColor,
                                opacity: 0.9,
                              }}
                            />
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
          </div>

          {realPhoneSize && totalSlides > 1 && (
            <div className="mt-3 flex items-center justify-center gap-1.5">
              {slides.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectSlide(i)}
                  aria-label={`Слайд ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    i === slideIndex
                      ? 'w-3.5 bg-[#0075B2]'
                      : 'w-1.5 bg-white/35 hover:bg-white/60'
                  }`}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right Arrow (Next Slide OR Auto-Add New Slide when on Last Slide) */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onNextOrAddSlide}
          title={
            isLastSlide
              ? 'Додати новий слайд і перейти до нього (→)'
              : 'Перейти до наступного слайду (→)'
          }
          className={`group relative z-30 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full shadow-md transition hover:scale-105 sm:h-11 sm:w-11 ${surfaceBtnCls} ${
            isLastSlide
              ? 'hover:bg-[#F5B012] hover:text-[#03122E]'
              : 'hover:bg-[#1E8E96] hover:text-[#F7FAFF]'
          }`}
        >
          {isLastSlide ? (
            <Plus className="h-5 w-5 stroke-[2.5] sm:h-6 sm:w-6" />
          ) : (
            <ChevronRight className="h-5 w-5 sm:h-6 sm:w-6" />
          )}
        </button>

        {/* Right blurred neighboring slide (feathered fade, never hard-clipped) */}
        {showSidePreviews && (
          <div
            className="hidden shrink-0 items-center justify-start xl:flex"
            style={{ width: sideSlotW, height: sideH + 24 }}
          >
            {nextSlideObj && (
              <SideSlidePreview
                slide={nextSlideObj}
                slideIndex={slideIndex + 1}
                side="right"
                theme={theme}
                format={format}
                width={sideW}
                height={sideH}
                slotWidth={sideSlotW}
                onClick={() => onSelectSlide(slideIndex + 1)}
              />
            )}
          </div>
        )}
      </div>

      {/* Below-the-post Photo, Symbol & Mobile Settings Toolbar */}
      <div className="relative mt-2 flex w-full flex-wrap items-center justify-center gap-1.5 pb-1 sm:mt-3.5 sm:gap-2.5 sm:pb-0">
        {onOpenMobileSettings && (
          <button
            type="button"
            onClick={onOpenMobileSettings}
            title="Відкрити панель керування та експорту"
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-extrabold transition hover:bg-[#0D52BF] hover:text-[#F7FAFF] hover:shadow-md lg:hidden ${surfaceBtnCls}`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Налаштування
          </button>
        )}

        <button
          type="button"
          onClick={() => onOpenAssetPicker('add')}
          title="Додати фото з паку або з ПК на цей слайд"
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition hover:scale-[1.02] hover:bg-[#1E8E96] hover:text-[#F7FAFF] hover:shadow-md sm:gap-2 sm:px-4 ${surfaceBtnCls}`}
        >
          <ImagePlus className="h-4 w-4" />
          <span className="hidden sm:inline">
            {slidePhotos.length > 0 ? '+ Ще фото' : '+ Додати фото'}
          </span>
          <span className="sm:hidden">Фото</span>
        </button>

        {activePhoto && (
          <button
            type="button"
            onClick={() => onOpenAssetPicker('replace', activePhoto.uid)}
            className={`hidden cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition hover:bg-[#0075B2] hover:text-[#F7FAFF] hover:shadow-md sm:inline-flex ${surfaceBtnCls}`}
          >
            Замінити фото
          </button>
        )}

        {/* Quick-add Accent-Font Symbol (Reggae One) button + popover */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setSymbolPopoverOpen((v) => !v)}
            title="Додати символ акцентним шрифтом Reggae One на цей слайд"
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition hover:scale-[1.02] sm:px-4 ${
              symbolPopoverOpen
                ? 'bg-[#ED6B40] text-[#F7FAFF] shadow-md'
                : `${surfaceBtnCls} hover:bg-[#ED6B40] hover:text-[#F7FAFF] hover:shadow-md`
            }`}
          >
            <Sticker className="h-4 w-4" />
            <span className="hidden sm:inline">
              {slideStickers.length > 0 ? '+ Ще символ' : '+ Символ'}
            </span>
            <span className="sm:hidden">Символ</span>
          </button>

          {symbolPopoverOpen && (
            <div
              className={`fixed bottom-16 left-1/2 z-50 w-[min(92vw,18rem)] -translate-x-1/2 space-y-2.5 rounded-2xl p-3.5 shadow-2xl sm:absolute sm:bottom-12 sm:w-72 ${
                isLight
                  ? 'bg-[#FFFFFF] text-[#03122E] ring-1 ring-[#062159]/10'
                  : isTrian
                  ? 'bg-[#0C3F3B] text-[#EFFDFB] ring-1 ring-[#8DE97B]/35'
                  : 'bg-[#071A40] text-[#F7FAFF] ring-1 ring-[#0D52BF]/35'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider opacity-80">
                  Символ Reggae One
                </span>
                <button
                  type="button"
                  onClick={() => setSymbolPopoverOpen(false)}
                  className="cursor-pointer rounded-full p-1 opacity-70 transition hover:opacity-100"
                  aria-label="Закрити"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {STICKER_SYMBOLS.map((sym) => (
                  <button
                    key={sym.text}
                    type="button"
                    onClick={() => quickAddSymbol(sym.text)}
                    className={`cursor-pointer rounded-xl py-1.5 text-sm transition hover:bg-[#ED6B40] hover:text-[#F7FAFF] ${
                      isLight
                        ? 'bg-[#EAF0FF] text-[#062159]'
                        : isTrian
                        ? 'bg-[#0A3532] text-[#DDF7F3]'
                        : 'bg-[#03122E] text-[#F7FAFF]'
                    }`}
                    style={{ fontFamily: 'var(--font-reggae)' }}
                  >
                    {sym.label}
                  </button>
                ))}
              </div>

              <form
                className="flex gap-1.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  quickAddSymbol(quickSymbolText);
                }}
              >
                <input
                  type="text"
                  maxLength={8}
                  value={quickSymbolText}
                  onChange={(e) => setQuickSymbolText(e.target.value)}
                  placeholder="Свій символ (напр. 2027)..."
                  className={`flex-1 rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#ED6B40] ${
                    isLight
                      ? 'bg-[#EAF0FF] text-[#03122E] placeholder-[#5A678A]'
                      : isTrian
                      ? 'bg-[#0A3532] text-[#EFFDFB] placeholder-[#AEE3DD]/75'
                      : 'bg-[#03122E] text-[#F7FAFF] placeholder-[#70738B]'
                  }`}
                />
                <button
                  type="submit"
                  className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-extrabold transition hover:bg-[#ED6B40] hover:text-[#F7FAFF] ${
                    isLight
                      ? 'bg-[#EAF0FF] text-[#062159]'
                      : isTrian
                      ? 'bg-[#15635D] text-[#EFFDFB]'
                      : 'bg-[#03122E] text-[#DEE8FF]'
                  }`}
                >
                  +
                </button>
              </form>
            </div>
          )}
        </div>

        <div
          className={`hidden items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium md:inline-flex ${
            isLight
              ? 'bg-[#FFFFFF]/85 text-[#062159]/80 shadow-sm'
              : isTrian
              ? 'bg-[#0A3532]/85 text-[#DDF7F3] shadow-sm'
              : 'bg-[#062159]/80 text-[#DEE8FF]/85'
          }`}
        >
          <Move
            className={`h-3.5 w-3.5 shrink-0 ${
              isTrian ? 'text-[#8DE97B]' : 'text-[#0D52BF]'
            }`}
          />
          {slidePhotos.length > 0 || slideStickers.length > 0
            ? 'Перетягуйте фото й символи · 2× клік — замінити фото'
            : 'Клікніть по тексту для редагування · Ctrl+V'}
        </div>
      </div>
    </main>
  );
};
