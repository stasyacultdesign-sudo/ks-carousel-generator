import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, X } from 'lucide-react';
import {
  COLORS,
  GROUP72_ASSET_ID,
  GROUP72_DEFAULT_COLORS,
  RUBRIC_PRESETS,
  contrastRatio,
  createDefaultInnerSlide,
  createDefaultProject,
  createId,
  getFormatSpec,
  isKsLogoAsset,
  isLightHex,
  resolveInnerSlideVisuals,
  resolveTheme,
  type ColorHarmonyPreset,
  type KsLogoVariant,
} from './constants/brandbook';
import { clearRenderCaches } from './engine/canvasRenderer';
import {
  exportCurrentSlidePng,
  exportCurrentSlideSvg,
  exportPostBundle,
  exportProjectDesignFile,
  importProjectDesignFile,
} from './engine/exporter';
import type {
  CanvasFormatId,
  CarouselProject,
  CoverPhoto,
  CoverSlide,
  InnerSlide,
  RubricConfigState,
  RubricId,
  UiTheme,
} from './types';
import {
  SIDEBAR_DEFAULT_WIDTH,
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_MIN_WIDTH,
  clearDraft,
  loadDraft,
  loadSidebarWidth,
  loadUiTheme,
  saveDraft,
  saveSidebarWidth,
  saveUiTheme,
} from './utils/storage';
import { Sidebar } from './components/Sidebar';
import { CanvasWorkspace } from './components/CanvasWorkspace';
import { AssetPickerModal } from './components/AssetPickerModal';
import { HelpContactWidget } from './components/HelpContactWidget';
import { TextImportModal } from './components/TextImportModal';
import {
  applyParsedTextToProject,
  type ParsedCarouselText,
} from './utils/carouselTextParser';
import { formatSlidesCount } from './utils/publicUrl';

const MAX_HISTORY_STEPS = 60;
const HISTORY_COALESCE_MS = 450;

interface ProjectHistoryState {
  present: CarouselProject;
  past: CarouselProject[];
  future: CarouselProject[];
  lastPushAt: number;
}

