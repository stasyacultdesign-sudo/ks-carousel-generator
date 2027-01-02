import type { CarouselProject, CoverPhoto, CoverSlide, InnerSlide, UiTheme } from '../types';
import { COLORS, createDefaultProject, createId } from '../constants/brandbook';

const STORAGE_KEY = 'ks_naukma_carousel_draft_v3';
const LEGACY_KEYS = ['ks_naukma_carousel_draft_v2', 'ks_naukma_carousel_draft_v1'];
const UI_THEME_KEY = 'ks_naukma_ui_theme_v1';
const SIDEBAR_WIDTH_KEY = 'ks_naukma_sidebar_width_v1';

export const SIDEBAR_MIN_WIDTH = 264;
export const SIDEBAR_MAX_WIDTH = 540;
export const SIDEBAR_DEFAULT_WIDTH = 392;

export function loadSidebarWidth(): number {
  try {
    const raw = localStorage.getItem(SIDEBAR_WIDTH_KEY);
    if (raw) {
      const n = Number(raw);
      if (Number.isFinite(n)) {
        return Math.max(SIDEBAR_MIN_WIDTH, Math.min(SIDEBAR_MAX_WIDTH, Math.round(n)));
      }
    }
  } catch {
    // ignore
  }
  return SIDEBAR_DEFAULT_WIDTH;
}

export function saveSidebarWidth(width: number): void {
  try {
    localStorage.setItem(
      SIDEBAR_WIDTH_KEY,
      String(Math.max(SIDEBAR_MIN_WIDTH, Math.min(SIDEBAR_MAX_WIDTH, Math.round(width))))
    );
  } catch {
    // ignore
  }
}

export function loadUiTheme(): UiTheme {
  try {
    const saved = localStorage.getItem(UI_THEME_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'trian') return saved;
  } catch {
    // ignore
  }
  return 'light';
}

export function saveUiTheme(theme: UiTheme): void {
  try {
    localStorage.setItem(UI_THEME_KEY, theme);
  } catch {
    // ignore
  }
}

function normalizePhoto(raw: Partial<CoverPhoto> & { src: string }): CoverPhoto {
  return {
    uid: raw.uid || createId('photo'),
    id: raw.id || createId('asset'),
    source: raw.source || 'builtin',
    src: raw.src.startsWith('/assets/') ? `.${raw.src}` : raw.src,
    label: raw.label || 'Фото',
    x: raw.x ?? 345,
    y: raw.y ?? 910,
    scale: raw.scale ?? 0.9,
    rotation: raw.rotation ?? -8,
    cutoutSeed: raw.cutoutSeed ?? 1,
    whiteReplaceColor: raw.whiteReplaceColor ?? COLORS.cutoutWhite,
    withCutout: typeof raw.withCutout === 'boolean' ? raw.withCutout : undefined,
    flipX: Boolean(raw.flipX),
    flipY: Boolean(raw.flipY),
    group72Colors:
      Array.isArray(raw.group72Colors) && raw.group72Colors.length === 5
        ? ([
            raw.group72Colors[0],
            raw.group72Colors[1],
            raw.group72Colors[2],
            raw.group72Colors[3],
            raw.group72Colors[4],
          ] as [string, string, string, string, string])
        : undefined,
  };
}

export function normalizeProject(
  parsed: Partial<CarouselProject> | null | undefined
): CarouselProject | null {
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !parsed.config ||
    !Array.isArray(parsed.slides) ||
    parsed.slides.length === 0 ||
    parsed.slides[0]?.type !== 'cover'
  ) {
    return null;
  }

  const fallback = createDefaultProject();
  const cfg = {
    ...fallback.config,
    ...parsed.config,
  };

  const slides = parsed.slides.map((s) => {
    if (s.type === 'cover') {
      const c = s as Partial<CoverSlide> & { photo?: CoverPhoto | null };
      const showNum = c.showNumber ?? true;
      const safeNumberText =
        showNum && !(c.numberText ?? '').trim()
          ? '№ 2'
          : c.numberText ?? '№ 2';

      let photos: CoverPhoto[] = [];
      if (Array.isArray(c.photos)) {
        photos = c.photos.filter((p) => p && p.src).map(normalizePhoto);
      } else if (c.photo && c.photo.src) {
        photos = [normalizePhoto(c.photo)];
      }

      const fallbackCover = fallback.slides[0] as CoverSlide;
      return {
        ...fallbackCover,
        ...c,
        // Clamp cover headline to official brandbook range 100–125 pt
        headlineSize: Math.max(100, Math.min(125, c.headlineSize ?? 123)),
        headlineOutline: Boolean(c.headlineOutline),
        headlineOutlineColor: c.headlineOutlineColor || COLORS.cutoutWhite,
        // Fixed brandbook cover number size (146 pt)
        numberSize: 146,
        numberText: safeNumberText,
        arrowDirection: c.arrowDirection === 'down' ? 'down' : 'right',
        photos,
        stickers: (c.stickers ?? []).map((st) => ({
          ...st,
          strokeColor: st.strokeColor ?? COLORS.cutoutWhite,
        })),
      } as CoverSlide;
    }
    const inn = s as Partial<InnerSlide>;
    return {
      ...inn,
      // Fixed brandbook inner slide sizes (75:12696, 87:19469, 87:19608, 87:19612)
      listTitleSize: 130,
      listFontSize: 50,
      blocksHeadingSize: 130,
      blocksFontSize: 50,
      bgColor: inn.bgColor ?? null,
      bgShade: inn.bgShade ?? 'dark',
      customAccentColor: inn.customAccentColor ?? null,
      accentShade: inn.accentShade ?? 'base',
      photos: Array.isArray(inn.photos)
        ? inn.photos.filter((p) => p && p.src).map(normalizePhoto)
        : [],
      stickers: Array.isArray(inn.stickers)
        ? inn.stickers.map((st) => ({
            ...st,
            strokeColor: st.strokeColor ?? COLORS.cutoutWhite,
          }))
        : [],
    } as InnerSlide;
  });

  const clampedIndex = Math.max(
    0,
    Math.min(parsed.activeSlideIndex ?? 0, slides.length - 1)
  );

  return {
    version: 3,
    config: cfg,
    slides,
    activeSlideIndex: clampedIndex,
    edited: {
      coverHeadline: parsed.edited?.coverHeadline ?? true,
      coverNumber: parsed.edited?.coverNumber ?? true,
      coverMetadata: parsed.edited?.coverMetadata ?? true,
      innerSlides: parsed.edited?.innerSlides ?? {},
    },
  };
}

export function loadDraft(): CarouselProject {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem(LEGACY_KEYS[0]) ||
      localStorage.getItem(LEGACY_KEYS[1]);
    if (!raw) return createDefaultProject();
    const parsed = JSON.parse(raw) as Partial<CarouselProject>;
    const normalized = normalizeProject(parsed);
    if (!normalized) return createDefaultProject();
    return {
      ...normalized,
      edited: {
        coverHeadline: parsed.edited?.coverHeadline ?? false,
        coverNumber: parsed.edited?.coverNumber ?? false,
        coverMetadata: parsed.edited?.coverMetadata ?? false,
        innerSlides: parsed.edited?.innerSlides ?? {},
      },
    };
  } catch {
    return createDefaultProject();
  }
}

export function saveDraft(project: CarouselProject): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Не вдалося зберегти чернетку',
    };
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}
