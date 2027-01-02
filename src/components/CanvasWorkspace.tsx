import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bold,
  ChevronLeft,
  ChevronRight,
  FileText,
  ImagePlus,
  Maximize2,
  Minus,
  Moon,
  Move,
  PanelLeftOpen,
  Plus,
  Redo2,
  RotateCw,
  SlidersHorizontal,
  Smartphone,
  Sticker,
  Sun,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {
  COLORS,
  KS_LOGO_VARIANTS,
  STICKER_SYMBOLS,
  createId,
  getFormatSpec,
  isLightHex,
  resolveInnerSlideVisuals,
  type ColorHarmonyPreset,
  type KsLogoVariant,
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
import { ColorGuideWidget } from './ColorGuideWidget';
import {
  HEADLINE_OUTLINE_NUMBER_EXTRA_GAP_PX,
  HEADLINE_OUTLINE_STROKE_OUTSIDE_PX,
  computeCoverHeadlineLayout,
  resolveCoverHeadlineOutlineColors,
} from '../utils/coverHeadline';
import { resolvePublicUrl } from '../utils/publicUrl';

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

/** Physical active display width of a real phone (iPhone 12 class: ~68 mm = 2.677 in) */
const REAL_PHONE_WIDTH_INCHES = 68 / 25.4;

const STANDARD_BROWSER_ZOOMS = [
  0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5,
];
const STANDARD_OS_SCALES = [1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 3];

function snapToNearest(value: number, candidates: number[], maxRelErr = 0.08): number | null {
  let best = candidates[0];
  let bestErr = Math.abs(value - best) / best;
  for (const c of candidates) {
    const err = Math.abs(value - c) / c;
    if (err < bestErr) {
      bestErr = err;
      best = c;
    }
  }
  return bestErr <= maxRelErr ? best : null;
}

/**
 * Estimate the monitor's native OS display scale factor (independent of browser page zoom Ctrl+/Ctrl-)
 * and physical pixel width of a real 68 mm phone screen on this display.
 */
function estimateDisplayPhoneMetrics(): {
  screenKey: string;
  osDpr: number;
  targetPhysicalPx: number;
} {
  if (typeof window === 'undefined') {
    return { screenKey: '0x0', osDpr: 1, targetPhysicalPx: 290 };
  }
  const dpr = window.devicePixelRatio || 1;
  const sw = Math.max(window.screen?.width || 1440, window.screen?.height || 900);
  const sh = Math.min(window.screen?.width || 1440, window.screen?.height || 900);
  const screenKey = `${sw}x${sh}`;
  const isMac = /Mac|Macintosh/i.test(navigator.platform || navigator.userAgent || '');

  // Recover native OS scale factor by factoring out browser page zoom (outerWidth / innerWidth)
  let osDpr: number | null = null;
  const borderAllowance = isMac ? 0 : 16;
  const hasSideDevtools =
    window.outerWidth > 0 &&
    window.innerWidth > 0 &&
    window.outerWidth - window.innerWidth > 260 &&
    Math.abs(dpr - Math.round(dpr * 4) / 4) < 0.02;

  if (!hasSideDevtools && window.outerWidth > 200 && window.innerWidth > 200) {
    const rawZoom = (window.outerWidth - borderAllowance) / window.innerWidth;
    const snappedZoom = snapToNearest(rawZoom, STANDARD_BROWSER_ZOOMS, 0.07);
    if (snappedZoom) {
      osDpr = snapToNearest(dpr / snappedZoom, STANDARD_OS_SCALES, 0.12);
    }
  }

  // Fallback when DevTools or unusual window chrome obscures outerWidth
  if (!osDpr) {
    if (isMac && (sw === 1512 || sw === 1728 || sw === 1440 || sw === 1280 || sw === 1680)) {
      osDpr = 2;
    } else if (sw === 1536 && sh === 864) {
      osDpr = 1.25;
    } else if (sw === 1280 && sh === 720) {
      osDpr = 1.5;
    } else {
      osDpr = snapToNearest(dpr, STANDARD_OS_SCALES, 0.25) ?? 1;
    }
  }

  const physW = Math.round(sw * osDpr);

  // Estimate physical display PPI across laptops, Retina displays, and desktop monitors
  let ppi = 110;
  if (isMac && osDpr >= 1.9) {
    if (physW >= 5000) ppi = 218;      // 27" 5K iMac / Studio Display
    else if (physW >= 3000) ppi = 254; // 14.2" / 16.2" MacBook Pro Retina
    else ppi = 225;                    // 13.3" / 13.6" MacBook Air Retina
  } else if (osDpr >= 1.75) {
    if (physW >= 3800) ppi = osDpr >= 2.25 ? 282 : 163; // 15.6" 4K laptop vs 27" 4K monitor
    else if (physW >= 2500) ppi = 220; // 13"–14" QHD / 2.8K HiDPI laptop
    else ppi = 185;
  } else if (osDpr >= 1.15) {
    if (physW >= 3400) ppi = 155;      // 27"–32" 4K monitor at 150%
    else if (physW >= 2500) ppi = 195; // 14"–16" QHD / 2.5K laptop at 125–150%
    else if (physW >= 1900) ppi = osDpr >= 1.4 ? 157 : 141; // 14" vs 15.6" 1080p laptop
    else ppi = 135;
  } else {
    if (physW >= 3800) ppi = 138;      // 32" 4K desktop at 100%
    else if (physW >= 3400) ppi = 110; // 34" ultrawide 3440×1440
    else if (physW >= 2500) ppi = 109; // 27" QHD 2560×1440 desktop monitor
    else if (physW >= 1900) ppi = 96;  // 24" FHD 1920×1080 desktop monitor
    else ppi = 110;                    // Compact 14"–15.6" 768p/900p laptop
  }

  return {
    screenKey,
    osDpr,
    targetPhysicalPx: Math.round(REAL_PHONE_WIDTH_INCHES * ppi),
  };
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
  onQuickAddLogo: (variant: KsLogoVariant) => void;
  onOpenTextImport: () => void;
  onSelectSlide: (index: number) => void;
  onPrevSlide: () => void;
  onNextOrAddSlide: () => void;
  onDeleteSlide: (index: number) => void;
  onOverflowChange: (isOverflowing: boolean) => void;
  onApplyColorHarmony: (preset: ColorHarmonyPreset) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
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
  onQuickAddLogo,
  onOpenTextImport,
  onSelectSlide,
  onPrevSlide,
  onNextOrAddSlide,
  onDeleteSlide,
  onOverflowChange,
  onApplyColorHarmony,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const artboardRef = useRef<HTMLDivElement>(null);
  const slideTransitionRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const innerFlowRef = useRef<HTMLDivElement>(null);
  const symbolPopoverRef = useRef<HTMLDivElement>(null);
  const logoPopoverRef = useRef<HTMLDivElement>(null);
  const prevSlideIndexRef = useRef(slideIndex);
  const wheelAccRef = useRef(0);
  const wheelResetTimerRef = useRef<number | null>(null);
  const wheelCooldownUntilRef = useRef(0);
  const slideIndexRef = useRef(slideIndex);
  const totalSlidesRef = useRef(totalSlides);
  const onSelectSlideRef = useRef(onSelectSlide);
  slideIndexRef.current = slideIndex;
  totalSlidesRef.current = totalSlides;
  onSelectSlideRef.current = onSelectSlide;
  const [fitScale, setFitScale] = useState(0.5);
  const [realPhoneSize, setRealPhoneSize] = useState(false);
  const lockedDisplayRef = useRef<{
    screenKey: string;
    osDpr: number;
    targetPhysicalPx: number;
  } | null>(null);
  const [phoneViewportMetrics, setPhoneViewportMetrics] = useState<{
    cssWidthPx: number;
    zoomFactor: number;
  }>(() => {
    const m = estimateDisplayPhoneMetrics();
    const liveDpr =
      typeof window !== 'undefined'
        ? (window.devicePixelRatio || 1) * (window.visualViewport?.scale || 1)
        : 1;
    return {
      cssWidthPx: m.targetPhysicalPx / liveDpr,
      zoomFactor: liveDpr / m.osDpr,
    };
  });
  const [containerWidth, setContainerWidth] = useState(1000);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const [rotatingPhotoUid, setRotatingPhotoUid] = useState<string | null>(null);
  const [scalingPhotoUid, setScalingPhotoUid] = useState<string | null>(null);
  const [rotatingStickerId, setRotatingStickerId] = useState<string | null>(null);
  const [scalingStickerId, setScalingStickerId] = useState<string | null>(null);
  const [isScalingGroup, setIsScalingGroup] = useState(false);
  const [isRotatingGroup, setIsRotatingGroup] = useState(false);
  const [groupRotateDelta, setGroupRotateDelta] = useState(0);
  const [multiSelected, setMultiSelected] = useState<
    Array<{ kind: 'photo' | 'sticker'; id: string }>
  >([]);
  const [symbolPopoverOpen, setSymbolPopoverOpen] = useState(false);
  const [logoPopoverOpen, setLogoPopoverOpen] = useState(false);
  const [quickSymbolText, setQuickSymbolText] = useState('');
  const [isEditingHeadline, setIsEditingHeadline] = useState(false);
  const [editingBlockHeadingId, setEditingBlockHeadingId] = useState<string | null>(null);
  const [fontsLoadedTick, setFontsLoadedTick] = useState(0);

  useEffect(() => {
    let active = true;
    if ('fonts' in document) {
      document.fonts.ready.then(() => {
        if (active) setFontsLoadedTick((t) => t + 1);
      });
    }
    return () => {
      active = false;
    };
  }, []);

  const spec = getFormatSpec(format);
  const isLight = uiTheme === 'light';
  const isTrian = uiTheme === 'trian';
  const surfaceBtnCls = isLight
    ? 'bg-[#FFFFFF] text-[#062159] shadow-sm'
    : isTrian
    ? 'bg-[#15635D] text-[#EFFDFB] shadow-sm'
    : 'bg-[#071A40] text-[#DEE8FF] shadow-sm';

  // Strictly locked physical phone width (~68 mm):
  // - Never shrinks when resizing the browser window or sidebar
  // - Counter-scales inversely against browser page zoom (Ctrl+/Ctrl-) & pinch zoom
  //   so rendered physical millimeters stay identical across zoom levels & devices
  const realPhoneScale = phoneViewportMetrics.cssWidthPx / spec.width;
  const scale = realPhoneSize ? Math.max(0.08, realPhoneScale) : fitScale;
  const phoneBezelZoomInv = 1 / Math.max(0.25, phoneViewportMetrics.zoomFactor);

  const innerVisuals = useMemo(
    () => (slide.type === 'inner' ? resolveInnerSlideVisuals(slide, theme) : null),
    [slide, theme]
  );

  const slidePhotos: CoverPhoto[] = slide.photos ?? [];
  const slideStickers: StickerItem[] = slide.stickers ?? [];

  // Clear multi-selection & close popovers whenever switching slides
  useEffect(() => {
    setMultiSelected([]);
    setIsEditingHeadline(false);
    setEditingBlockHeadingId(null);
    setSymbolPopoverOpen(false);
    setLogoPopoverOpen(false);
  }, [slide.id]);

  // Auto-close Quick Symbol / Logo popovers when clicking or focusing outside (capture phase)
  useEffect(() => {
    if (!symbolPopoverOpen && !logoPopoverOpen) return;
    const closeIfOutside = (target: EventTarget | null) => {
      if (
        symbolPopoverOpen &&
        symbolPopoverRef.current &&
        target instanceof Node &&
        !symbolPopoverRef.current.contains(target)
      ) {
        setSymbolPopoverOpen(false);
      }
      if (
        logoPopoverOpen &&
        logoPopoverRef.current &&
        target instanceof Node &&
        !logoPopoverRef.current.contains(target)
      ) {
        setLogoPopoverOpen(false);
      }
    };
    const onPointerDown = (e: PointerEvent) => closeIfOutside(e.target);
    const onFocusIn = (e: FocusEvent) => closeIfOutside(e.target);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('focusin', onFocusIn, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('focusin', onFocusIn, true);
    };
  }, [symbolPopoverOpen, logoPopoverOpen]);

  // Precompute exact Cover Headline layout (outline, ПіДСУМКИ/І casing, '*' stars, +15px Й nudge)
  const coverHeadlineLayout = useMemo(() => {
    if (slide.type !== 'cover') return null;
    void fontsLoadedTick;
    return computeCoverHeadlineLayout({
      rawHeadline: slide.headline,
      headlineSize: slide.headlineSize,
      headlineLineHeightRatio: COVER_LAYOUT.headlineLineHeight,
      safeWidth: spec.safeWidth,
      safeRight: spec.safeRight,
      showMetadata: slide.showMetadata,
      metadata: slide.metadata,
      metaFontSize: COVER_LAYOUT.metaFontSize,
      rubric: theme.rubric,
      headlineOutline: slide.headlineOutline,
    });
  }, [slide, spec.safeWidth, spec.safeRight, theme.rubric, fontsLoadedTick]);

  const coverHeadlineOutlineColors = useMemo(() => {
    if (slide.type !== 'cover') return null;
    return resolveCoverHeadlineOutlineColors(
      theme.rubric,
      theme.coverTitleColor,
      slide.headlineOutlineColor
    );
  }, [slide, theme.rubric, theme.coverTitleColor]);
  useEffect(() => {
    const prevIdx = prevSlideIndexRef.current;
    prevSlideIndexRef.current = slideIndex;
    if (!realPhoneSize || prevIdx === slideIndex) return;
    const el = slideTransitionRef.current;
    if (!el || typeof el.animate !== 'function') return;
    const dir = slideIndex > prevIdx ? 1 : -1;
    el.getAnimations?.().forEach((anim) => anim.cancel());
    el.animate(
      [
        { transform: `translate3d(${dir * 34}px, 0, 0)`, opacity: 0.62 },
        { transform: 'translate3d(0, 0, 0)', opacity: 1 },
      ],
      {
        duration: 300,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      }
    );
  }, [slideIndex, realPhoneSize]);

  // Mouse wheel / trackpad slide scrolling in Real Phone Size mode
  useEffect(() => {
    if (!realPhoneSize) return;
    const stageEl = containerRef.current;
    if (!stageEl) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('input, textarea, select')) return;

      const primaryDelta =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (primaryDelta === 0) return;

      e.preventDefault();

      const now = Date.now();
      if (now < wheelCooldownUntilRef.current) {
        return;
      }

      // Reset accumulator if user changed scroll direction
      if (
        wheelAccRef.current !== 0 &&
        Math.sign(wheelAccRef.current) !== Math.sign(primaryDelta)
      ) {
        wheelAccRef.current = 0;
      }

      wheelAccRef.current += primaryDelta;

      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
      }
      wheelResetTimerRef.current = window.setTimeout(() => {
        wheelAccRef.current = 0;
      }, 180);

      const WHEEL_THRESHOLD = 28;
      if (Math.abs(wheelAccRef.current) >= WHEEL_THRESHOLD) {
        const dir = wheelAccRef.current > 0 ? 1 : -1;
        wheelAccRef.current = 0;
        const curr = slideIndexRef.current;
        const total = totalSlidesRef.current;
        const nextIdx = curr + dir;
        if (nextIdx >= 0 && nextIdx < total) {
          wheelCooldownUntilRef.current = now + 260;
          onSelectSlideRef.current(nextIdx);
        }
      }
    };

    stageEl.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      stageEl.removeEventListener('wheel', handleWheel);
      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
        wheelResetTimerRef.current = null;
      }
      wheelAccRef.current = 0;
    };
  }, [realPhoneSize]);

  // Filter multi-selection against items currently present on this slide
  const validMultiSelected = useMemo(
    () =>
      multiSelected.filter((item) =>
        item.kind === 'photo'
          ? slidePhotos.some((p) => p.uid === item.id)
          : slideStickers.some((s) => s.id === item.id)
      ),
    [multiSelected, slidePhotos, slideStickers]
  );

  const isMultiMode = validMultiSelected.length >= 2;
  const selectedPhotoIdSet = useMemo(() => {
    const set = new Set<string>();
    for (const item of validMultiSelected) {
      if (item.kind === 'photo') set.add(item.id);
    }
    if (!isMultiMode && selectedPhotoUid && slidePhotos.some((p) => p.uid === selectedPhotoUid)) {
      set.add(selectedPhotoUid);
    }
    return set;
  }, [validMultiSelected, isMultiMode, selectedPhotoUid, slidePhotos]);

  const selectedStickerIdSet = useMemo(() => {
    const set = new Set<string>();
    for (const item of validMultiSelected) {
      if (item.kind === 'sticker') set.add(item.id);
    }
    if (!isMultiMode && selectedStickerId && slideStickers.some((s) => s.id === selectedStickerId)) {
      set.add(selectedStickerId);
    }
    return set;
  }, [validMultiSelected, isMultiMode, selectedStickerId, slideStickers]);

  // Combined bounding box for multi-selected photos & stickers
  const groupBounds = useMemo(() => {
    if (!isMultiMode) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const item of validMultiSelected) {
      if (item.kind === 'photo') {
        const p = slidePhotos.find((x) => x.uid === item.id);
        if (!p) continue;
        const half = Math.max(110, Math.round((PHOTO_BASE_BOX * p.scale * 0.72) / 2));
        minX = Math.min(minX, p.x - half);
        minY = Math.min(minY, p.y - half);
        maxX = Math.max(maxX, p.x + half);
        maxY = Math.max(maxY, p.y + half);
      } else {
        const st = slideStickers.find((x) => x.id === item.id);
        if (!st) continue;
        const fontSize = Math.max(44, Math.round(STICKER_BASE_FONT_SIZE * st.scale));
        const strokePad = st.withCutout ? STICKER_FIXED_STROKE_OUTSIDE_PX * 2 : 12;
        const halfW =
          (Math.max(fontSize * 0.9, st.text.length * fontSize * 0.65) + strokePad * 2) / 2;
        const halfH = (fontSize * 1.15 + strokePad * 2) / 2;
        minX = Math.min(minX, st.x - halfW);
        minY = Math.min(minY, st.y - halfH);
        maxX = Math.max(maxX, st.x + halfW);
        maxY = Math.max(maxY, st.y + halfH);
      }
    }
    if (!Number.isFinite(minX)) return null;
    const pad = 18;
    const x = minX - pad;
    const y = minY - pad;
    const w = maxX - minX + pad * 2;
    const h = maxY - minY + pad * 2;
    return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 };
  }, [isMultiMode, validMultiSelected, slidePhotos, slideStickers]);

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
        kind: 'photo-rotate';
        photoUid: string;
        slideType: 'cover' | 'inner';
        centerX: number;
        centerY: number;
        startPointerAngle: number;
        origRotation: number;
      }
    | {
        kind: 'photo-scale';
        photoUid: string;
        slideType: 'cover' | 'inner';
        centerX: number;
        centerY: number;
        startDist: number;
        origScale: number;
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
    | {
        kind: 'sticker-rotate';
        stickerId: string;
        slideType: 'cover' | 'inner';
        centerX: number;
        centerY: number;
        startPointerAngle: number;
        origRotation: number;
      }
    | {
        kind: 'sticker-scale';
        stickerId: string;
        slideType: 'cover' | 'inner';
        centerX: number;
        centerY: number;
        startDist: number;
        origScale: number;
      }
    | {
        kind: 'multi-move';
        slideType: 'cover' | 'inner';
        startClientX: number;
        startClientY: number;
        photos: Array<{ uid: string; origX: number; origY: number }>;
        stickers: Array<{ id: string; origX: number; origY: number }>;
      }
    | {
        kind: 'multi-rotate';
        slideType: 'cover' | 'inner';
        centerX: number;
        centerY: number;
        startPointerAngle: number;
        photos: Array<{ uid: string; origX: number; origY: number; origRotation: number }>;
        stickers: Array<{ id: string; origX: number; origY: number; origRotation: number }>;
      }
    | {
        kind: 'multi-scale';
        slideType: 'cover' | 'inner';
        centerX: number;
        centerY: number;
        startDist: number;
        photos: Array<{ uid: string; origX: number; origY: number; origScale: number }>;
        stickers: Array<{ id: string; origX: number; origY: number; origScale: number }>;
      }
    | null
  >(null);

  // Lock real physical phone size invariant to browser page zoom (Ctrl+/Ctrl-), pinch zoom,
  // and window resize — only recalculates native PPI when moved to a different monitor
  useEffect(() => {
    const syncPhysicalPhoneSize = () => {
      const sw = Math.max(window.screen?.width || 1440, window.screen?.height || 900);
      const sh = Math.min(window.screen?.width || 1440, window.screen?.height || 900);
      const key = `${sw}x${sh}`;
      if (!lockedDisplayRef.current || lockedDisplayRef.current.screenKey !== key) {
        lockedDisplayRef.current = estimateDisplayPhoneMetrics();
      }
      const { osDpr, targetPhysicalPx } = lockedDisplayRef.current;
      const liveDpr =
        (window.devicePixelRatio || 1) * (window.visualViewport?.scale || 1);
      setPhoneViewportMetrics({
        cssWidthPx: targetPhysicalPx / liveDpr,
        zoomFactor: liveDpr / osDpr,
      });
    };

    syncPhysicalPhoneSize();
    window.addEventListener('resize', syncPhysicalPhoneSize);
    window.visualViewport?.addEventListener('resize', syncPhysicalPhoneSize);

    // Also subscribe to exact DPR media-query transitions (fires immediately on Ctrl+/Ctrl- zoom)
    let mqCleanup: (() => void) | null = null;
    const watchDpr = () => {
      mqCleanup?.();
      const mq = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      const onChange = () => {
        syncPhysicalPhoneSize();
        watchDpr();
      };
      mq.addEventListener('change', onChange);
      mqCleanup = () => mq.removeEventListener('change', onChange);
    };
    watchDpr();

    return () => {
      mqCleanup?.();
      window.removeEventListener('resize', syncPhysicalPhoneSize);
      window.visualViewport?.removeEventListener('resize', syncPhysicalPhoneSize);
    };
  }, []);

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
        includeCoverHeadline: slide.type === 'cover' && !isEditingHeadline,
      });
    };
    run();

    return () => {
      cancelled = true;
    };
  }, [slide, slideIndex, theme, format, isEditingHeadline]);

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

  // Keyboard ArrowLeft / ArrowRight navigation when not typing inside an editable element or modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'Escape') {
        setMultiSelected([]);
        onSelectPhoto(null);
        onSelectSticker(null);
        setSymbolPopoverOpen(false);
        setLogoPopoverOpen(false);
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedPhotoIdSet.size > 0 || selectedStickerIdSet.size > 0) {
          e.preventDefault();
          const pIds = new Set(selectedPhotoIdSet);
          const sIds = new Set(selectedStickerIdSet);
          if (slide.type === 'cover') {
            onUpdateCover((prev) => ({
              ...prev,
              photos: prev.photos.filter((p) => !pIds.has(p.uid)),
              stickers: prev.stickers.filter((st) => !sIds.has(st.id)),
            }));
          } else {
            onUpdateInner((prev) => ({
              ...prev,
              photos: (prev.photos ?? []).filter((p) => !pIds.has(p.uid)),
              stickers: (prev.stickers ?? []).filter((st) => !sIds.has(st.id)),
            }));
          }
          setMultiSelected([]);
          onSelectPhoto(null);
          onSelectSticker(null);
          return;
        }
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
  }, [
    slide.type,
    slideIndex,
    selectedPhotoIdSet,
    selectedStickerIdSet,
    onPrevSlide,
    onNextOrAddSlide,
    onSelectPhoto,
    onSelectSticker,
    onUpdateCover,
    onUpdateInner,
  ]);

  // Global pointer move / up listeners for photo & sticker dragging
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const ds = dragStateRef.current;
      if (!ds) return;

      if (ds.kind === 'photo') {
        const dx = (e.clientX - ds.startClientX) / scale;
        const dy = (e.clientY - ds.startClientY) / scale;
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
      } else if (ds.kind === 'photo-rotate') {
        const rect = artboardRef.current?.getBoundingClientRect();
        if (!rect) return;
        const cx = (e.clientX - rect.left) / scale;
        const cy = (e.clientY - rect.top) / scale;
        const angle = Math.atan2(cy - ds.centerY, cx - ds.centerX);
        const deltaDeg = ((angle - ds.startPointerAngle) * 180) / Math.PI;
        let nextRot = ds.origRotation + deltaDeg;
        // Normalize into [-180, 180]
        nextRot = ((((nextRot + 180) % 360) + 360) % 360) - 180;
        nextRot = e.shiftKey ? Math.round(nextRot / 15) * 15 : Math.round(nextRot);

        if (ds.slideType === 'cover') {
          onUpdateCover((prev) => ({
            ...prev,
            photos: prev.photos.map((p) =>
              p.uid === ds.photoUid ? { ...p, rotation: nextRot } : p
            ),
          }));
        } else {
          onUpdateInner((prev) => ({
            ...prev,
            photos: (prev.photos ?? []).map((p) =>
              p.uid === ds.photoUid ? { ...p, rotation: nextRot } : p
            ),
          }));
        }
      } else if (ds.kind === 'photo-scale') {
        const rect = artboardRef.current?.getBoundingClientRect();
        if (!rect) return;
        const cx = (e.clientX - rect.left) / scale;
        const cy = (e.clientY - rect.top) / scale;
        const currDist = Math.max(20, Math.hypot(cx - ds.centerX, cy - ds.centerY));
        const ratio = currDist / ds.startDist;
        const nextScale = Number(
          Math.max(0.25, Math.min(2.8, ds.origScale * ratio)).toFixed(2)
        );
        if (ds.slideType === 'cover') {
          onUpdateCover((prev) => ({
            ...prev,
            photos: prev.photos.map((p) =>
              p.uid === ds.photoUid ? { ...p, scale: nextScale } : p
            ),
          }));
        } else {
          onUpdateInner((prev) => ({
            ...prev,
            photos: (prev.photos ?? []).map((p) =>
              p.uid === ds.photoUid ? { ...p, scale: nextScale } : p
            ),
          }));
        }
      } else if (ds.kind === 'sticker') {
        const dx = (e.clientX - ds.startClientX) / scale;
        const dy = (e.clientY - ds.startClientY) / scale;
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
      } else if (ds.kind === 'sticker-rotate') {
        const rect = artboardRef.current?.getBoundingClientRect();
        if (!rect) return;
        const cx = (e.clientX - rect.left) / scale;
        const cy = (e.clientY - rect.top) / scale;
        const angle = Math.atan2(cy - ds.centerY, cx - ds.centerX);
        const deltaDeg = ((angle - ds.startPointerAngle) * 180) / Math.PI;
        let nextRot = ds.origRotation + deltaDeg;
        nextRot = ((((nextRot + 180) % 360) + 360) % 360) - 180;
        nextRot = e.shiftKey ? Math.round(nextRot / 15) * 15 : Math.round(nextRot);

        if (ds.slideType === 'cover') {
          onUpdateCover((prev) => ({
            ...prev,
            stickers: prev.stickers.map((st) =>
              st.id === ds.stickerId ? { ...st, rotation: nextRot } : st
            ),
          }));
        } else {
          onUpdateInner((prev) => ({
            ...prev,
            stickers: (prev.stickers ?? []).map((st) =>
              st.id === ds.stickerId ? { ...st, rotation: nextRot } : st
            ),
          }));
        }
      } else if (ds.kind === 'sticker-scale') {
        const rect = artboardRef.current?.getBoundingClientRect();
        if (!rect) return;
        const cx = (e.clientX - rect.left) / scale;
        const cy = (e.clientY - rect.top) / scale;
        const currDist = Math.max(20, Math.hypot(cx - ds.centerX, cy - ds.centerY));
        const ratio = currDist / ds.startDist;
        const nextScale = Number(
          Math.max(0.45, Math.min(2.4, ds.origScale * ratio)).toFixed(2)
        );
        if (ds.slideType === 'cover') {
          onUpdateCover((prev) => ({
            ...prev,
            stickers: prev.stickers.map((st) =>
              st.id === ds.stickerId ? { ...st, scale: nextScale } : st
            ),
          }));
        } else {
          onUpdateInner((prev) => ({
            ...prev,
            stickers: (prev.stickers ?? []).map((st) =>
              st.id === ds.stickerId ? { ...st, scale: nextScale } : st
            ),
          }));
        }
      } else if (ds.kind === 'multi-move') {
        const dx = (e.clientX - ds.startClientX) / scale;
        const dy = (e.clientY - ds.startClientY) / scale;
        const photoMap = new Map(
          ds.photos.map((p) => [p.uid, { x: Math.round(p.origX + dx), y: Math.round(p.origY + dy) }])
        );
        const stickerMap = new Map(
          ds.stickers.map((s) => [s.id, { x: Math.round(s.origX + dx), y: Math.round(s.origY + dy) }])
        );
        if (ds.slideType === 'cover') {
          onUpdateCover((prev) => ({
            ...prev,
            photos: prev.photos.map((p) => {
              const m = photoMap.get(p.uid);
              return m ? { ...p, x: m.x, y: m.y } : p;
            }),
            stickers: prev.stickers.map((st) => {
              const m = stickerMap.get(st.id);
              return m ? { ...st, x: m.x, y: m.y } : st;
            }),
          }));
        } else {
          onUpdateInner((prev) => ({
            ...prev,
            photos: (prev.photos ?? []).map((p) => {
              const m = photoMap.get(p.uid);
              return m ? { ...p, x: m.x, y: m.y } : p;
            }),
            stickers: (prev.stickers ?? []).map((st) => {
              const m = stickerMap.get(st.id);
              return m ? { ...st, x: m.x, y: m.y } : st;
            }),
          }));
        }
      } else if (ds.kind === 'multi-rotate') {
        const rect = artboardRef.current?.getBoundingClientRect();
        if (!rect) return;
        const cx = (e.clientX - rect.left) / scale;
        const cy = (e.clientY - rect.top) / scale;
        const angle = Math.atan2(cy - ds.centerY, cx - ds.centerX);
        let deltaDeg = ((angle - ds.startPointerAngle) * 180) / Math.PI;
        deltaDeg = ((((deltaDeg + 180) % 360) + 360) % 360) - 180;
        deltaDeg = e.shiftKey ? Math.round(deltaDeg / 15) * 15 : Math.round(deltaDeg);
        setGroupRotateDelta(deltaDeg);

        const rad = (deltaDeg * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const normRot = (r: number) =>
          Math.round(((((r + 180) % 360) + 360) % 360) - 180);

        const photoMap = new Map(
          ds.photos.map((p) => {
            const dx = p.origX - ds.centerX;
            const dy = p.origY - ds.centerY;
            return [
              p.uid,
              {
                x: Math.round(ds.centerX + dx * cos - dy * sin),
                y: Math.round(ds.centerY + dx * sin + dy * cos),
                rotation: normRot(p.origRotation + deltaDeg),
              },
            ];
          })
        );
        const stickerMap = new Map(
          ds.stickers.map((s) => {
            const dx = s.origX - ds.centerX;
            const dy = s.origY - ds.centerY;
            return [
              s.id,
              {
                x: Math.round(ds.centerX + dx * cos - dy * sin),
                y: Math.round(ds.centerY + dx * sin + dy * cos),
                rotation: normRot(s.origRotation + deltaDeg),
              },
            ];
          })
        );

        if (ds.slideType === 'cover') {
          onUpdateCover((prev) => ({
            ...prev,
            photos: prev.photos.map((p) => {
              const m = photoMap.get(p.uid);
              return m ? { ...p, x: m.x, y: m.y, rotation: m.rotation } : p;
            }),
            stickers: prev.stickers.map((st) => {
              const m = stickerMap.get(st.id);
              return m ? { ...st, x: m.x, y: m.y, rotation: m.rotation } : st;
            }),
          }));
        } else {
          onUpdateInner((prev) => ({
            ...prev,
            photos: (prev.photos ?? []).map((p) => {
              const m = photoMap.get(p.uid);
              return m ? { ...p, x: m.x, y: m.y, rotation: m.rotation } : p;
            }),
            stickers: (prev.stickers ?? []).map((st) => {
              const m = stickerMap.get(st.id);
              return m ? { ...st, x: m.x, y: m.y, rotation: m.rotation } : st;
            }),
          }));
        }
      } else if (ds.kind === 'multi-scale') {
        const rect = artboardRef.current?.getBoundingClientRect();
        if (!rect) return;
        const cx = (e.clientX - rect.left) / scale;
        const cy = (e.clientY - rect.top) / scale;
        const currDist = Math.max(24, Math.hypot(cx - ds.centerX, cy - ds.centerY));
        const ratio = Math.max(0.35, Math.min(2.6, currDist / ds.startDist));

        const photoMap = new Map(
          ds.photos.map((p) => [
            p.uid,
            {
              x: Math.round(ds.centerX + (p.origX - ds.centerX) * ratio),
              y: Math.round(ds.centerY + (p.origY - ds.centerY) * ratio),
              scale: Number(Math.max(0.25, Math.min(2.8, p.origScale * ratio)).toFixed(2)),
            },
          ])
        );
        const stickerMap = new Map(
          ds.stickers.map((s) => [
            s.id,
            {
              x: Math.round(ds.centerX + (s.origX - ds.centerX) * ratio),
              y: Math.round(ds.centerY + (s.origY - ds.centerY) * ratio),
              scale: Number(Math.max(0.45, Math.min(2.2, s.origScale * ratio)).toFixed(2)),
            },
          ])
        );

        if (ds.slideType === 'cover') {
          onUpdateCover((prev) => ({
            ...prev,
            photos: prev.photos.map((p) => {
              const m = photoMap.get(p.uid);
              return m ? { ...p, x: m.x, y: m.y, scale: m.scale } : p;
            }),
            stickers: prev.stickers.map((st) => {
              const m = stickerMap.get(st.id);
              return m ? { ...st, x: m.x, y: m.y, scale: m.scale } : st;
            }),
          }));
        } else {
          onUpdateInner((prev) => ({
            ...prev,
            photos: (prev.photos ?? []).map((p) => {
              const m = photoMap.get(p.uid);
              return m ? { ...p, x: m.x, y: m.y, scale: m.scale } : p;
            }),
            stickers: (prev.stickers ?? []).map((st) => {
              const m = stickerMap.get(st.id);
              return m ? { ...st, x: m.x, y: m.y, scale: m.scale } : st;
            }),
          }));
        }
      }
    };

    const onPointerUp = () => {
      if (dragStateRef.current) {
        dragStateRef.current = null;
        setIsDraggingPhoto(false);
        setRotatingPhotoUid(null);
        setScalingPhotoUid(null);
        setRotatingStickerId(null);
        setScalingStickerId(null);
        setIsScalingGroup(false);
        setIsRotatingGroup(false);
        setGroupRotateDelta(0);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [scale, onUpdateCover, onUpdateInner]);

  /** Exact hit-test topmost photo under pointer (returns null when clicking empty space) */
  const findExactPhotoAtClientPoint = (clientX: number, clientY: number): CoverPhoto | null => {
    if (slidePhotos.length === 0) return null;
    const rect = artboardRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const cx = (clientX - rect.left) / scale;
    const cy = (clientY - rect.top) / scale;

    // Check top-to-bottom (last drawn = topmost)
    for (let i = slidePhotos.length - 1; i >= 0; i--) {
      const p = slidePhotos[i];
      const half = (PHOTO_BASE_BOX * p.scale * 0.78) / 2;
      if (Math.abs(cx - p.x) <= half && Math.abs(cy - p.y) <= half) {
        return p;
      }
    }
    return null;
  };

  /** Current selection list seeded from single-select props if multiSelected is empty */
  const getSeededSelection = (): Array<{ kind: 'photo' | 'sticker'; id: string }> => {
    if (validMultiSelected.length > 0) return validMultiSelected;
    const seed: Array<{ kind: 'photo' | 'sticker'; id: string }> = [];
    if (selectedPhotoUid && slidePhotos.some((p) => p.uid === selectedPhotoUid)) {
      seed.push({ kind: 'photo', id: selectedPhotoUid });
    }
    if (selectedStickerId && slideStickers.some((s) => s.id === selectedStickerId)) {
      seed.push({ kind: 'sticker', id: selectedStickerId });
    }
    return seed;
  };

  const toggleItemInSelection = (kind: 'photo' | 'sticker', id: string) => {
    const base = getSeededSelection();
    const exists = base.some((it) => it.kind === kind && it.id === id);
    const next = exists
      ? base.filter((it) => !(it.kind === kind && it.id === id))
      : [...base, { kind, id }];
    setMultiSelected(next);
    const lastPhoto = [...next].reverse().find((it) => it.kind === 'photo');
    const lastSticker = [...next].reverse().find((it) => it.kind === 'sticker');
    onSelectPhoto(lastPhoto?.id ?? null);
    onSelectSticker(lastSticker?.id ?? null);
  };

  const startMultiMoveDrag = (
    e: React.PointerEvent,
    items: Array<{ kind: 'photo' | 'sticker'; id: string }>
  ) => {
    const photoSnaps = items
      .filter((it) => it.kind === 'photo')
      .map((it) => slidePhotos.find((p) => p.uid === it.id))
      .filter((p): p is CoverPhoto => !!p)
      .map((p) => ({ uid: p.uid, origX: p.x, origY: p.y }));
    const stickerSnaps = items
      .filter((it) => it.kind === 'sticker')
      .map((it) => slideStickers.find((s) => s.id === it.id))
      .filter((s): s is StickerItem => !!s)
      .map((s) => ({ id: s.id, origX: s.x, origY: s.y }));

    setIsDraggingPhoto(true);
    dragStateRef.current = {
      kind: 'multi-move',
      slideType: slide.type,
      startClientX: e.clientX,
      startClientY: e.clientY,
      photos: photoSnaps,
      stickers: stickerSnaps,
    };
  };

  const startMultiRotateDrag = (e: React.PointerEvent) => {
    if (!groupBounds || validMultiSelected.length < 2) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = artboardRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = (e.clientX - rect.left) / scale;
    const cy = (e.clientY - rect.top) / scale;
    const startPointerAngle = Math.atan2(cy - groupBounds.cy, cx - groupBounds.cx);

    const photoSnaps = validMultiSelected
      .filter((it) => it.kind === 'photo')
      .map((it) => slidePhotos.find((p) => p.uid === it.id))
      .filter((p): p is CoverPhoto => !!p)
      .map((p) => ({ uid: p.uid, origX: p.x, origY: p.y, origRotation: p.rotation }));
    const stickerSnaps = validMultiSelected
      .filter((it) => it.kind === 'sticker')
      .map((it) => slideStickers.find((s) => s.id === it.id))
      .filter((s): s is StickerItem => !!s)
      .map((s) => ({ id: s.id, origX: s.x, origY: s.y, origRotation: s.rotation }));

    setIsRotatingGroup(true);
    setGroupRotateDelta(0);
    dragStateRef.current = {
      kind: 'multi-rotate',
      slideType: slide.type,
      centerX: groupBounds.cx,
      centerY: groupBounds.cy,
      startPointerAngle,
      photos: photoSnaps,
      stickers: stickerSnaps,
    };
  };

  const resetSelectedGroupRotation = () => {
    if (validMultiSelected.length < 2) return;
    const pIds = new Set(
      validMultiSelected.filter((it) => it.kind === 'photo').map((it) => it.id)
    );
    const sIds = new Set(
      validMultiSelected.filter((it) => it.kind === 'sticker').map((it) => it.id)
    );
    if (slide.type === 'cover') {
      onUpdateCover((prev) => ({
        ...prev,
        photos: prev.photos.map((p) => (pIds.has(p.uid) ? { ...p, rotation: 0 } : p)),
        stickers: prev.stickers.map((st) =>
          sIds.has(st.id) ? { ...st, rotation: 0 } : st
        ),
      }));
    } else {
      onUpdateInner((prev) => ({
        ...prev,
        photos: (prev.photos ?? []).map((p) =>
          pIds.has(p.uid) ? { ...p, rotation: 0 } : p
        ),
        stickers: (prev.stickers ?? []).map((st) =>
          sIds.has(st.id) ? { ...st, rotation: 0 } : st
        ),
      }));
    }
  };

  const startMultiScaleDrag = (e: React.PointerEvent) => {
    if (!groupBounds || validMultiSelected.length < 2) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = artboardRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = (e.clientX - rect.left) / scale;
    const cy = (e.clientY - rect.top) / scale;
    const startDist = Math.max(
      24,
      Math.hypot(cx - groupBounds.cx, cy - groupBounds.cy)
    );

    const photoSnaps = validMultiSelected
      .filter((it) => it.kind === 'photo')
      .map((it) => slidePhotos.find((p) => p.uid === it.id))
      .filter((p): p is CoverPhoto => !!p)
      .map((p) => ({ uid: p.uid, origX: p.x, origY: p.y, origScale: p.scale }));
    const stickerSnaps = validMultiSelected
      .filter((it) => it.kind === 'sticker')
      .map((it) => slideStickers.find((s) => s.id === it.id))
      .filter((s): s is StickerItem => !!s)
      .map((s) => ({ id: s.id, origX: s.x, origY: s.y, origScale: s.scale }));

    setIsScalingGroup(true);
    dragStateRef.current = {
      kind: 'multi-scale',
      slideType: slide.type,
      centerX: groupBounds.cx,
      centerY: groupBounds.cy,
      startDist,
      photos: photoSnaps,
      stickers: stickerSnaps,
    };
  };

  /** Step-scale all multi-selected items proportionally around group center */
  const scaleSelectedGroupBy = (factor: number) => {
    if (!groupBounds || validMultiSelected.length < 2) return;
    const pIds = new Set(
      validMultiSelected.filter((it) => it.kind === 'photo').map((it) => it.id)
    );
    const sIds = new Set(
      validMultiSelected.filter((it) => it.kind === 'sticker').map((it) => it.id)
    );
    const cx = groupBounds.cx;
    const cy = groupBounds.cy;

    const mapPhoto = (p: CoverPhoto): CoverPhoto =>
      pIds.has(p.uid)
        ? {
            ...p,
            x: Math.round(cx + (p.x - cx) * factor),
            y: Math.round(cy + (p.y - cy) * factor),
            scale: Number(Math.max(0.25, Math.min(2.8, p.scale * factor)).toFixed(2)),
          }
        : p;
    const mapSticker = (st: StickerItem): StickerItem =>
      sIds.has(st.id)
        ? {
            ...st,
            x: Math.round(cx + (st.x - cx) * factor),
            y: Math.round(cy + (st.y - cy) * factor),
            scale: Number(Math.max(0.45, Math.min(2.2, st.scale * factor)).toFixed(2)),
          }
        : st;

    if (slide.type === 'cover') {
      onUpdateCover((prev) => ({
        ...prev,
        photos: prev.photos.map(mapPhoto),
        stickers: prev.stickers.map(mapSticker),
      }));
    } else {
      onUpdateInner((prev) => ({
        ...prev,
        photos: (prev.photos ?? []).map(mapPhoto),
        stickers: (prev.stickers ?? []).map(mapSticker),
      }));
    }
  };

  const deleteSelectedGroup = () => {
    if (selectedPhotoIdSet.size === 0 && selectedStickerIdSet.size === 0) return;
    const pIds = new Set(selectedPhotoIdSet);
    const sIds = new Set(selectedStickerIdSet);
    if (slide.type === 'cover') {
      onUpdateCover((prev) => ({
        ...prev,
        photos: prev.photos.filter((p) => !pIds.has(p.uid)),
        stickers: prev.stickers.filter((st) => !sIds.has(st.id)),
      }));
    } else {
      onUpdateInner((prev) => ({
        ...prev,
        photos: (prev.photos ?? []).filter((p) => !pIds.has(p.uid)),
        stickers: (prev.stickers ?? []).filter((st) => !sIds.has(st.id)),
      }));
    }
    setMultiSelected([]);
    onSelectPhoto(null);
    onSelectSticker(null);
  };

  const startPhotoDrag = (e: React.PointerEvent) => {
    const targetPhoto = findExactPhotoAtClientPoint(e.clientX, e.clientY);
    if (!targetPhoto) {
      // Clicked empty background -> clear selection unless Shift is held
      if (!e.shiftKey) {
        setMultiSelected([]);
        onSelectPhoto(null);
        onSelectSticker(null);
      }
      return;
    }

    e.preventDefault();
    if (e.shiftKey) {
      toggleItemInSelection('photo', targetPhoto.uid);
      return;
    }

    // If this photo is already part of a multi-selection, drag the whole group together!
    if (
      validMultiSelected.length >= 2 &&
      validMultiSelected.some((it) => it.kind === 'photo' && it.id === targetPhoto.uid)
    ) {
      startMultiMoveDrag(e, validMultiSelected);
      return;
    }

    setMultiSelected([{ kind: 'photo', id: targetPhoto.uid }]);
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

  const startPhotoRotate = (e: React.PointerEvent, photo: CoverPhoto) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = artboardRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = (e.clientX - rect.left) / scale;
    const cy = (e.clientY - rect.top) / scale;
    const startPointerAngle = Math.atan2(cy - photo.y, cx - photo.x);
    onSelectSticker(null);
    onSelectPhoto(photo.uid);
    setRotatingPhotoUid(photo.uid);
    dragStateRef.current = {
      kind: 'photo-rotate',
      photoUid: photo.uid,
      slideType: slide.type,
      centerX: photo.x,
      centerY: photo.y,
      startPointerAngle,
      origRotation: photo.rotation,
    };
  };

  const startPhotoScale = (e: React.PointerEvent, photo: CoverPhoto) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = artboardRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = (e.clientX - rect.left) / scale;
    const cy = (e.clientY - rect.top) / scale;
    const startDist = Math.max(24, Math.hypot(cx - photo.x, cy - photo.y));
    onSelectSticker(null);
    onSelectPhoto(photo.uid);
    setScalingPhotoUid(photo.uid);
    dragStateRef.current = {
      kind: 'photo-scale',
      photoUid: photo.uid,
      slideType: slide.type,
      centerX: photo.x,
      centerY: photo.y,
      startDist,
      origScale: photo.scale,
    };
  };

  const resetPhotoScale = (photoUid: string) => {
    if (slide.type === 'cover') {
      onUpdateCover((prev) => ({
        ...prev,
        photos: prev.photos.map((p) =>
          p.uid === photoUid ? { ...p, scale: 1 } : p
        ),
      }));
    } else {
      onUpdateInner((prev) => ({
        ...prev,
        photos: (prev.photos ?? []).map((p) =>
          p.uid === photoUid ? { ...p, scale: 1 } : p
        ),
      }));
    }
  };

  const startStickerRotate = (e: React.PointerEvent, sticker: StickerItem) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = artboardRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = (e.clientX - rect.left) / scale;
    const cy = (e.clientY - rect.top) / scale;
    const startPointerAngle = Math.atan2(cy - sticker.y, cx - sticker.x);
    onSelectPhoto(null);
    onSelectSticker(sticker.id);
    setRotatingStickerId(sticker.id);
    dragStateRef.current = {
      kind: 'sticker-rotate',
      stickerId: sticker.id,
      slideType: slide.type,
      centerX: sticker.x,
      centerY: sticker.y,
      startPointerAngle,
      origRotation: sticker.rotation,
    };
  };

  const resetStickerRotation = (stickerId: string) => {
    if (slide.type === 'cover') {
      onUpdateCover((prev) => ({
        ...prev,
        stickers: prev.stickers.map((st) =>
          st.id === stickerId ? { ...st, rotation: 0 } : st
        ),
      }));
    } else {
      onUpdateInner((prev) => ({
        ...prev,
        stickers: (prev.stickers ?? []).map((st) =>
          st.id === stickerId ? { ...st, rotation: 0 } : st
        ),
      }));
    }
  };

  const resetStickerScale = (stickerId: string) => {
    if (slide.type === 'cover') {
      onUpdateCover((prev) => ({
        ...prev,
        stickers: prev.stickers.map((st) =>
          st.id === stickerId ? { ...st, scale: 1 } : st
        ),
      }));
    } else {
      onUpdateInner((prev) => ({
        ...prev,
        stickers: (prev.stickers ?? []).map((st) =>
          st.id === stickerId ? { ...st, scale: 1 } : st
        ),
      }));
    }
  };

  const startStickerScale = (e: React.PointerEvent, sticker: StickerItem) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = artboardRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = (e.clientX - rect.left) / scale;
    const cy = (e.clientY - rect.top) / scale;
    const startDist = Math.max(24, Math.hypot(cx - sticker.x, cy - sticker.y));
    onSelectPhoto(null);
    onSelectSticker(sticker.id);
    setScalingStickerId(sticker.id);
    dragStateRef.current = {
      kind: 'sticker-scale',
      stickerId: sticker.id,
      slideType: slide.type,
      centerX: sticker.x,
      centerY: sticker.y,
      startDist,
      origScale: sticker.scale,
    };
  };

  const deletePhotoByUid = (uid: string) => {
    const remaining = slidePhotos.filter((p) => p.uid !== uid);
    if (slide.type === 'cover') {
      onUpdateCover((prev) => ({ ...prev, photos: remaining }));
    } else {
      onUpdateInner((prev) => ({ ...prev, photos: remaining }));
    }
    onSelectPhoto(remaining[remaining.length - 1]?.uid ?? null);
  };

  const startStickerDrag = (e: React.PointerEvent, sticker: StickerItem) => {
    e.preventDefault();
    e.stopPropagation();

    if (e.shiftKey) {
      toggleItemInSelection('sticker', sticker.id);
      return;
    }

    // If this sticker is already part of a multi-selection, drag the whole group together!
    if (
      validMultiSelected.length >= 2 &&
      validMultiSelected.some((it) => it.kind === 'sticker' && it.id === sticker.id)
    ) {
      startMultiMoveDrag(e, validMultiSelected);
      return;
    }

    setMultiSelected([{ kind: 'sticker', id: sticker.id }]);
    onSelectPhoto(null);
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
      className={`relative flex min-h-0 flex-1 flex-col items-center justify-between overflow-hidden px-2 py-2.5 select-none transition-colors duration-500 ease-out sm:justify-center sm:px-4 sm:py-4 ${
        isLight
          ? 'bg-[#E6EEFF]'
          : isTrian
          ? 'bg-[#10504B]'
          : 'bg-[#03122E]'
      }`}
    >
      {/* Cross-fading ambient radial glow layers (CSS gradients cannot interpolate directly) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(13,82,191,0.09),_transparent_62%)] transition-opacity duration-500 ease-out ${
          isLight ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(13,82,191,0.22),_transparent_58%)] transition-opacity duration-500 ease-out ${
          !isLight && !isTrian ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(141,233,123,0.22),_transparent_62%)] transition-opacity duration-500 ease-out ${
          isTrian ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Top status bar above artboard — compact mobile header on < lg, full status bar on desktop */}
      <div className="relative z-10 mb-2 flex w-full flex-wrap items-center justify-between gap-1.5 px-1 sm:mb-3 sm:gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Mobile KS brand mark */}
          <img
            src={resolvePublicUrl(
              uiTheme === 'light'
                ? 'ks-logo-light.svg'
                : uiTheme === 'trian'
                ? 'ks-logo-trian.svg'
                : 'ks-logo-dark.svg'
            )}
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

          {/* Undo (Ctrl+Z) & Redo (Ctrl+Shift+Z / Ctrl+Y) */}
          <div
            className={`inline-flex items-center gap-0.5 rounded-full p-0.5 shadow-sm ${
              isLight
                ? 'bg-[#FFFFFF]'
                : isTrian
                ? 'bg-[#0A3532]'
                : 'bg-[#071A40]'
            }`}
          >
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onUndo}
              disabled={!canUndo}
              title="Скасувати останню дію (Ctrl+Z)"
              aria-label="Скасувати (Ctrl+Z)"
              className={`flex h-6 w-6 items-center justify-center rounded-full transition sm:h-7 sm:w-7 ${
                canUndo
                  ? isLight
                    ? 'cursor-pointer text-[#062159] hover:bg-[#0075B2] hover:text-[#F7FAFF]'
                    : isTrian
                    ? 'cursor-pointer text-[#EFFDFB] hover:bg-[#8DE97B] hover:text-[#0A3532]'
                    : 'cursor-pointer text-[#DEE8FF] hover:bg-[#0D52BF] hover:text-[#F7FAFF]'
                  : isLight
                  ? 'cursor-not-allowed text-[#062159]/35'
                  : isTrian
                  ? 'cursor-not-allowed text-[#EFFDFB]/35'
                  : 'cursor-not-allowed text-[#DEE8FF]/35'
              }`}
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onRedo}
              disabled={!canRedo}
              title="Повернути скасовану дію (Ctrl+Shift+Z / Ctrl+Y)"
              aria-label="Повернути (Ctrl+Shift+Z)"
              className={`flex h-6 w-6 items-center justify-center rounded-full transition sm:h-7 sm:w-7 ${
                canRedo
                  ? isLight
                    ? 'cursor-pointer text-[#062159] hover:bg-[#0075B2] hover:text-[#F7FAFF]'
                    : isTrian
                    ? 'cursor-pointer text-[#EFFDFB] hover:bg-[#8DE97B] hover:text-[#0A3532]'
                    : 'cursor-pointer text-[#DEE8FF] hover:bg-[#0D52BF] hover:text-[#F7FAFF]'
                  : isLight
                  ? 'cursor-not-allowed text-[#062159]/35'
                  : isTrian
                  ? 'cursor-not-allowed text-[#EFFDFB]/35'
                  : 'cursor-not-allowed text-[#DEE8FF]/35'
              }`}
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Direct Delete Slide button right on the editing area (for Slide 2+) */}
          {slideIndex > 0 && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onDeleteSlide(slideIndex)}
              title="Видалити поточний слайд"
              aria-label="Видалити поточний слайд"
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold transition hover:bg-[#8D0517] hover:text-[#F7FAFF] sm:px-3 sm:py-1.5 sm:text-xs ${surfaceBtnCls}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Видалити слайд</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setRealPhoneSize((v) => !v)}
            title="Переглянути пост у фіксованому реальному фізичному розмірі екрана телефону (не залежить від масштабу сторінки та розміру вікна)"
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
      <div
        className={`relative flex w-full flex-1 items-center justify-center gap-1.5 sm:gap-4 ${
          realPhoneSize ? 'min-h-0 overflow-auto py-2' : 'sm:flex-none'
        }`}
      >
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
          aria-label="Попередній слайд"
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

        {/* Scaled Active Artboard Wrapper (with locked physical phone bezel in Real Phone Size mode) */}
        <div
          title={
            realPhoneSize && totalSlides > 1
              ? 'Прокручуйте коліщатком миші для перемикання слайдів'
              : undefined
          }
          style={
            realPhoneSize
              ? {
                  borderRadius: `${Math.round(24 * phoneBezelZoomInv)}px`,
                  paddingTop: `${Math.round(10 * phoneBezelZoomInv)}px`,
                  paddingLeft: `${Math.round(10 * phoneBezelZoomInv)}px`,
                  paddingRight: `${Math.round(10 * phoneBezelZoomInv)}px`,
                  paddingBottom: `${Math.round(14 * phoneBezelZoomInv)}px`,
                }
              : undefined
          }
          className={`relative z-20 flex shrink-0 flex-col items-center ${
            realPhoneSize
              ? isLight
                ? 'bg-[#03122E] shadow-[0_24px_60px_rgba(6,33,89,0.3)]'
                : isTrian
                ? 'bg-[#09322F] shadow-[0_24px_60px_rgba(5,32,29,0.58)]'
                : 'bg-[#0A1F4A] shadow-[0_28px_70px_rgba(0,0,0,0.75)]'
              : ''
          }`}
        >
          <div
            ref={artboardRef}
            className={`relative shrink-0 overflow-clip transition-shadow duration-200 ${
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
          <div ref={slideTransitionRef} className="h-full w-full will-change-transform">
          <div
            className="relative origin-top-left touch-none"
            style={{
              width: spec.width,
              height: spec.height,
              transform: `scale(${scale})`,
            }}
            onPointerDown={(e) => {
              startPhotoDrag(e);
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              const hit = findExactPhotoAtClientPoint(e.clientX, e.clientY);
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

            {/* Interactive Photo Selection Frame + Cursor Rotate & Corner Resize Handles (Cover + Inner Slides) */}
            {slidePhotos.map((photo) => {
              const isSelected = selectedPhotoIdSet.has(photo.uid);
              const isRotating = rotatingPhotoUid === photo.uid;
              const isScaling = scalingPhotoUid === photo.uid;
              if (!isSelected && !isRotating && !isScaling) return null;

              const boxSize = Math.max(
                220,
                Math.round(PHOTO_BASE_BOX * photo.scale * 0.72)
              );

              return (
                <div
                  key={photo.uid}
                  className={`pointer-events-none absolute rounded-2xl border-[3px] border-dashed ${
                    isRotating || isScaling ? 'z-[58]' : 'z-[55]'
                  } ${
                    isMultiMode ? 'border-[#F5B012]/90 bg-[#F5B012]/5' : 'border-[#0075B2]/80'
                  }`}
                  style={{
                    left: photo.x - boxSize / 2,
                    top: photo.y - boxSize / 2,
                    width: boxSize,
                    height: boxSize,
                    transform: `rotate(${photo.rotation}deg)`,
                  }}
                >
                  {/* Show single-photo rotate, corner resize & delete handles when NOT in multi-select mode */}
                  {!isMultiMode && (
                    <>
                      {/* Vertical connector stem + Top-Center Cursor Rotate Handle */}
                      <div className="pointer-events-none absolute -top-20 left-1/2 flex -translate-x-1/2 flex-col items-center">
                        <button
                          type="button"
                          onPointerDown={(e) => startPhotoRotate(e, photo)}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            if (slide.type === 'cover') {
                              onUpdateCover((prev) => ({
                                ...prev,
                                photos: prev.photos.map((p) =>
                                  p.uid === photo.uid ? { ...p, rotation: 0 } : p
                                ),
                              }));
                            } else {
                              onUpdateInner((prev) => ({
                                ...prev,
                                photos: (prev.photos ?? []).map((p) =>
                                  p.uid === photo.uid ? { ...p, rotation: 0 } : p
                                ),
                              }));
                            }
                          }}
                          title="Потягніть курсором, щоб повернути фото (Shift — крок 15° · 2× клік — 0°)"
                          aria-label="Повернути фото"
                          className={`pointer-events-auto flex h-14 w-14 touch-none items-center justify-center rounded-full shadow-xl transition ${
                            isRotating
                              ? 'scale-110 cursor-grabbing bg-[#F5B012] text-[#03122E] ring-4 ring-[#F5B012]/40'
                              : 'cursor-grab bg-[#062159] text-[#F7FAFF] hover:scale-110 hover:bg-[#F5B012] hover:text-[#03122E]'
                          }`}
                        >
                          <RotateCw className="h-7 w-7" />
                        </button>
                        <div className="h-6 w-[3px] bg-[#0075B2]/80" />
                        {isRotating && (
                          <span className="absolute -top-12 whitespace-nowrap rounded-full bg-[#03122E] px-3.5 py-1 font-mono text-[24px] font-bold text-[#F5B012] shadow-lg">
                            {photo.rotation}°
                          </span>
                        )}
                      </div>

                      {/* Top-Right Delete Photo button */}
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          deletePhotoByUid(photo.uid);
                        }}
                        title="Видалити фото"
                        aria-label="Видалити фото"
                        className="pointer-events-auto absolute -right-7 -top-7 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-[#8D0517] text-white shadow-lg transition hover:bg-[#AD091F]"
                      >
                        <Trash2 className="h-6 w-6" />
                      </button>

                      {/* Top-Left Corner Resize Handle */}
                      <button
                        type="button"
                        onPointerDown={(e) => startPhotoScale(e, photo)}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          resetPhotoScale(photo.uid);
                        }}
                        title="Потягніть за кут, щоб змінити розмір фото (2× клік — 100%)"
                        aria-label="Змінити розмір фото (верхній лівий кут)"
                        className={`pointer-events-auto absolute -left-5 -top-5 flex h-10 w-10 touch-none cursor-nwse-resize items-center justify-center rounded-full border-[3px] border-[#0075B2] shadow-lg transition ${
                          isScaling
                            ? 'scale-115 border-[#F5B012] bg-[#F5B012]'
                            : 'bg-[#F7FAFF] hover:scale-115 hover:border-[#F5B012] hover:bg-[#F5B012]'
                        }`}
                      />

                      {/* Bottom-Left Corner Resize Handle */}
                      <button
                        type="button"
                        onPointerDown={(e) => startPhotoScale(e, photo)}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          resetPhotoScale(photo.uid);
                        }}
                        title="Потягніть за кут, щоб змінити розмір фото (2× клік — 100%)"
                        aria-label="Змінити розмір фото (нижній лівий кут)"
                        className={`pointer-events-auto absolute -bottom-5 -left-5 flex h-10 w-10 touch-none cursor-nesw-resize items-center justify-center rounded-full border-[3px] border-[#0075B2] shadow-lg transition ${
                          isScaling
                            ? 'scale-115 border-[#F5B012] bg-[#F5B012]'
                            : 'bg-[#F7FAFF] hover:scale-115 hover:border-[#F5B012] hover:bg-[#F5B012]'
                        }`}
                      />

                      {/* Bottom-Right Primary Corner Resize Handle + Live % Badge */}
                      <button
                        type="button"
                        onPointerDown={(e) => startPhotoScale(e, photo)}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          resetPhotoScale(photo.uid);
                        }}
                        title="Потягніть, щоб збільшити або зменшити фото (2× клік — 100%)"
                        aria-label="Змінити розмір фото"
                        className={`pointer-events-auto absolute -bottom-7 -right-7 flex h-14 w-14 touch-none cursor-nwse-resize items-center justify-center rounded-full shadow-xl transition ${
                          isScaling
                            ? 'scale-115 bg-[#F5B012] text-[#03122E] ring-4 ring-[#F5B012]/40'
                            : 'bg-[#062159] text-[#F7FAFF] hover:scale-110 hover:bg-[#F5B012] hover:text-[#03122E]'
                        }`}
                      >
                        <Maximize2 className="h-7 w-7" />
                      </button>
                      {isScaling && (
                        <span className="pointer-events-none absolute -bottom-16 -right-4 whitespace-nowrap rounded-full bg-[#03122E] px-3.5 py-1 font-mono text-[24px] font-bold text-[#F5B012] shadow-lg">
                          {Math.round(photo.scale * 100)}%
                        </span>
                      )}
                    </>
                  )}
                </div>
              );
            })}

            {/* Combined Group Bounding Box + Top-Center Rotate, Corner Scale & Delete Handles when 2+ items Shift-selected */}
            {isMultiMode && groupBounds && (
              <div
                className="pointer-events-none absolute z-[60] rounded-3xl border-[4px] border-solid border-[#F5B012] bg-[#F5B012]/5 shadow-[0_0_0_2px_rgba(3,18,46,0.25)]"
                style={{
                  left: groupBounds.x,
                  top: groupBounds.y,
                  width: groupBounds.w,
                  height: groupBounds.h,
                }}
              >
                {/* Top-Left count badge */}
                <span className="absolute -top-11 left-0 whitespace-nowrap rounded-full bg-[#03122E] px-4 py-1 text-[22px] font-extrabold text-[#F5B012] shadow-lg">
                  Обрано: {validMultiSelected.length}
                </span>

                {/* Top-Center Group Rotate Handle */}
                <div className="pointer-events-none absolute -top-22 left-1/2 flex -translate-x-1/2 flex-col items-center">
                  <button
                    type="button"
                    onPointerDown={startMultiRotateDrag}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      resetSelectedGroupRotation();
                    }}
                    title="Потягніть курсором, щоб повернути всю групу (Shift — крок 15° · 2× клік — 0°)"
                    aria-label="Повернути виділену групу"
                    className={`pointer-events-auto flex h-14 w-14 touch-none items-center justify-center rounded-full shadow-xl transition ${
                      isRotatingGroup
                        ? 'scale-110 cursor-grabbing bg-[#F5B012] text-[#03122E] ring-4 ring-[#F5B012]/40'
                        : 'cursor-grab bg-[#062159] text-[#F7FAFF] hover:scale-110 hover:bg-[#F5B012] hover:text-[#03122E]'
                    }`}
                  >
                    <RotateCw className="h-7 w-7" />
                  </button>
                  <div className="h-7 w-[4px] bg-[#F5B012]" />
                  {isRotatingGroup && (
                    <span className="absolute -top-12 whitespace-nowrap rounded-full bg-[#03122E] px-3.5 py-1 font-mono text-[24px] font-bold text-[#F5B012] shadow-lg">
                      {groupRotateDelta > 0 ? `+${groupRotateDelta}°` : `${groupRotateDelta}°`}
                    </span>
                  )}
                </div>

                {/* Top-Right Delete Group button */}
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteSelectedGroup();
                  }}
                  title="Видалити всі виділені елементи (Delete)"
                  aria-label="Видалити виділену групу"
                  className="pointer-events-auto absolute -right-7 -top-7 flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-[#8D0517] text-white shadow-xl transition hover:scale-110 hover:bg-[#AD091F]"
                >
                  <Trash2 className="h-7 w-7" />
                </button>

                {/* Bottom-Right Corner Scale Handle */}
                <button
                  type="button"
                  onPointerDown={startMultiScaleDrag}
                  title="Потягніть курсором, щоб збільшити або зменшити всю групу"
                  aria-label="Масштабувати виділену групу"
                  className={`pointer-events-auto absolute -bottom-7 -right-7 flex h-14 w-14 touch-none items-center justify-center rounded-full shadow-xl transition ${
                    isScalingGroup
                      ? 'scale-115 cursor-nwse-resize bg-[#F5B012] text-[#03122E] ring-4 ring-[#F5B012]/40'
                      : 'cursor-nwse-resize bg-[#062159] text-[#F7FAFF] hover:scale-110 hover:bg-[#F5B012] hover:text-[#03122E]'
                  }`}
                >
                  <Maximize2 className="h-7 w-7" />
                </button>
              </div>
            )}

            {/* Interactive Accent-Font Sticker Hitboxes & Selection Frames (Cover + Inner Slides) */}
            {slideStickers.map((sticker) => {
              const isSelected = selectedStickerIdSet.has(sticker.id);
              const isRotatingSticker = rotatingStickerId === sticker.id;
              const isScalingSticker = scalingStickerId === sticker.id;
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
                  className={`absolute flex touch-none items-center justify-center ${
                    isRotatingSticker || isScalingSticker
                      ? 'z-[58]'
                      : isSelected
                      ? 'z-[55]'
                      : 'z-40'
                  } ${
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
                  {isSelected && !isMultiMode && (
                    <>
                      {/* Vertical connector stem + Top-Center Cursor Rotate Handle */}
                      <div className="pointer-events-none absolute -top-20 left-1/2 flex -translate-x-1/2 flex-col items-center">
                        <button
                          type="button"
                          onPointerDown={(e) => startStickerRotate(e, sticker)}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            resetStickerRotation(sticker.id);
                          }}
                          title="Потягніть курсором, щоб повернути символ (Shift — крок 15° · 2× клік — 0°)"
                          aria-label="Повернути символ"
                          className={`pointer-events-auto flex h-12 w-12 touch-none items-center justify-center rounded-full shadow-xl transition ${
                            isRotatingSticker
                              ? 'scale-110 cursor-grabbing bg-[#F5B012] text-[#03122E] ring-4 ring-[#F5B012]/40'
                              : 'cursor-grab bg-[#062159] text-[#F7FAFF] hover:scale-110 hover:bg-[#F5B012] hover:text-[#03122E]'
                          }`}
                        >
                          <RotateCw className="h-6 w-6" />
                        </button>
                        <div className="h-6 w-[3px] bg-[#F5B012]/85" />
                        {isRotatingSticker && (
                          <span className="absolute -top-12 whitespace-nowrap rounded-full bg-[#03122E] px-3.5 py-1 font-mono text-[24px] font-bold text-[#F5B012] shadow-lg">
                            {sticker.rotation}°
                          </span>
                        )}
                      </div>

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
                        aria-label="Видалити символ"
                        className="absolute -right-7 -top-7 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-[#8D0517] text-white shadow-lg transition hover:bg-[#AD091F]"
                      >
                        <Trash2 className="h-6 w-6" />
                      </button>

                      {/* Bottom-Right Sticker Resize Handle */}
                      <button
                        type="button"
                        onPointerDown={(e) => startStickerScale(e, sticker)}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          resetStickerScale(sticker.id);
                        }}
                        title="Потягніть, щоб змінити розмір символу (2× клік — 100%)"
                        aria-label="Змінити розмір символу"
                        className={`absolute -bottom-6 -right-6 flex h-12 w-12 touch-none cursor-nwse-resize items-center justify-center rounded-full shadow-lg transition ${
                          isScalingSticker
                            ? 'scale-115 bg-[#F5B012] text-[#03122E] ring-4 ring-[#F5B012]/40'
                            : 'bg-[#062159] text-[#F7FAFF] hover:scale-110 hover:bg-[#F5B012] hover:text-[#03122E]'
                        }`}
                      >
                        <Maximize2 className="h-5 w-5" />
                      </button>
                      {isScalingSticker && (
                        <span className="pointer-events-none absolute -bottom-16 -right-4 whitespace-nowrap rounded-full bg-[#03122E] px-3.5 py-1 font-mono text-[24px] font-bold text-[#F5B012] shadow-lg">
                          {Math.round(sticker.scale * 100)}%
                        </span>
                      )}
                    </>
                  )}
                </div>
              );
            })}

            {/* COVER OVERLAYS */}
            {slide.type === 'cover' && (
              <>
                {/* Clickable hitbox over the Cover "->" or "↓" arrow to jump to next slide */}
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
                    className="absolute z-[30] cursor-pointer rounded-2xl bg-transparent transition hover:bg-white/10 focus:outline-none"
                    style={
                      slide.arrowDirection === 'down'
                        ? {
                            left: spec.arrowX + 97,
                            top: spec.arrowY + 55,
                            width: 124,
                            height: 170,
                          }
                        : {
                            left: spec.arrowX - 10,
                            top: spec.arrowY + 75,
                            width: 245,
                            height: 215,
                          }
                    }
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

                  <div
                    className="pointer-events-none w-full text-right"
                    style={{
                      marginTop: `${coverHeadlineLayout?.extraTopOffsetPx ?? 0}px`,
                    }}
                  >
                    {isEditingHeadline ? (
                      <EditableText
                        mode="plain"
                        autoFocus
                        onBlurComplete={() => setIsEditingHeadline(false)}
                        ariaLabel="Заголовок обкладинки"
                        placeholder="ЗАГОЛОВОК"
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
                          color:
                            coverHeadlineLayout?.effectiveOutline && coverHeadlineOutlineColors
                              ? coverHeadlineOutlineColors.fill
                              : theme.coverTitleColor,
                          WebkitTextStroke:
                            coverHeadlineLayout?.effectiveOutline && coverHeadlineOutlineColors
                              ? `${HEADLINE_OUTLINE_STROKE_OUTSIDE_PX * 2}px ${coverHeadlineOutlineColors.stroke}`
                              : undefined,
                          paintOrder: coverHeadlineLayout?.effectiveOutline
                            ? 'stroke fill'
                            : undefined,
                          opacity: 1,
                        }}
                      />
                    ) : (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsEditingHeadline(true);
                        }}
                        aria-label="Заголовок обкладинки"
                        title="Клікніть, щоб редагувати заголовок (* — зірка акцентним шрифтом)"
                        className="ks-editable pointer-events-auto block w-full cursor-text bg-transparent text-right focus:outline-none"
                        style={{
                          height: `${Math.max(
                            coverHeadlineLayout?.headlineStep ?? 109,
                            Math.ceil(coverHeadlineLayout?.totalHeight ?? 109)
                          )}px`,
                        }}
                      >
                        {slide.headline.trim() ? (
                          <span className="sr-only">{slide.headline}</span>
                        ) : (
                          <span
                            className="block w-full text-right uppercase opacity-35"
                            style={{
                              fontFamily:
                                '"KyivType Sans", "Proba Pro", system-ui, sans-serif',
                              fontWeight: 900,
                              fontSize: `${Math.max(COVER_LAYOUT.headlineMinSize, Math.min(COVER_LAYOUT.headlineMaxSize, slide.headlineSize))}px`,
                              lineHeight: COVER_LAYOUT.headlineLineHeight,
                              letterSpacing: `${COVER_LAYOUT.headlineLetterSpacingEm}em`,
                              color: theme.coverTitleColor,
                            }}
                          >
                            ЗАГОЛОВОК
                          </span>
                        )}
                      </button>
                    )}
                  </div>

                  {slide.showNumber && (
                    <div
                      className="pointer-events-none w-full text-right"
                      style={{
                        marginTop: `${
                          COVER_LAYOUT.numberGap +
                          (coverHeadlineLayout?.effectiveOutline
                            ? HEADLINE_OUTLINE_NUMBER_EXTRA_GAP_PX
                            : 0)
                        }px`,
                      }}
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
                        placeholder="ЗАГОЛОВОК"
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
                              placeholder="тєкст тєкст тєкст"
                              value={itemHtml}
                              onChange={(html) =>
                                onUpdateInner((prev) => {
                                  const next = [...prev.listItemsHtml];
                                  next[idx] = html;
                                  return { ...prev, listItemsHtml: next };
                                }, true)
                              }
                              className="ks-rich-body pointer-events-auto min-w-0 flex-1"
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
                                aria-label={`Видалити пункт списку ${idx + 1}`}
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
                            {block.heading.trim() !== '' || editingBlockHeadingId === block.id ? (
                              <EditableText
                                mode="plain"
                                autoFocus={editingBlockHeadingId === block.id}
                                onBlurComplete={() =>
                                  setEditingBlockHeadingId((cur) =>
                                    cur === block.id ? null : cur
                                  )
                                }
                                ariaLabel={`Підзаголовок блоку ${idx + 1}`}
                                placeholder="ЗАГОЛОВОК"
                                value={block.heading}
                                onChange={(val) => {
                                  if (editingBlockHeadingId !== block.id) {
                                    setEditingBlockHeadingId(block.id);
                                  }
                                  onUpdateInner(
                                    (prev) => ({
                                      ...prev,
                                      blocks: prev.blocks.map((b) =>
                                        b.id === block.id ? { ...b, heading: val } : b
                                      ),
                                    }),
                                    true
                                  );
                                }}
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
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingBlockHeadingId(block.id);
                                }}
                                className="pointer-events-auto mb-2 cursor-pointer rounded-full bg-black/10 px-4 py-1 text-[22px] font-bold opacity-55 transition hover:bg-black/20 hover:opacity-100 focus-visible:opacity-100 group-hover/blk:opacity-90"
                                style={{ color: innerVisuals.accentColor }}
                              >
                                + Додати підзаголовок
                              </button>
                            )}

                            <EditableText
                              mode="rich"
                              ariaLabel={`Текст блоку ${idx + 1}`}
                              placeholder="тєкст тєкст тєкст"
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
                              className="ks-rich-body pointer-events-auto w-full"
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
          </div>

          {realPhoneSize && totalSlides > 1 && (() => {
            const dotSlotW = Math.min(18, Math.max(10, Math.floor(252 / totalSlides)));
            const pillW = Math.min(16, Math.max(8, dotSlotW - 2));
            const pillOffset = (dotSlotW - pillW) / 2;
            return (
              <div
                className="relative mt-3 flex items-center justify-center"
                style={{ width: totalSlides * dotSlotW, height: 14 }}
                aria-label="Навігація по слайдах"
              >
                {/* Smoothly gliding active indicator pill */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 top-1/2 h-1.5 rounded-full bg-[#0075B2] shadow-[0_0_8px_rgba(0,117,178,0.55)]"
                  style={{
                    width: pillW,
                    transform: `translate3d(${slideIndex * dotSlotW + pillOffset}px, -50%, 0)`,
                    transition:
                      'transform 340ms cubic-bezier(0.22, 1, 0.36, 1), width 260ms ease',
                  }}
                />
                {slides.map((s, i) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onSelectSlide(i)}
                    aria-label={`Слайд ${i + 1}`}
                    aria-current={i === slideIndex ? 'step' : undefined}
                    style={{ width: dotSlotW }}
                    className="group relative flex h-full shrink-0 cursor-pointer items-center justify-center"
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full transition-all duration-300 ${
                        i === slideIndex
                          ? 'scale-50 bg-transparent opacity-0'
                          : 'bg-white/35 opacity-100 group-hover:scale-125 group-hover:bg-white/70'
                      }`}
                    />
                  </button>
                ))}
              </div>
            );
          })()}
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
          aria-label={
            isLastSlide ? 'Додати новий слайд' : 'Наступний слайд'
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

      {/* Below-the-post Multi-Select Group Action Bar OR Standard Photo/Symbol Toolbar */}
      <div className="relative mt-2 flex w-full flex-wrap items-center justify-center gap-1.5 pb-1 sm:mt-3.5 sm:gap-2 sm:pl-[148px] sm:pr-[200px] sm:pb-0">
        {isMultiMode ? (
          <div
            className={`inline-flex flex-wrap items-center justify-center gap-1.5 rounded-full px-3 py-1.5 shadow-lg ${
              isLight
                ? 'bg-[#FFFFFF] text-[#03122E] ring-1 ring-[#F5B012]/60'
                : isTrian
                ? 'bg-[#0A3532] text-[#EFFDFB] ring-1 ring-[#8DE97B]/50'
                : 'bg-[#071A40] text-[#F7FAFF] ring-1 ring-[#F5B012]/50'
            }`}
          >
            <span className="rounded-full bg-[#F5B012] px-2.5 py-1 text-[11px] font-extrabold text-[#03122E]">
              Обрано: {validMultiSelected.length}
            </span>

            <button
              type="button"
              onClick={() => scaleSelectedGroupBy(0.9)}
              title="Зменшити виділену групу (-10%)"
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold transition hover:bg-[#1E8E96] hover:text-[#F7FAFF] ${surfaceBtnCls}`}
            >
              <Minus className="h-3.5 w-3.5" />
              Менше
            </button>

            <button
              type="button"
              onClick={() => scaleSelectedGroupBy(1.1)}
              title="Збільшити виділену групу (+10%)"
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold transition hover:bg-[#1E8E96] hover:text-[#F7FAFF] ${surfaceBtnCls}`}
            >
              <Plus className="h-3.5 w-3.5" />
              Більше
            </button>

            <button
              type="button"
              onClick={deleteSelectedGroup}
              title="Видалити всі виділені елементи (Delete)"
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold transition hover:bg-[#8D0517] hover:text-[#F7FAFF] ${surfaceBtnCls}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Видалити ({validMultiSelected.length})
            </button>

            <button
              type="button"
              onClick={() => {
                setMultiSelected([]);
                onSelectPhoto(null);
                onSelectSticker(null);
              }}
              title="Зняти виділення (Esc)"
              aria-label="Зняти виділення"
              className={`cursor-pointer rounded-full p-1 transition hover:bg-black/15`}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <>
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
          title="Додати фото з паку або з пристрою на цей слайд"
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

        {/* Quick-add KS Logo (all 5 official brandbook variants) button + popover */}
        <div ref={logoPopoverRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setSymbolPopoverOpen(false);
              setLogoPopoverOpen((v) => !v);
            }}
            title="Додати один із 5 офіційних варіантів логотипа КС НаУКМА"
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition hover:scale-[1.02] sm:px-4 ${
              logoPopoverOpen
                ? 'bg-[#0075B2] text-[#F7FAFF] shadow-md'
                : `${surfaceBtnCls} hover:bg-[#0075B2] hover:text-[#F7FAFF] hover:shadow-md`
            }`}
          >
            <Award className="h-4 w-4" />
            <span className="hidden sm:inline">+ Лого</span>
            <span className="sm:hidden">Лого</span>
          </button>

          {logoPopoverOpen && (
            <div
              className={`fixed bottom-16 left-1/2 z-50 w-[min(92vw,21rem)] -translate-x-1/2 space-y-2.5 rounded-2xl p-3.5 shadow-2xl sm:absolute sm:bottom-12 sm:w-80 ${
                isLight
                  ? 'bg-[#FFFFFF] text-[#03122E] ring-1 ring-[#062159]/10'
                  : isTrian
                  ? 'bg-[#0C3F3B] text-[#EFFDFB] ring-1 ring-[#8DE97B]/35'
                  : 'bg-[#071A40] text-[#F7FAFF] ring-1 ring-[#0D52BF]/35'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider opacity-80">
                  Логотип КС · 5 варіантів
                </span>
                <button
                  type="button"
                  onClick={() => setLogoPopoverOpen(false)}
                  className="cursor-pointer rounded-full p-1 opacity-70 transition hover:opacity-100"
                  aria-label="Закрити"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {KS_LOGO_VARIANTS.map((variant) => (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => {
                      onQuickAddLogo(variant);
                      setLogoPopoverOpen(false);
                    }}
                    title={variant.title}
                    aria-label={`Додати ${variant.title}`}
                    className="group flex cursor-pointer flex-col items-center gap-1 rounded-xl p-1 transition hover:scale-105 hover:ring-2 hover:ring-[#F5B012]"
                  >
                    <span
                      className={`flex h-11 w-full items-center justify-center rounded-lg p-1.5 shadow-sm ring-1 ring-black/10 ${
                        variant.previewBg === 'dark' ? 'bg-[#03122E]' : 'bg-[#F2F5FF]'
                      }`}
                    >
                      <img
                        src={resolvePublicUrl(variant.src)}
                        alt={variant.shortLabel}
                        className="max-h-full max-w-full object-contain"
                        draggable={false}
                      />
                    </span>
                    <span className="w-full truncate text-center text-[9px] font-bold opacity-85 group-hover:opacity-100">
                      {variant.shortLabel}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Quick-add Accent-Font Symbol (Reggae One) button + popover */}
        <div ref={symbolPopoverRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setLogoPopoverOpen(false);
              setSymbolPopoverOpen((v) => !v);
            }}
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
                  aria-label="Додати власний символ"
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
          className={`hidden items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium xl:inline-flex ${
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
            ? 'Shift + клік — кілька · Тягніть і крутіть'
            : 'Клікніть по тексту · Ctrl+V'}
        </div>
          </>
        )}
      </div>

      {/* Floating bottom-left Golden-Ratio Color Harmony Guide */}
      <ColorGuideWidget uiTheme={uiTheme} onApplyPreset={onApplyColorHarmony} />
    </main>
  );
};