export default function App() {
  const [history, setHistory] = useState<ProjectHistoryState>(() => ({
    present: loadDraft(),
    past: [],
    future: [],
    lastPushAt: 0,
  }));
  const project = history.present;
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  /**
   * Drop-in project state setter with automatic Undo/Redo history:
   * - Ignores pure activeSlideIndex navigation changes
   * - Coalesces rapid continuous edits (dragging, resizing, rotating, typing) within 450ms into 1 step
   * - Always creates a distinct undo step for structural changes (rubric, format, slide add/delete)
   */
  const setProject = useCallback(
    (
      updater: CarouselProject | ((prev: CarouselProject) => CarouselProject)
    ) => {
      setHistory((prevState) => {
        const prev = prevState.present;
        const next =
          typeof updater === 'function' ? updater(prev) : updater;
        if (next === prev) return prevState;

        const contentChanged =
          next.config !== prev.config ||
          next.slides !== prev.slides ||
          next.edited !== prev.edited;

        if (!contentChanged) {
          return { ...prevState, present: next };
        }

        const now = Date.now();
        const isStructuralChange =
          next.slides.length !== prev.slides.length ||
          next.config.rubric !== prev.config.rubric ||
          next.config.format !== prev.config.format;

        const shouldPush =
          prevState.past.length === 0 ||
          isStructuralChange ||
          now - prevState.lastPushAt > HISTORY_COALESCE_MS;

        const nextPast = shouldPush
          ? [...prevState.past.slice(-(MAX_HISTORY_STEPS - 1)), prev]
          : prevState.past;

        return {
          present: next,
          past: nextPast,
          future: [],
          lastPushAt: now,
        };
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistory((prevState) => {
      if (prevState.past.length === 0) return prevState;
      const previous = prevState.past[prevState.past.length - 1];
      return {
        present: previous,
        past: prevState.past.slice(0, -1),
        future: [prevState.present, ...prevState.future].slice(
          0,
          MAX_HISTORY_STEPS
        ),
        lastPushAt: 0,
      };
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((prevState) => {
      if (prevState.future.length === 0) return prevState;
      const next = prevState.future[0];
      return {
        present: next,
        past: [...prevState.past, prevState.present].slice(-MAX_HISTORY_STEPS),
        future: prevState.future.slice(1),
        lastPushAt: 0,
      };
    });
  }, []);

  // Global Ctrl+Z / Cmd+Z (Undo) & Ctrl+Shift+Z / Ctrl+Y (Redo) — works on BOTH English & Ukrainian keyboard layouts via e.code!
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const target = e.target as HTMLElement | null;
      // Preserve native browser undo inside plain form inputs / textareas (search, Google Docs URL, etc.)
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
      ) {
        return;
      }

      const isUndo = e.code === 'KeyZ' && !e.shiftKey;
      const isRedo =
        (e.code === 'KeyZ' && e.shiftKey) || (e.code === 'KeyY' && !e.shiftKey);

      if (isUndo) {
        e.preventDefault();
        handleUndo();
      } else if (isRedo) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [handleUndo, handleRedo]);
  const [uiTheme, setUiTheme] = useState<UiTheme>(() => loadUiTheme());
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => loadSidebarWidth());
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [mobileSheetHalf, setMobileSheetHalf] = useState(false);
  const resizeStartRef = useRef<{ startX: number; startWidth: number } | null>(null);
  const [selectedPhotoUid, setSelectedPhotoUid] = useState<string | null>(null);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);
  const [assetPickerState, setAssetPickerState] = useState<{
    open: boolean;
    mode: 'add' | 'replace';
    replaceUid?: string;
  }>({ open: false, mode: 'add' });
  const [textImportOpen, setTextImportOpen] = useState(false);
  const [textImportResetKey, setTextImportResetKey] = useState(0);
  const [isInnerOverflowing, setIsInnerOverflowing] = useState(false);
  const [exportingState, setExportingState] = useState<{
    type: 'png' | 'svg' | 'post';
    progress?: string;
  } | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const theme = useMemo(() => resolveTheme(project.config), [project.config]);

  useEffect(() => {
    saveUiTheme(uiTheme);
  }, [uiTheme]);

  useEffect(() => {
    saveSidebarWidth(sidebarWidth);
  }, [sidebarWidth]);

  // Smooth desktop sidebar drag-resize listeners
  useEffect(() => {
    if (!isResizingSidebar) return;

    const onPointerMove = (e: PointerEvent) => {
      const start = resizeStartRef.current;
      if (!start) return;
      const maxAllowed = Math.min(SIDEBAR_MAX_WIDTH, Math.round(window.innerWidth * 0.52));
      const next = Math.max(
        SIDEBAR_MIN_WIDTH,
        Math.min(maxAllowed, Math.round(start.startWidth + (e.clientX - start.startX)))
      );
      setSidebarWidth(next);
    };

    const onPointerUp = () => {
      resizeStartRef.current = null;
      setIsResizingSidebar(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [isResizingSidebar]);

  const handleStartSidebarResize = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      resizeStartRef.current = { startX: e.clientX, startWidth: sidebarWidth };
      setIsResizingSidebar(true);
    },
    [sidebarWidth]
  );

  const latestProjectRef = useRef(project);
  latestProjectRef.current = project;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const res = saveDraft(project);
      if (!res.ok) {
        setStorageWarning(
          'Локальне сховище браузера переповнене (ймовірно через велике завантажене фото). Чернетка працює в пам’яті.'
        );
      } else {
        setStorageWarning(null);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [project]);

  // Flush draft immediately on reload/tab-close so rapid edits right before reload are never lost
  useEffect(() => {
    const flushDraft = () => {
      saveDraft(latestProjectRef.current);
    };
    window.addEventListener('beforeunload', flushDraft);
    window.addEventListener('pagehide', flushDraft);
    return () => {
      window.removeEventListener('beforeunload', flushDraft);
      window.removeEventListener('pagehide', flushDraft);
    };
  }, []);

  // Close mobile settings sheet on Escape
  useEffect(() => {
    if (!mobileSheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMobileSheetOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileSheetOpen]);

  const activeSlide = project.slides[project.activeSlideIndex] ?? project.slides[0];

  const themeTransitionTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (themeTransitionTimerRef.current !== null) {
        window.clearTimeout(themeTransitionTimerRef.current);
      }
      document.documentElement.classList.remove('ks-theme-transitioning');
    };
  }, []);

  const handleCycleUiTheme = useCallback(() => {
    document.documentElement.classList.add('ks-theme-transitioning');
    if (themeTransitionTimerRef.current !== null) {
      window.clearTimeout(themeTransitionTimerRef.current);
    }
    setUiTheme((prev) =>
      prev === 'light' ? 'dark' : prev === 'dark' ? 'trian' : 'light'
    );
    themeTransitionTimerRef.current = window.setTimeout(() => {
      document.documentElement.classList.remove('ks-theme-transitioning');
      themeTransitionTimerRef.current = null;
    }, 600);
  }, []);

  /** Switch canvas format (1080x1080, 1080x1350, 1080x1920) & rescale photo anchors proportionally */
  const handleSelectFormat = useCallback((nextFormat: CanvasFormatId) => {
    setProject((prev) => {
      if (prev.config.format === nextFormat) return prev;
      const oldSpec = getFormatSpec(prev.config.format);
      const newSpec = getFormatSpec(nextFormat);
      const yRatio = newSpec.height / oldSpec.height;
      const scaleRatio = newSpec.defaultPhotoScale / oldSpec.defaultPhotoScale;

      const rescalePhoto = (p: CoverPhoto): CoverPhoto => ({
        ...p,
        y: Math.round(p.y * yRatio),
        scale: Number(Math.max(0.35, Math.min(1.85, p.scale * scaleRatio)).toFixed(2)),
      });

      const nextSlides = prev.slides.map((slide) => {
        if (slide.type === 'cover') {
          return {
            ...slide,
            photos: slide.photos.map(rescalePhoto),
            stickers: slide.stickers.map((st) => ({
              ...st,
              y: Math.round(st.y * yRatio),
            })),
          };
        }
        return {
          ...slide,
          photos: (slide.photos ?? []).map(rescalePhoto),
          stickers: (slide.stickers ?? []).map((st) => ({
            ...st,
            y: Math.round(st.y * yRatio),
          })),
        };
      });

      return {
        ...prev,
        config: { ...prev.config, format: nextFormat },
        slides: nextSlides,
      };
    });
  }, []);

  /**
   * Switch rubric preset:
   * - Applies each rubric's distinct default text to untouched fields/slides
   * - Preserves any text the user has already edited
   */
  const handleSelectRubric = useCallback((rubric: RubricId) => {
    setProject((prev) => {
      if (prev.config.rubric === rubric) return prev;
      const defs = RUBRIC_PRESETS[rubric].defaults;

      const nextSlides = prev.slides.map((slide) => {
        if (slide.type === 'cover') {
          const nextShowNumber = prev.edited.coverNumber
            ? slide.showNumber
            : defs.showNumber;
          const rawNumberText = prev.edited.coverNumber
            ? slide.numberText
            : defs.numberText;
          return {
            ...slide,
            headline: prev.edited.coverHeadline ? slide.headline : defs.headline,
            numberText:
              nextShowNumber && !rawNumberText.trim()
                ? defs.numberText || '№ 2'
                : rawNumberText,
            showNumber: nextShowNumber,
            showMetadata: prev.edited.coverMetadata
              ? slide.showMetadata
              : defs.showMetadata,
          };
        }
        if (prev.edited.innerSlides[slide.id]) {
          return slide;
        }
        return {
          ...slide,
          layout: defs.defaultInnerLayout,
          listTitle: defs.listTitle,
          listItemsHtml: [...defs.listItemsHtml],
          blocks: defs.blocks.map((b, i) => ({
            id: slide.blocks[i]?.id ?? createId('blk'),
            heading: b.heading,
            bodyHtml: b.bodyHtml,
          })),
        };
      });

      return {
        ...prev,
        config: { ...prev.config, rubric },
        slides: nextSlides,
      };
    });
  }, []);

  const handleUpdateConfig = useCallback((patch: Partial<RubricConfigState>) => {
    setProject((prev) => ({
      ...prev,
      config: { ...prev.config, ...patch },
    }));
  }, []);

  const handleUpdateCover = useCallback(
    (
      updater: (prev: CoverSlide) => CoverSlide,
      editedField?: 'headline' | 'number' | 'metadata'
    ) => {
      setProject((prev) => {
        const first = prev.slides[0];
        if (!first || first.type !== 'cover') return prev;
        const nextCover = updater(first);
        const nextEdited = { ...prev.edited };
        if (editedField === 'headline') nextEdited.coverHeadline = true;
        if (editedField === 'number') nextEdited.coverNumber = true;
        if (editedField === 'metadata') nextEdited.coverMetadata = true;
        return {
          ...prev,
          slides: [nextCover, ...prev.slides.slice(1)],
          edited: nextEdited,
        };
      });
    },
    []
  );

  const handleUpdateInner = useCallback(
    (updater: (prev: InnerSlide) => InnerSlide, markEdited = false) => {
      setProject((prev) => {
        const idx = prev.activeSlideIndex;
        const target = prev.slides[idx];
        if (!target || target.type !== 'inner') return prev;
        const nextSlide = updater(target);
        const nextSlides = [...prev.slides];
        nextSlides[idx] = nextSlide;
        return {
          ...prev,
          slides: nextSlides,
          edited: markEdited
            ? {
                ...prev.edited,
                innerSlides: {
                  ...prev.edited.innerSlides,
                  [target.id]: true,
                },
              }
            : prev.edited,
        };
      });
    },
    []
  );

  const handleSelectSlide = useCallback((index: number) => {
    setSelectedStickerId(null);
    setSelectedPhotoUid(null);
    setProject((prev) => ({
      ...prev,
      activeSlideIndex: Math.max(0, Math.min(index, prev.slides.length - 1)),
    }));
  }, []);

  const handleAddSlide = useCallback(() => {
    setSelectedStickerId(null);
    setSelectedPhotoUid(null);
    setProject((prev) => {
      const newSlide = createDefaultInnerSlide(prev.config.rubric);
      const nextSlides = [...prev.slides, newSlide];
      return {
        ...prev,
        slides: nextSlides,
        activeSlideIndex: nextSlides.length - 1,
      };
    });
  }, []);

  const handleNextOrAddSlide = useCallback(() => {
    setSelectedStickerId(null);
    setSelectedPhotoUid(null);
    setProject((prev) => {
      if (prev.activeSlideIndex < prev.slides.length - 1) {
        return { ...prev, activeSlideIndex: prev.activeSlideIndex + 1 };
      }
      const newSlide = createDefaultInnerSlide(prev.config.rubric);
      const nextSlides = [...prev.slides, newSlide];
      return {
        ...prev,
        slides: nextSlides,
        activeSlideIndex: nextSlides.length - 1,
      };
    });
  }, []);

  const handlePrevSlide = useCallback(() => {
    setSelectedStickerId(null);
    setSelectedPhotoUid(null);
    setProject((prev) => ({
      ...prev,
      activeSlideIndex: Math.max(0, prev.activeSlideIndex - 1),
    }));
  }, []);

  const handleDuplicateSlide = useCallback((index: number) => {
    setProject((prev) => {
      const src = prev.slides[index];
      if (!src || src.type !== 'inner') return prev;
      const newId = createId('slide');
      const copy: InnerSlide = {
        ...src,
        id: newId,
        listItemsHtml: [...src.listItemsHtml],
        blocks: src.blocks.map((b) => ({ ...b, id: createId('blk') })),
        photos: (src.photos ?? []).map((p) => ({ ...p, uid: createId('photo') })),
        stickers: (src.stickers ?? []).map((st) => ({ ...st, id: createId('stk') })),
      };
      const nextSlides = [
        ...prev.slides.slice(0, index + 1),
        copy,
        ...prev.slides.slice(index + 1),
      ];
      return {
        ...prev,
        slides: nextSlides,
        activeSlideIndex: index + 1,
        edited: {
          ...prev.edited,
          innerSlides: {
            ...prev.edited.innerSlides,
            [newId]: true,
          },
        },
      };
    });
  }, []);

  const handleMoveSlide = useCallback((index: number, delta: -1 | 1) => {
    setProject((prev) => {
      const target = index + delta;
      if (index < 1 || target < 1 || target >= prev.slides.length) return prev;
      const nextSlides = [...prev.slides];
      const [moved] = nextSlides.splice(index, 1);
      nextSlides.splice(target, 0, moved);
      return {
        ...prev,
        slides: nextSlides,
        activeSlideIndex:
          prev.activeSlideIndex === index ? target : prev.activeSlideIndex,
      };
    });
  }, []);

  const handleDeleteSlide = useCallback((index: number) => {
    setProject((prev) => {
      if (index === 0 || prev.slides.length <= 1) return prev;
      const nextSlides = prev.slides.filter((_, i) => i !== index);
      const nextActive = Math.min(prev.activeSlideIndex, nextSlides.length - 1);
      return {
        ...prev,
        slides: nextSlides,
        activeSlideIndex: nextActive,
      };
    });
  }, []);

  const handleOpenAssetPicker = useCallback(
    (mode: 'add' | 'replace', replaceUid?: string) => {
      setAssetPickerState({ open: true, mode, replaceUid });
    },
    []
  );

  const handlePickPhoto = useCallback(
    (picked: { id: string; source: 'builtin' | 'upload'; src: string; label: string }) => {
      const spec = getFormatSpec(project.config.format);
      const isReplace = assetPickerState.mode === 'replace' && !!assetPickerState.replaceUid;

      const newUid = createId('photo');
      const focusUid = isReplace ? assetPickerState.replaceUid! : newUid;

      const isGroup72Pick = picked.id === GROUP72_ASSET_ID;
      const isKsLogoPick = isKsLogoAsset(picked);
      const applyToPhotos = (prevPhotos: CoverPhoto[]): CoverPhoto[] => {
        if (isReplace) {
          const targetUid = assetPickerState.replaceUid!;
          const found = prevPhotos.some((p) => p.uid === targetUid);
          if (found) {
            return prevPhotos.map((p) => {
              if (p.uid !== targetUid) return p;
              const wasKsLogo = isKsLogoAsset(p);
              return {
                ...p,
                id: picked.id,
                source: picked.source,
                src: picked.src,
                label: picked.label,
                cutoutSeed: p.cutoutSeed + 1,
                ...(isGroup72Pick
                  ? {
                      x: Math.round(spec.width / 2),
                      y: spec.height - 320,
                      scale: 1.04,
                      rotation: 0,
                      withCutout: false,
                      group72Colors: [...GROUP72_DEFAULT_COLORS] as [
                        string,
                        string,
                        string,
                        string,
                        string,
                      ],
                    }
                  : isKsLogoPick
                  ? {
                      group72Colors: undefined,
                      withCutout: false,
                      ...(wasKsLogo ? {} : { scale: 0.44, rotation: 0 }),
                    }
                  : {
                      group72Colors: undefined,
                      withCutout:
                        activeSlide.type === 'cover' ? undefined : p.withCutout,
                    }),
              };
            });
          }
        }
        // Add new photo / KS logo with smart default placement for Cover vs Inner slides
        const count = prevPhotos.length;
        const logoCount = prevPhotos.filter((p) => isKsLogoAsset(p)).length;
        const isInner = activeSlide.type === 'inner';
        const baseX = isGroup72Pick
          ? Math.round(spec.width / 2)
          : isKsLogoPick
          ? isInner
            ? spec.safeRight - 155
            : spec.safeLeft + 175
          : isInner
          ? spec.width - 250
          : spec.defaultPhotoX;
        const baseY = isGroup72Pick
          ? spec.height - 320
          : isKsLogoPick
          ? spec.height - (project.config.format === '1:1' ? 195 : 235)
          : isInner
          ? spec.height - 320
          : spec.defaultPhotoY;
        const baseScale = isGroup72Pick
          ? isInner
            ? 0.88
            : 1.04
          : isKsLogoPick
          ? 0.44
          : isInner
          ? 0.64
          : spec.defaultPhotoScale;
        const offsetX = isKsLogoPick
          ? logoCount * 64
          : isGroup72Pick || count === 0
          ? 0
          : count % 2 === 1
          ? isInner
            ? -240
            : 260
          : -140;
        const offsetY = isKsLogoPick
          ? -logoCount * 42
          : isGroup72Pick || count === 0
          ? 0
          : count % 2 === 1
          ? -110
          : 70;
        const innerDefaultCutout =
          isGroup72Pick || isKsLogoPick
            ? false
            : activeSlide.type === 'inner'
            ? resolveInnerSlideVisuals(activeSlide, theme).isDarkBg
            : undefined;
        const newPhoto: CoverPhoto = {
          uid: newUid,
          id: picked.id,
          source: picked.source,
          src: picked.src,
          label: picked.label,
          x: Math.min(spec.width - 140, Math.max(140, baseX + offsetX)),
          y: Math.min(spec.height - 140, Math.max(180, baseY + offsetY)),
          scale:
            isGroup72Pick || isKsLogoPick || count === 0
              ? baseScale
              : Number((baseScale * 0.78).toFixed(2)),
          rotation:
            isGroup72Pick || isKsLogoPick
              ? 0
              : count === 0
              ? -8
              : count % 2 === 1
              ? 9
              : -14,
          cutoutSeed: count + 1,
          whiteReplaceColor: COLORS.cutoutWhite,
          withCutout: innerDefaultCutout,
          ...(isGroup72Pick
            ? {
                group72Colors: [...GROUP72_DEFAULT_COLORS] as [
                  string,
                  string,
                  string,
                  string,
                  string,
                ],
              }
            : {}),
        };
        return [...prevPhotos, newPhoto];
      };

      if (activeSlide.type === 'cover') {
        handleUpdateCover((prev) => ({
          ...prev,
          photos: applyToPhotos(prev.photos),
        }));
      } else {
        handleUpdateInner((prev) => ({
          ...prev,
          photos: applyToPhotos(prev.photos ?? []),
        }));
      }
      setSelectedPhotoUid(focusUid);
    },
    [
      activeSlide,
      assetPickerState.mode,
      assetPickerState.replaceUid,
      handleUpdateCover,
      handleUpdateInner,
      project.config.format,
      theme,
    ]
  );

  const handleQuickAddLogo = useCallback(
    (variant: KsLogoVariant) => {
      const spec = getFormatSpec(project.config.format);
      const newUid = createId('photo');
      const isInner = activeSlide.type === 'inner';

      const appendLogo = (prevPhotos: CoverPhoto[]): CoverPhoto[] => {
        const logoCount = prevPhotos.filter((p) => isKsLogoAsset(p)).length;
        const baseX = isInner ? spec.safeRight - 155 : spec.safeLeft + 175;
        const baseY = spec.height - (project.config.format === '1:1' ? 195 : 235);
        const newLogo: CoverPhoto = {
          uid: newUid,
          id: variant.id,
          source: 'builtin',
          src: variant.src,
          label: variant.title,
          x: Math.min(spec.width - 140, Math.max(140, baseX + logoCount * 64)),
          y: Math.min(spec.height - 140, Math.max(180, baseY - logoCount * 42)),
          scale: 0.44,
          rotation: 0,
          cutoutSeed: prevPhotos.length + 1,
          whiteReplaceColor: COLORS.cutoutWhite,
          withCutout: false,
        };
        return [...prevPhotos, newLogo];
      };

      if (activeSlide.type === 'cover') {
        handleUpdateCover((prev) => ({ ...prev, photos: appendLogo(prev.photos) }));
      } else {
        handleUpdateInner((prev) => ({
          ...prev,
          photos: appendLogo(prev.photos ?? []),
        }));
      }
      setSelectedStickerId(null);
      setSelectedPhotoUid(newUid);
    },
    [activeSlide, handleUpdateCover, handleUpdateInner, project.config.format]
  );

  const handleExportPng = useCallback(async () => {
    setExportingState({ type: 'png' });
    try {
      await exportCurrentSlidePng(project, project.activeSlideIndex);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Помилка експорту PNG');
    } finally {
      setExportingState(null);
    }
  }, [project]);

  const handleExportSvg = useCallback(async () => {
    setExportingState({ type: 'svg' });
    try {
      await exportCurrentSlideSvg(project, project.activeSlideIndex);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Помилка експорту SVG');
    } finally {
      setExportingState(null);
    }
  }, [project]);

  const handleExportPost = useCallback(async () => {
    setExportingState({ type: 'post', progress: `0/${project.slides.length}` });
    try {
      await exportPostBundle(project, (curr, total) => {
        setExportingState({ type: 'post', progress: `${curr}/${total}` });
      });
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Помилка формування поста');
    } finally {
      setExportingState(null);
    }
  }, [project]);

  const handleExportDesign = useCallback(() => {
    try {
      exportProjectDesignFile(project);
      setImportNotice({
        type: 'success',
        message: 'Файл проєкту (.ksdesign) збережено — можна передати іншій людині!',
      });
      window.setTimeout(() => setImportNotice(null), 4200);
    } catch (err) {
      setImportNotice({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Не вдалося зберегти файл проєкту',
      });
    }
  }, [project]);

  const handleImportDesign = useCallback(async (file: File) => {
    try {
      const imported = await importProjectDesignFile(file);
      clearRenderCaches();
      setSelectedStickerId(null);
      setSelectedPhotoUid(null);
      setProject(imported);
      setImportNotice({
        type: 'success',
        message: `Дизайн завантажено (${formatSlidesCount(imported.slides.length)}) — готовий до редагування!`,
      });
      window.setTimeout(() => setImportNotice(null), 4500);
    } catch (err) {
      setImportNotice({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Помилка імпорту дизайну',
      });
      window.setTimeout(() => setImportNotice(null), 5500);
    }
  }, []);

  const handleClearAll = useCallback(() => {
    clearDraft();
    clearRenderCaches();
    setSelectedStickerId(null);
    setSelectedPhotoUid(null);
    setTextImportResetKey((k) => k + 1);
    setProject(createDefaultProject());
  }, [setProject]);

  const handleApplyParsedText = useCallback((parsed: ParsedCarouselText) => {
    setSelectedStickerId(null);
    setSelectedPhotoUid(null);
    setProject((prev) => applyParsedTextToProject(prev, parsed));
  }, []);

  /**
   * Apply a curated 2-color or 3-color brandbook harmony (2-Color Duo, Golden Ratio, Triad, or KS Navy):
   * - base -> Cover background
   * - photoHighlight / photoMode -> Cover & inner photo adaptation (clean #F7FAFF blue-duotone or vivid 2nd color!)
   * - accent -> Cover headline, arrow & stickers (contrast-verified against base)
   * - innerAccent -> Readable inner-slide headings on #F2F5FF
   * Preserves all user text, photos, positions, and Group 72 5-layer collage exception.
   */
  const handleApplyColorHarmony = useCallback((preset: ColorHarmonyPreset) => {
    setProject((prev) => {
      const baseIsLight = isLightHex(preset.base);
      const accentReadableOnBase = contrastRatio(preset.base, preset.accent) >= 3.2;
      const coverTitleColor = accentReadableOnBase
        ? preset.accent
        : baseIsLight
        ? COLORS.darkText
        : COLORS.cutoutWhite;

      const usePhotoCutout =
        preset.photoCutout !== undefined ? preset.photoCutout : !baseIsLight;

      const innerHeadingColor =
        contrastRatio(COLORS.lightBg, preset.innerAccent) >= 3.2
          ? preset.innerAccent
          : COLORS.ksDarkBlue;

      const nextSlides = prev.slides.map((s) => {
        if (s.type === 'cover') {
          return {
            ...s,
            headlineOutline: false,
            photos: s.photos.map((p, idx) => {
              if (
                p.id === GROUP72_ASSET_ID ||
                Array.isArray(p.group72Colors) ||
                isKsLogoAsset(p)
              ) {
                return p;
              }
              return {
                ...p,
                whiteReplaceColor:
                  s.photos.length === 1 || idx % 2 === 0
                    ? preset.photoHighlight
                    : COLORS.cutoutWhite,
              };
            }),
            stickers: s.stickers.map((st) => ({
              ...st,
              color: preset.accent,
              withCutout: !baseIsLight,
            })),
          };
        }
        return {
          ...s,
          bgColor: null,
          customAccentColor: innerHeadingColor,
          photos: (s.photos ?? []).map((p) =>
            p.id === GROUP72_ASSET_ID ||
            Array.isArray(p.group72Colors) ||
            isKsLogoAsset(p)
              ? p
              : {
                  ...p,
                  whiteReplaceColor: preset.photoHighlight,
                }
          ),
          stickers: (s.stickers ?? []).map((st) => ({
            ...st,
            color: innerHeadingColor,
          })),
        };
      });

      return {
        ...prev,
        config: {
          ...prev.config,
          rubric: 'freestyle',
          freestyleBgColor: preset.base,
          freestyleTitleColor: coverTitleColor,
          freestylePhotoCutout: usePhotoCutout,
          freestylePhotoMode:
            preset.photoMode === 'tint' ? 'accent-tint' : 'blue-duotone',
        },
        slides: nextSlides,
      };
    });
  }, [setProject]);

  const sidebarSharedProps = {
    project,
    theme,
    uiTheme,
    selectedPhotoUid,
    selectedStickerId,
    isInnerOverflowing,
    exportingState,
    storageWarning,
    importNotice,
    onCycleUiTheme: handleCycleUiTheme,
    onSelectFormat: handleSelectFormat,
    onSelectRubric: handleSelectRubric,
    onUpdateConfig: handleUpdateConfig,
    onUpdateCover: handleUpdateCover,
    onUpdateInner: handleUpdateInner,
    onSelectPhoto: setSelectedPhotoUid,
    onSelectSticker: setSelectedStickerId,
    onOpenAssetPicker: handleOpenAssetPicker,
    onQuickAddLogo: handleQuickAddLogo,
    onSelectSlide: handleSelectSlide,
    onAddSlide: handleAddSlide,
    onDuplicateSlide: handleDuplicateSlide,
    onMoveSlide: handleMoveSlide,
    onDeleteSlide: handleDeleteSlide,
    onExportPng: handleExportPng,
    onExportSvg: handleExportSvg,
    onExportPost: handleExportPost,
    onExportDesign: handleExportDesign,
    onImportDesign: handleImportDesign,
    onClearAll: handleClearAll,
  };

  return (
    <div
      className={`flex h-[100dvh] w-screen flex-col overflow-hidden lg:flex-row ${
        uiTheme === 'light'
          ? 'bg-[#E6EEFF]'
          : uiTheme === 'trian'
          ? 'bg-[#10504B]'
          : 'bg-[#03122E]'
      }`}
    >
      {/* Desktop Resizable & Collapsible Sidebar (lg+) */}
      {!sidebarCollapsed && (
        <div
          className="relative hidden h-full shrink-0 lg:flex"
          style={{ width: sidebarWidth }}
        >
          <Sidebar
            {...sidebarSharedProps}
            isCompact={sidebarWidth <= 320}
            onCollapseDesktop={() => setSidebarCollapsed(true)}
          />

          {/* Interactive Width Resize Handle (drag to resize, double-click to reset) */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Змінити ширину панелі керування"
            title="Потягніть, щоб змінити ширину панелі · 2× клік — стандартна ширина"
            onPointerDown={handleStartSidebarResize}
            onDoubleClick={() => setSidebarWidth(SIDEBAR_DEFAULT_WIDTH)}
            className="group absolute -right-1.5 top-0 z-40 flex h-full w-3 cursor-col-resize items-center justify-center touch-none"
          >
            <div
              className={`h-16 w-1 rounded-full transition-all duration-150 ${
                isResizingSidebar
                  ? 'h-28 w-1.5 bg-[#F5B012] shadow-md'
                  : uiTheme === 'light'
                  ? 'bg-[#062159]/18 group-hover:h-24 group-hover:w-1.5 group-hover:bg-[#0075B2]'
                  : uiTheme === 'trian'
                  ? 'bg-[#8DE97B]/25 group-hover:h-24 group-hover:w-1.5 group-hover:bg-[#8DE97B]'
                  : 'bg-[#DEE8FF]/20 group-hover:h-24 group-hover:w-1.5 group-hover:bg-[#0D52BF]'
              }`}
            />
          </div>
        </div>
      )}

      <CanvasWorkspace
        slides={project.slides}
        slide={activeSlide}
        slideIndex={project.activeSlideIndex}
        totalSlides={project.slides.length}
        theme={theme}
        format={project.config.format}
        uiTheme={uiTheme}
        selectedPhotoUid={selectedPhotoUid}
        selectedStickerId={selectedStickerId}
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={() => setSidebarCollapsed(false)}
        onOpenMobileSettings={() => setMobileSheetOpen(true)}
        onCycleUiTheme={handleCycleUiTheme}
        onSelectPhoto={setSelectedPhotoUid}
        onSelectSticker={setSelectedStickerId}
        onUpdateCover={handleUpdateCover}
        onUpdateInner={handleUpdateInner}
        onOpenAssetPicker={handleOpenAssetPicker}
        onQuickAddLogo={handleQuickAddLogo}
        onOpenTextImport={() => setTextImportOpen(true)}
        onSelectSlide={handleSelectSlide}
        onPrevSlide={handlePrevSlide}
        onNextOrAddSlide={handleNextOrAddSlide}
        onDeleteSlide={handleDeleteSlide}
        onOverflowChange={setIsInnerOverflowing}
        onApplyColorHarmony={handleApplyColorHarmony}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={handleUndo}
        onRedo={handleRedo}
      />

      {/* Mobile / Tablet Slide-Up Settings Sheet (< lg) */}
      {mobileSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden"
          onClick={() => setMobileSheetOpen(false)}
        >
          {/* Dimmed backdrop — lighter in half-height mode so live canvas stays crisp above */}
          <div
            className={`absolute inset-0 transition-opacity ${
              mobileSheetHalf ? 'bg-black/20' : 'bg-black/55 backdrop-blur-[2px]'
            }`}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Налаштування"
            onClick={(e) => e.stopPropagation()}
            className={`relative z-10 flex w-full flex-col overflow-hidden rounded-t-3xl shadow-2xl transition-all duration-200 ${
              mobileSheetHalf ? 'h-[48dvh]' : 'h-[84dvh]'
            } ${
              uiTheme === 'light'
                ? 'bg-[#F2F5FF] text-[#03122E]'
                : uiTheme === 'trian'
                ? 'bg-[#0C3F3B] text-[#EFFDFB]'
                : 'bg-[#03122E] text-[#F2F5FF]'
            }`}
          >
            {/* Mobile Sheet Top Bar */}
            <div
              className={`flex shrink-0 items-center justify-between gap-2 px-4 py-2.5 ${
                uiTheme === 'light'
                  ? 'bg-[#FFFFFF] shadow-sm'
                  : uiTheme === 'trian'
                  ? 'bg-[#135D57]'
                  : 'bg-[#062159]/75'
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className="text-xs font-black uppercase tracking-wide"
                  style={{ fontFamily: 'var(--font-kyiv)' }}
                >
                  Налаштування
                </span>
                <span className="text-[11px] opacity-70">
                  · Слайд {project.activeSlideIndex + 1}/{project.slides.length}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMobileSheetHalf((v) => !v)}
                  title={
                    mobileSheetHalf
                      ? 'Розгорнути панель вище'
                      : 'Зменшити панель, щоб бачити макет зверху'
                  }
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                    uiTheme === 'light'
                      ? 'bg-[#EAF0FF] text-[#062159] hover:bg-[#0075B2] hover:text-[#F7FAFF]'
                      : uiTheme === 'trian'
                      ? 'bg-[#0A3532] text-[#DDF7F3] hover:bg-[#1E8E96] hover:text-[#F7FAFF]'
                      : 'bg-[#03122E] text-[#DEE8FF] hover:bg-[#0D52BF] hover:text-[#F7FAFF]'
                  }`}
                >
                  {mobileSheetHalf ? (
                    <>
                      <Maximize2 className="h-3 w-3" />
                      Більше
                    </>
                  ) : (
                    <>
                      <Minimize2 className="h-3 w-3" />
                      Макет
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  aria-label="Закрити налаштування"
                  className={`cursor-pointer rounded-full p-1.5 transition hover:bg-[#8D0517] hover:text-[#F7FAFF] ${
                    uiTheme === 'light'
                      ? 'bg-[#EAF0FF] text-[#062159]'
                      : uiTheme === 'trian'
                      ? 'bg-[#0A3532] text-[#DDF7F3]'
                      : 'bg-[#03122E] text-[#DEE8FF]'
                  }`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-hidden">
              <Sidebar {...sidebarSharedProps} isMobileSheet />
            </div>
          </div>
        </div>
      )}

      <AssetPickerModal
        isOpen={assetPickerState.open}
        mode={assetPickerState.mode}
        uiTheme={uiTheme}
        onClose={() => setAssetPickerState((prev) => ({ ...prev, open: false }))}
        onSelectPhoto={handlePickPhoto}
      />

      <TextImportModal
        isOpen={textImportOpen}
        project={project}
        uiTheme={uiTheme}
        resetKey={textImportResetKey}
        onClose={() => setTextImportOpen(false)}
        onApplyParsed={handleApplyParsedText}
      />

      <HelpContactWidget uiTheme={uiTheme} />
    </div>
  );
}
