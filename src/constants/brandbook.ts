import type {
  CanvasFormatId,
  CanvasFormatSpec,
  CarouselProject,
  ColorShade,
  CoverSlide,
  FacultyColorFamily,
  InnerLayoutType,
  InnerSlide,
  ResolvedTheme,
  RubricConfigState,
  RubricId,
} from '../types';

export const CANVAS_FORMATS: Record<CanvasFormatId, CanvasFormatSpec> = {
  '1:1': {
    id: '1:1',
    label: '1080×1080',
    subtitle: 'Квадрат (1:1)',
    width: 1080,
    height: 1080,
    safeLeft: 95,
    safeRight: 985,
    safeWidth: 890,
    safeTop: 90,
    safeBottom: 910,
    paginationY: 985,
    arrowX: 774,
    arrowY: 735,
    defaultPhotoX: 340,
    defaultPhotoY: 735,
    defaultPhotoScale: 0.78,
  },
  '4:5': {
    id: '4:5',
    label: '1080×1350',
    subtitle: 'Пост / Карусель (4:5)',
    width: 1080,
    height: 1350,
    safeLeft: 95,
    safeRight: 985,
    safeWidth: 890,
    safeTop: 160,
    safeBottom: 1140,
    paginationY: 1216,
    arrowX: 774,
    arrowY: 974,
    defaultPhotoX: 345,
    defaultPhotoY: 910,
    defaultPhotoScale: 0.92,
  },
  '9:16': {
    id: '9:16',
    label: '1080×1920',
    subtitle: 'Сторіз / Reels (9:16)',
    width: 1080,
    height: 1920,
    safeLeft: 95,
    safeRight: 985,
    safeWidth: 890,
    safeTop: 220,
    safeBottom: 1680,
    paginationY: 1775,
    arrowX: 774,
    arrowY: 1510,
    defaultPhotoX: 390,
    defaultPhotoY: 1260,
    defaultPhotoScale: 1.08,
  },
};

export function getFormatSpec(format: CanvasFormatId = '4:5'): CanvasFormatSpec {
  return CANVAS_FORMATS[format] ?? CANVAS_FORMATS['4:5'];
}

export const COLORS = {
  deepNavy: '#03122E',
  crosspostNavy: '#052159',
  ksDarkBlue: '#062159',
  ksRoyalBlue: '#002D82',
  ksCobalt: '#0D52BF',
  ksCobaltDark: '#0A3D8F',
  lightBg: '#F2F5FF',
  lightBgAlt: '#DEE8FF',
  cutoutWhite: '#F7FAFF',
  mutedGrayLight: '#A6ADBF',
  mutedSlate: '#70738B',
  darkText: '#03122E',
} as const;

/**
 * Complete NaUKMA & KS brandbook palette extracted verbatim from Figma frame 75:12558 ("Палітра"),
 * including Base, Light, and Dark shades for every faculty & institutional unit.
 */
export const FACULTY_COLOR_FAMILIES: FacultyColorFamily[] = [
  {
    id: 'fmvv',
    short: 'ФМВВ',
    name: 'Факультет міжнародних відносин / Бірюзовий',
    base: '#1E8E96',
    light: '#D7EFF4',
    dark: '#10504B',
    explainerSuitable: true,
    onDarkNavy: true,
  },
  {
    id: 'fsnst',
    short: 'ФСНСТ',
    name: 'Соціальні науки та технології',
    base: '#F5B012',
    light: '#FAF0D9',
    dark: '#B08733',
    explainerSuitable: true,
    onDarkNavy: true,
  },
  {
    id: 'fpvn',
    short: 'ФПвН',
    name: 'Правничі науки',
    base: '#8D0517',
    light: '#E8CCD1',
    dark: '#6C141A',
    explainerSuitable: true,
    onDarkNavy: true,
  },
  {
    id: 'fgn',
    short: 'ФГН',
    name: 'Гуманітарні науки',
    base: '#0075B2',
    light: '#CCE3F0',
    dark: '#005985',
    explainerSuitable: true,
    onDarkNavy: true,
  },
  {
    id: 'fen',
    short: 'ФЕН',
    name: 'Економічні науки',
    base: '#ED6B40',
    light: '#FAE3D9',
    dark: '#B05230',
    explainerSuitable: true,
    onDarkNavy: true,
  },
  {
    id: 'fi',
    short: 'ФІ',
    name: 'Факультет інформатики',
    base: '#4D2178',
    light: '#DBD4E3',
    dark: '#3A205D',
    explainerSuitable: true,
    onDarkNavy: true,
  },
  {
    id: 'fprn',
    short: 'ФПрН',
    name: 'Природничі науки',
    base: '#006E30',
    light: '#CCE3D6',
    dark: '#035227',
    explainerSuitable: true,
    onDarkNavy: true,
  },
  {
    id: 'foz',
    short: 'ФОЗ',
    name: 'Охорона здоров’я та психологія',
    base: '#99338A',
    light: '#EBD6E8',
    dark: '#732769',
    explainerSuitable: true,
    onDarkNavy: true,
  },
  {
    id: 'las',
    short: 'LAS',
    name: 'Liberal Arts / Королівський синій',
    base: '#002D82',
    light: '#EEF5FF',
    dark: '#001F5C',
    explainerSuitable: true,
    onDarkNavy: true,
  },
  {
    id: 'kmapro',
    short: 'kma•pro',
    name: 'Могилянський темно-синій',
    base: '#062159',
    light: '#D8E2F7',
    dark: '#03122E',
    explainerSuitable: true,
    onDarkNavy: false,
  },
  {
    id: 'cobalt',
    short: 'КС Синій',
    name: 'Кобальт Конгрегації',
    base: '#0D52BF',
    light: '#DEE8FF',
    dark: '#0A3D8F',
    explainerSuitable: true,
    onDarkNavy: true,
  },
];

/** Core institutional base colors for Freestyle backgrounds/titles */
export const BASE_BRAND_SWATCHES = [
  { hex: '#03122E', name: 'Глибокий синій КС' },
  { hex: '#052159', name: 'Синій кроспостинг' },
  { hex: '#F2F5FF', name: 'Світло-блакитний КС' },
  { hex: '#F7FAFF', name: 'Білий КС' },
];

export function getFacultyShadeHex(
  family: FacultyColorFamily,
  shade: ColorShade
): string {
  return family[shade];
}

export function findFamilyByHex(hex: string): FacultyColorFamily | undefined {
  const target = hex.toLowerCase();
  return FACULTY_COLOR_FAMILIES.find(
    (f) =>
      f.base.toLowerCase() === target ||
      f.light.toLowerCase() === target ||
      f.dark.toLowerCase() === target
  );
}

/** Official extended 5-step faculty tonal matrix (exact brandbook Палітра grid, top block) */
export const BRANDBOOK_EXTENDED_FACULTY_ROWS: Array<{
  short: string;
  name: string;
  colors: Array<string | null>;
}> = [
  { short: 'ФІ', name: 'Факультет інформатики', colors: ['#DBD4E3', '#B8A6C9', '#704D94', '#4D2178', '#3A205D'] },
  { short: 'ФОЗ', name: 'Охорона здоров’я та психологія', colors: ['#EBD6E8', '#D6ADD1', '#AD5CA1', '#99338A', '#732769'] },
  { short: 'ФПвН', name: 'Правничі науки', colors: ['#E8CCD1', '#D19CA3', '#A33845', '#8D0517', '#6C141A'] },
  { short: 'ФЕН', name: 'Економічні науки', colors: ['#FAE3D9', '#F7C4B2', '#F08A66', '#ED6B40', '#B05230'] },
  { short: 'ФСНСТ', name: 'Соціальні науки та технології', colors: ['#FAF0D9', '#F7E0B2', '#F0C269', '#F5B012', '#B08733'] },
  { short: 'ФПрН', name: 'Природничі науки', colors: ['#CCE3D6', '#99C4AD', '#338A59', '#006E30', '#035227'] },
  { short: 'ФМВВ', name: 'Міжнародні відносини', colors: ['#D7EFF4', '#9CD9DE', '#1BB0B9', '#1E8E96', '#10504B'] },
  { short: 'ФГН', name: 'Гуманітарні науки', colors: ['#CCE3F0', '#99C7E0', '#3391C2', '#0075B2', '#005985'] },
  { short: 'LAS', name: 'Liberal Arts', colors: [null, null, null, null, '#002D82'] },
];

/** Official extended institutional KS 4×6 color matrix (exact brandbook Палітра grid, bottom block) */
export const BRANDBOOK_EXTENDED_KS_ROWS: Array<{
  label: string;
  colors: string[];
}> = [
  { label: 'Темно-синя шкала', colors: ['#CCD4DE', '#9CA6BD', '#384D7A', '#052159', '#191F45', '#03122E'] },
  { label: 'Світла та сіра шкала', colors: ['#F7FAFF', '#F2F5FF', '#EBF2FF', '#DEE8FF', '#A6ADBF', '#70738B'] },
  { label: 'Кобальт КС', colors: ['#CFDBF2', '#9EBAE5', '#3D73B9', '#0D52BF', '#0A3D8F', '#1D2E63'] },
  { label: 'Додаткові акценти', colors: ['#B09EBA', '#A6C4D4', '#217094', '#DE5E3D', '#BA6973', '#DE9945'] },
];

const ALL_BRANDBOOK_HEX_SET = new Set<string>([
  ...Object.values(COLORS).map((c) => c.toLowerCase()),
  ...BASE_BRAND_SWATCHES.map((s) => s.hex.toLowerCase()),
  ...FACULTY_COLOR_FAMILIES.flatMap((f) => [
    f.light.toLowerCase(),
    f.base.toLowerCase(),
    f.dark.toLowerCase(),
  ]),
  ...BRANDBOOK_EXTENDED_FACULTY_ROWS.flatMap((r) =>
    r.colors.filter((c): c is string => Boolean(c)).map((c) => c.toLowerCase())
  ),
  ...BRANDBOOK_EXTENDED_KS_ROWS.flatMap((r) => r.colors.map((c) => c.toLowerCase())),
]);

/** Returns true if hex is part of the official KS NaUKMA brandbook palette (core or extended matrix) */
export function isBrandbookHex(hex: string): boolean {
  return ALL_BRANDBOOK_HEX_SET.has((hex || '').trim().toLowerCase());
}

export interface ColorHarmonyPreset {
  id: string;
  category: 'duo' | 'golden' | 'triad' | 'ks-navy';
  name: string;
  /** Short color-theory badge (e.g. '2 кольори', 'φ 136°', 'тріада', 'КС #052159') */
  harmonyBadge: string;
  /** Dominant cover background color */
  base: string;
  /** Secondary / photo color (for 2-color duos this is null/ignored on swatch bar; photoHighlight controls photo) */
  secondary?: string;
  /** Vivid contrast accent (headline / arrow / stickers) */
  accent: string;
  /** Highlight color applied to photos (#F7FAFF for clean blue duotone, or vivid 2nd color in triads/harmonies) */
  photoHighlight: string;
  /** Photo processing mode: 'blue-duotone' (default) or 'tint' (for light editorial duos) */
  photoMode?: 'blue-duotone' | 'tint';
  /** Readable inner-slide heading color on #F2F5FF */
  innerAccent: string;
  /** Whether cover photo uses white paper cutout */
  photoCutout?: boolean;
}

/**
 * Curated high-contrast KS NaUKMA color combinations:
 *  - 16 Fail-Proof 2-Color Duos (default tab: 12 dark editorial + 4 crisp light paper)
 *  - 10 Bold Golden Ratio Harmonies (φ = 1.618, vivid brandbook accents only — zero muddy pastels)
 *  - 8 Vivid Triads (Base BG + Vivid Photo Color + High-Contrast Headline)
 *  - 10 KS Deep Navy (#052159 / #03122E) Classic Combinations
 */
export const COLOR_HARMONY_PRESETS: ColorHarmonyPreset[] = [
  // === 1. Надійні 2 кольори (16 безпрограшних дуетів: 80% база / 20% акцент) ===
  { id: 'duo-night-gold', category: 'duo', name: 'КС Ніч · Золото ФСНСТ', harmonyBadge: '2 кольори', base: '#03122E', accent: '#F5B012', photoHighlight: '#F7FAFF', innerAccent: '#052159', photoCutout: true },
  { id: 'duo-night-coral', category: 'duo', name: 'КС Ніч · Корал ФЕН', harmonyBadge: '2 кольори', base: '#03122E', accent: '#ED6B40', photoHighlight: '#F7FAFF', innerAccent: '#B05230', photoCutout: true },
  { id: 'duo-night-teal', category: 'duo', name: 'КС Ніч · Бірюза ФМВВ', harmonyBadge: '2 кольори', base: '#03122E', accent: '#1BB0B9', photoHighlight: '#F7FAFF', innerAccent: '#10504B', photoCutout: true },
  { id: 'duo-ks-white', category: 'duo', name: 'КС Синій · Чистий білий', harmonyBadge: 'класика КС', base: '#052159', accent: '#F7FAFF', photoHighlight: '#F7FAFF', innerAccent: '#052159', photoCutout: true },
  { id: 'duo-fi-gold', category: 'duo', name: 'ФІ · Золото ФСНСТ', harmonyBadge: '2 кольори', base: '#3A205D', accent: '#F5B012', photoHighlight: '#F7FAFF', innerAccent: '#4D2178', photoCutout: true },
  { id: 'duo-fpvn-gold', category: 'duo', name: 'ФПвН · Золото ФСНСТ', harmonyBadge: '2 кольори', base: '#6C141A', accent: '#F5B012', photoHighlight: '#F7FAFF', innerAccent: '#8D0517', photoCutout: true },
  { id: 'duo-fprn-gold', category: 'duo', name: 'ФПрН · Золото ФСНСТ', harmonyBadge: '2 кольори', base: '#035227', accent: '#F5B012', photoHighlight: '#F7FAFF', innerAccent: '#006E30', photoCutout: true },
  { id: 'duo-fmvv-gold', category: 'duo', name: 'ФМВВ · Золото ФСНСТ', harmonyBadge: '2 кольори', base: '#10504B', accent: '#F5B012', photoHighlight: '#F7FAFF', innerAccent: '#10504B', photoCutout: true },
  { id: 'duo-fgn-gold', category: 'duo', name: 'ФГН · Золото ФСНСТ', harmonyBadge: '2 кольори', base: '#005985', accent: '#F5B012', photoHighlight: '#F7FAFF', innerAccent: '#005985', photoCutout: true },
  { id: 'duo-foz-gold', category: 'duo', name: 'ФОЗ · Тепле золото', harmonyBadge: '2 кольори', base: '#732769', accent: '#F0C269', photoHighlight: '#F7FAFF', innerAccent: '#732769', photoCutout: true },
  { id: 'duo-fmvv-coral', category: 'duo', name: 'ФМВВ · Корал ФЕН', harmonyBadge: '2 кольори', base: '#10504B', accent: '#ED6B40', photoHighlight: '#F7FAFF', innerAccent: '#10504B', photoCutout: true },
  { id: 'duo-fpvn-white', category: 'duo', name: 'ФПвН · Чистий білий', harmonyBadge: '2 кольори', base: '#6C141A', accent: '#F7FAFF', photoHighlight: '#F7FAFF', innerAccent: '#8D0517', photoCutout: true },
  // Light paper 2-color editorial classics
  { id: 'duo-light-las', category: 'duo', name: 'Світлий · Синій LAS', harmonyBadge: 'світлий', base: '#F2F5FF', accent: '#002D82', photoHighlight: '#F7FAFF', photoMode: 'tint', innerAccent: '#002D82', photoCutout: false },
  { id: 'duo-light-fpvn', category: 'duo', name: 'Світлий · Бордо ФПвН', harmonyBadge: 'світлий', base: '#F2F5FF', accent: '#8D0517', photoHighlight: '#F7FAFF', photoMode: 'tint', innerAccent: '#8D0517', photoCutout: false },
  { id: 'duo-light-fi', category: 'duo', name: 'Світлий · Фіолетовий ФІ', harmonyBadge: 'світлий', base: '#F2F5FF', accent: '#4D2178', photoHighlight: '#F7FAFF', photoMode: 'tint', innerAccent: '#4D2178', photoCutout: false },
  { id: 'duo-light-fprn', category: 'duo', name: 'Світлий · Смарагд ФПрН', harmonyBadge: 'світлий', base: '#F2F5FF', accent: '#006E30', photoHighlight: '#F7FAFF', photoMode: 'tint', innerAccent: '#006E30', photoCutout: false },

  // === 2. Золотий перетин (φ = 1.618 · 61.8% / 23.6% / 14.6% · чисті насичені акценти) ===
  { id: 'gr-fi-gold', category: 'golden', name: 'ФІ · Золото ФСНСТ', harmonyBadge: 'φ 136°', base: '#3A205D', secondary: '#4D2178', accent: '#F5B012', photoHighlight: '#F0C269', innerAccent: '#4D2178', photoCutout: true },
  { id: 'gr-fmvv-gold', category: 'golden', name: 'ФМВВ · Золото ФСНСТ', harmonyBadge: 'φ 134°', base: '#10504B', secondary: '#1BB0B9', accent: '#F5B012', photoHighlight: '#1BB0B9', innerAccent: '#10504B', photoCutout: true },
  { id: 'gr-ks-coral', category: 'golden', name: 'Глибокий КС · ФЕН', harmonyBadge: 'φ 143°', base: '#191F45', secondary: '#0D52BF', accent: '#ED6B40', photoHighlight: '#F08A66', innerAccent: '#052159', photoCutout: true },
  { id: 'gr-fprn-coral', category: 'golden', name: 'ФПрН · Корал ФЕН', harmonyBadge: 'φ 132°', base: '#035227', secondary: '#338A59', accent: '#F08A66', photoHighlight: '#F08A66', innerAccent: '#035227', photoCutout: true },
  { id: 'gr-foz-teal', category: 'golden', name: 'ФОЗ · Бірюза ФМВВ', harmonyBadge: 'φ 124°', base: '#732769', secondary: '#99338A', accent: '#1BB0B9', photoHighlight: '#1BB0B9', innerAccent: '#732769', photoCutout: true },
  { id: 'gr-fgn-gold', category: 'golden', name: 'ФГН · Золото ФСНСТ', harmonyBadge: 'φ 158°', base: '#005985', secondary: '#0075B2', accent: '#F5B012', photoHighlight: '#F0C269', innerAccent: '#005985', photoCutout: true },
  { id: 'gr-fpvn-gold', category: 'golden', name: 'ФПвН · Тепле золото', harmonyBadge: 'φ баланс', base: '#6C141A', secondary: '#8D0517', accent: '#F5B012', photoHighlight: '#F0C269', innerAccent: '#8D0517', photoCutout: true },
  { id: 'gr-light-fsnst-fi', category: 'golden', name: 'Світлий ФСНСТ · ФІ', harmonyBadge: 'φ 132°', base: '#FAF0D9', secondary: '#F5B012', accent: '#4D2178', photoHighlight: '#F5B012', innerAccent: '#4D2178', photoCutout: false },
  { id: 'gr-light-fen-fprn', category: 'golden', name: 'Світлий ФЕН · ФПрН', harmonyBadge: 'φ 129°', base: '#FAE3D9', secondary: '#ED6B40', accent: '#035227', photoHighlight: '#ED6B40', innerAccent: '#035227', photoCutout: false },
  { id: 'gr-light-fmvv-foz', category: 'golden', name: 'Світлий ФМВВ · ФОЗ', harmonyBadge: 'φ 126°', base: '#D7EFF4', secondary: '#1BB0B9', accent: '#732769', photoHighlight: '#1BB0B9', innerAccent: '#732769', photoCutout: false },

  // === 3. Тріади (усі 3 насичені кольори одразу на обкладинці: Фон + Фото + Заголовок) ===
  { id: 'tr-foz-fmvv-fsnst', category: 'triad', name: 'ФОЗ · ФМВВ · ФСНСТ', harmonyBadge: '120° тріада', base: '#732769', secondary: '#1BB0B9', accent: '#F5B012', photoHighlight: '#1BB0B9', innerAccent: '#732769', photoCutout: true },
  { id: 'tr-fi-fmvv-fsnst', category: 'triad', name: 'ФІ · ФМВВ · ФСНСТ', harmonyBadge: 'тріада', base: '#3A205D', secondary: '#1BB0B9', accent: '#F5B012', photoHighlight: '#1BB0B9', innerAccent: '#4D2178', photoCutout: true },
  { id: 'tr-fpvn-fmvv-fsnst', category: 'triad', name: 'ФПвН · ФМВВ · ФСНСТ', harmonyBadge: 'тріада', base: '#6C141A', secondary: '#1BB0B9', accent: '#F5B012', photoHighlight: '#1BB0B9', innerAccent: '#8D0517', photoCutout: true },
  { id: 'tr-fprn-fen-fsnst', category: 'triad', name: 'ФПрН · ФЕН · ФСНСТ', harmonyBadge: 'тріада', base: '#035227', secondary: '#ED6B40', accent: '#F5B012', photoHighlight: '#ED6B40', innerAccent: '#035227', photoCutout: true },
  { id: 'tr-fgn-fen-fsnst', category: 'triad', name: 'ФГН · ФЕН · ФСНСТ', harmonyBadge: 'тріада', base: '#005985', secondary: '#ED6B40', accent: '#F5B012', photoHighlight: '#ED6B40', innerAccent: '#005985', photoCutout: true },
  { id: 'tr-fi-fen-fmvv', category: 'triad', name: 'ФІ · ФЕН · ФМВВ', harmonyBadge: '120° тріада', base: '#3A205D', secondary: '#ED6B40', accent: '#1BB0B9', photoHighlight: '#ED6B40', innerAccent: '#4D2178', photoCutout: true },
  { id: 'tr-fmvv-fen-fsnst', category: 'triad', name: 'ФМВВ · ФЕН · ФСНСТ', harmonyBadge: 'тріада', base: '#10504B', secondary: '#ED6B40', accent: '#F5B012', photoHighlight: '#ED6B40', innerAccent: '#10504B', photoCutout: true },
  { id: 'tr-las-fen-fsnst', category: 'triad', name: 'LAS · ФЕН · ФСНСТ', harmonyBadge: 'тріада', base: '#002D82', secondary: '#ED6B40', accent: '#F5B012', photoHighlight: '#ED6B40', innerAccent: '#002D82', photoCutout: true },

  // === 4. З фірмовим синім КС (#052159 / #03122E) ===
  { id: 'ks-fmvv-gold', category: 'ks-navy', name: 'КС · Бірюза ФМВВ · Золото', harmonyBadge: 'КС #052159', base: '#052159', secondary: '#1BB0B9', accent: '#F5B012', photoHighlight: '#1BB0B9', innerAccent: '#10504B', photoCutout: true },
  { id: 'ks-fen-gold', category: 'ks-navy', name: 'КС · Корал ФЕН · Золото', harmonyBadge: 'КС #052159', base: '#052159', secondary: '#ED6B40', accent: '#F5B012', photoHighlight: '#ED6B40', innerAccent: '#B05230', photoCutout: true },
  { id: 'ks-gold-white', category: 'ks-navy', name: 'КС · Золото на фото · Білий', harmonyBadge: 'КС #052159', base: '#052159', secondary: '#F5B012', accent: '#F7FAFF', photoHighlight: '#F5B012', innerAccent: '#052159', photoCutout: true },
  { id: 'ks-coral-white', category: 'ks-navy', name: 'КС · Корал на фото · Білий', harmonyBadge: 'КС #052159', base: '#052159', secondary: '#ED6B40', accent: '#F7FAFF', photoHighlight: '#ED6B40', innerAccent: '#052159', photoCutout: true },
  { id: 'ks-teal-white', category: 'ks-navy', name: 'КС · Бірюза на фото · Білий', harmonyBadge: 'КС #052159', base: '#052159', secondary: '#1BB0B9', accent: '#F7FAFF', photoHighlight: '#1BB0B9', innerAccent: '#052159', photoCutout: true },
  { id: 'ks-fmvv-coral', category: 'ks-navy', name: 'КС · Бірюза · Корал ФЕН', harmonyBadge: 'КС #052159', base: '#052159', secondary: '#1BB0B9', accent: '#ED6B40', photoHighlight: '#1BB0B9', innerAccent: '#10504B', photoCutout: true },
  { id: 'ks-night-ochre-white', category: 'ks-navy', name: 'КС Ніч · Охра · Білий', harmonyBadge: 'КС #03122E', base: '#03122E', secondary: '#DE9945', accent: '#F7FAFF', photoHighlight: '#DE9945', innerAccent: '#052159', photoCutout: true },
  { id: 'ks-night-terra-gold', category: 'ks-navy', name: 'КС Ніч · Теракота · Золото', harmonyBadge: 'КС #03122E', base: '#03122E', secondary: '#DE5E3D', accent: '#F5B012', photoHighlight: '#DE5E3D', innerAccent: '#052159', photoCutout: true },
];

/** Official 5 KS NaUKMA Brandbook Logo Variants (Frames 47, 48, 49, 50, 52) */
export interface KsLogoVariant {
  id: string;
  file: string;
  src: string;
  title: string;
  shortLabel: string;
  previewBg: 'light' | 'dark';
  hasBuiltinCutout?: boolean;
}

export const KS_LOGO_VARIANTS: KsLogoVariant[] = [
  {
    id: 'ks_logo_light',
    file: 'logos/ks-logo-light.svg',
    src: './assets/logos/ks-logo-light.svg',
    title: 'Логотип КС · Кольоровий (темна К)',
    shortLabel: 'Темна К',
    previewBg: 'light',
  },
  {
    id: 'ks_logo_dark',
    file: 'logos/ks-logo-dark.svg',
    src: './assets/logos/ks-logo-dark.svg',
    title: 'Логотип КС · Кольоровий (біла К)',
    shortLabel: 'Біла К',
    previewBg: 'dark',
  },
  {
    id: 'ks_logo_cutout',
    file: 'logos/ks-logo-cutout.svg',
    src: './assets/logos/ks-logo-cutout.svg',
    title: 'Логотип КС · З білою висічкою',
    shortLabel: 'З висічкою',
    previewBg: 'dark',
    hasBuiltinCutout: true,
  },
  {
    id: 'ks_logo_mono_dark',
    file: 'logos/ks-logo-mono-dark.svg',
    src: './assets/logos/ks-logo-mono-dark.svg',
    title: 'Логотип КС · Темно-синій монохром',
    shortLabel: 'Синій моно',
    previewBg: 'light',
  },
  {
    id: 'ks_logo_mono_light',
    file: 'logos/ks-logo-mono-light.svg',
    src: './assets/logos/ks-logo-mono-light.svg',
    title: 'Логотип КС · Білий монохром',
    shortLabel: 'Білий моно',
    previewBg: 'dark',
  },
];

/** Exact Figma Frame 49 jagged paper cutout polygon vertices (in viewBox 104 113 494 426) */
export const KS_LOGO_CUTOUT_VIEWBOX = { x: 104, y: 113, w: 494, h: 426 } as const;
export const KS_LOGO_CUTOUT_POLYGON: Array<{ x: number; y: number }> = [
  { x: 224.5, y: 123.5 },
  { x: 107.5, y: 135 },
  { x: 107.5, y: 535 },
  { x: 204, y: 530 },
  { x: 237.5, y: 455 },
  { x: 313, y: 523.5 },
  { x: 512.5, y: 519 },
  { x: 594, y: 455 },
  { x: 498, y: 329 },
  { x: 536, y: 301 },
  { x: 594, y: 191 },
  { x: 512.5, y: 135 },
  { x: 290.5, y: 116.5 },
  { x: 218, y: 206 },
];

export function findKsLogoVariant(
  photo: { id?: string; src?: string } | null | undefined
): KsLogoVariant | undefined {
  if (!photo) return undefined;
  if (photo.id) {
    const byId = KS_LOGO_VARIANTS.find((v) => v.id === photo.id);
    if (byId) return byId;
  }
  if (photo.src) {
    const normalized = photo.src.toLowerCase();
    return KS_LOGO_VARIANTS.find((v) => normalized.endsWith(v.file.toLowerCase()));
  }
  return undefined;
}

export function isKsLogoAsset(
  photo: { id?: string; src?: string } | null | undefined
): boolean {
  if (!photo) return false;
  if (findKsLogoVariant(photo)) return true;
  return Boolean(photo.src && /(?:^|\/)ks-logo-[a-z-]+\.svg$/i.test(photo.src));
}

/** Special multi-color voting collage exception (Group 72.svg) with 5 editable layer colors */
export const GROUP72_ASSET_ID = '69_voting_group72';

export const GROUP72_DEFAULT_COLORS: [string, string, string, string, string] = [
  '#03122E',
  '#A33845',
  '#1BB0B9',
  '#AD5CA1',
  '#F5B012',
];

export const GROUP72_LAYER_LABELS = [
  'Скринька',
  'Рука 1 (ліва нижня)',
  'Рука 2 (ліва верхня)',
  'Рука 3 (права верхня)',
  'Рука 4 (права)',
] as const;

export const GROUP72_QUICK_SWATCHES = [
  '#03122E',
  '#A33845',
  '#1BB0B9',
  '#AD5CA1',
  '#F5B012',
  '#ED6B40',
  '#006E30',
  '#4D2178',
  '#0075B2',
] as const;

/** Bright / clearly visible highlight replacement swatches for photos (dark colors live in the full-spectrum picker) */
export const WHITE_REPLACE_SWATCHES = [
  { hex: '#F7FAFF', label: 'Білий КС (стандарт)' },
  { hex: '#DEE8FF', label: 'Блакить КС' },
  { hex: '#FAF0D9', label: 'Світлий ФСНСТ' },
  { hex: '#D7EFF4', label: 'Світлий ФМВВ' },
  { hex: '#CCE3F0', label: 'Світлий ФГН' },
  { hex: '#CCE3D6', label: 'Світлий ФПрН' },
  { hex: '#E8CCD1', label: 'Світлий ФПвН' },
  { hex: '#FAE3D9', label: 'Світлий ФЕН' },
  { hex: '#DBD4E3', label: 'Світлий ФІ' },
  { hex: '#EBD6E8', label: 'Світлий ФОЗ' },
  { hex: '#F5B012', label: 'Жовтий ФСНСТ' },
  { hex: '#ED6B40', label: 'Помаранч ФЕН' },
  { hex: '#1E8E96', label: 'Бірюза ФМВВ' },
  { hex: '#0075B2', label: 'Синій ФГН' },
];

/** Returns true when a custom photo color is too dark to serve as a bright highlight -> invert duotone (shadows = chosen dark color, highlights = KS blue) */
export function isDarkPhotoColorHex(hex: string): boolean {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (full.length !== 6) return false;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some((v) => Number.isNaN(v))) return false;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.36;
}

export interface RubricDefaultContent {
  headline: string;
  numberText: string;
  showNumber: boolean;
  showMetadata: boolean;
  defaultInnerLayout: InnerLayoutType;
  listTitle: string;
  listItemsHtml: string[];
  blocks: Array<{ heading: string; bodyHtml: string }>;
}

export const RUBRIC_PRESETS: Record<
  RubricId,
  {
    id: RubricId;
    title: string;
    subtitle: string;
    badge: string;
    rulesSummary: string;
    defaults: RubricDefaultContent;
  }
> = {
  summary: {
    id: 'summary',
    title: 'Підсумки засідань',
    subtitle: 'Темний фон #03122E • Текстура 70%',
    badge: '01',
    rulesSummary:
      'Фон #03122E + паперова текстура, метадані #DEE8FF, заголовок і стрілка кольору факультету, синій дуотон або тонування + ламана біла висічка #F7FAFF.',
    defaults: {
      headline: 'ЗАГОЛОВОК',
      numberText: '№ 2',
      showNumber: true,
      showMetadata: true,
      defaultInnerLayout: 'blocks',
      listTitle: 'ЗАГОЛОВОК',
      listItemsHtml: [
        'тєкст тєкст тєкст',
        'тєкст тєкст тєкст',
        'тєкст тєкст тєкст',
      ],
      blocks: [
        {
          heading: 'ЗАГОЛОВОК',
          bodyHtml: 'тєкст тєкст тєкст',
        },
        {
          heading: 'ЗАГОЛОВОК',
          bodyHtml: 'тєкст тєкст тєкст',
        },
        {
          heading: 'ЗАГОЛОВОК',
          bodyHtml: 'тєкст тєкст тєкст',
        },
      ],
    },
  },
  announcement: {
    id: 'announcement',
    title: 'Анонси',
    subtitle: 'Світлий фон #F2F5FF • Без висічки',
    badge: '02',
    rulesSummary:
      'Фон #F2F5FF + текстура 10%, метадані #70738B, заголовок #002D82. Фото без висічки — лише текстури та тонування.',
    defaults: {
      headline: 'ЗАГОЛОВОК',
      numberText: '№ 3',
      showNumber: true,
      showMetadata: true,
      defaultInnerLayout: 'list',
      listTitle: 'ЗАГОЛОВОК',
      listItemsHtml: [
        'тєкст тєкст тєкст',
        'тєкст тєкст тєкст',
        'тєкст тєкст тєкст',
      ],
      blocks: [
        {
          heading: 'ЗАГОЛОВОК',
          bodyHtml: 'тєкст тєкст тєкст',
        },
        {
          heading: 'ЗАГОЛОВОК',
          bodyHtml: 'тєкст тєкст тєкст',
        },
        {
          heading: 'ЗАГОЛОВОК',
          bodyHtml: 'тєкст тєкст тєкст',
        },
      ],
    },
  },
  explainer: {
    id: 'explainer',
    title: 'Пояснення / Спецформати',
    subtitle: 'Кольоровий фон факультету • Білий заголовок',
    badge: '03',
    rulesSummary:
      'Насичений/темний фон факультету + текстура 70%, білий заголовок #F7FAFF, примусово синій дуотон + біла висічка #F7FAFF.',
    defaults: {
      headline: 'ЗАГОЛОВОК',
      numberText: '',
      showNumber: false,
      showMetadata: true,
      defaultInnerLayout: 'blocks',
      listTitle: 'ЗАГОЛОВОК',
      listItemsHtml: [
        'тєкст тєкст тєкст',
        'тєкст тєкст тєкст',
        'тєкст тєкст тєкст',
      ],
      blocks: [
        {
          heading: 'ЗАГОЛОВОК',
          bodyHtml: 'тєкст тєкст тєкст',
        },
        {
          heading: 'ЗАГОЛОВОК',
          bodyHtml: 'тєкст тєкст тєкст',
        },
        {
          heading: 'ЗАГОЛОВОК',
          bodyHtml: 'тєкст тєкст тєкст',
        },
      ],
    },
  },
  crosspost: {
    id: 'crosspost',
    title: 'Кроспостинг',
    subtitle: 'Фон #052159 • Білий заголовок',
    badge: '04',
    rulesSummary:
      'Фон #052159 + текстура 70%, заголовок #F7FAFF, примусово синій дуотон + біла висічка #F7FAFF.',
    defaults: {
      headline: 'ЗАГОЛОВОК',
      numberText: '',
      showNumber: false,
      showMetadata: false,
      defaultInnerLayout: 'blocks',
      listTitle: 'ЗАГОЛОВОК',
      listItemsHtml: [
        'тєкст тєкст тєкст',
        'тєкст тєкст тєкст',
        'тєкст тєкст тєкст',
      ],
      blocks: [
        {
          heading: 'ЗАГОЛОВОК',
          bodyHtml: 'тєкст тєкст тєкст',
        },
        {
          heading: 'ЗАГОЛОВОК',
          bodyHtml: 'тєкст тєкст тєкст',
        },
        {
          heading: 'ЗАГОЛОВОК',
          bodyHtml: 'тєкст тєкст тєкст',
        },
      ],
    },
  },
  freestyle: {
    id: 'freestyle',
    title: 'Фрістайл',
    subtitle: 'Вільні комбінації з палітри КС',
    badge: '05',
    rulesSummary:
      'Вільний режим у межах фірмової палітри НаУКМА: обирайте будь-який фон, колір заголовка, режим фото та вмикайте/вимикайте білу висічку.',
    defaults: {
      headline: 'ЗАГОЛОВОК',
      numberText: '2027',
      showNumber: false,
      showMetadata: true,
      defaultInnerLayout: 'blocks',
      listTitle: 'ЗАГОЛОВОК',
      listItemsHtml: [
        'тєкст тєкст тєкст',
        'тєкст тєкст тєкст',
        'тєкст тєкст тєкст',
      ],
      blocks: [
        {
          heading: 'ЗАГОЛОВОК',
          bodyHtml: 'тєкст тєкст тєкст',
        },
        {
          heading: 'ЗАГОЛОВОК',
          bodyHtml: 'тєкст тєкст тєкст',
        },
        {
          heading: 'ЗАГОЛОВОК',
          bodyHtml: 'тєкст тєкст тєкст',
        },
      ],
    },
  },
};

export const STICKER_SYMBOLS = [
  { label: '!', text: '!' },
  { label: '?', text: '?' },
  { label: '?!', text: '?!' },
  { label: '!!', text: '!!' },
  { label: '$', text: '$' },
  { label: '#%&', text: '#%&' },
  { label: '→', text: '→' },
  { label: '↓', text: '↓' },
  { label: '№', text: '№' },
  { label: '*', text: '*' },
];

export const STICKER_COLORS = [
  { hex: '#0A3D8F', name: 'Кобальт темний (Figma стандарт)' },
  { hex: '#062159', name: 'Темно-синій КС' },
  { hex: '#0D52BF', name: 'Кобальт КС' },
  { hex: '#F7FAFF', name: 'Білий КС' },
  { hex: '#8D0517', name: 'Бордовий ФПвН' },
  { hex: '#6C141A', name: 'Темний бордо ФПвН' },
  { hex: '#F5B012', name: 'Жовтий ФСНСТ' },
  { hex: '#1E8E96', name: 'Бірюзовий ФМВВ' },
  { hex: '#0075B2', name: 'Синій ФГН' },
  { hex: '#ED6B40', name: 'Помаранчевий ФЕН' },
  { hex: '#006E30', name: 'Зелений ФПрН' },
  { hex: '#99338A', name: 'Пурпуровий ФОЗ' },
];

export function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return false;
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 175;
}

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (full.length !== 6) return 0;
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some((v) => Number.isNaN(v))) return 0;
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Ensures cover metadata remains clearly legible on any faculty or custom background:
 * on dark/mid-tone backgrounds where muted gray/blue lacks contrast (e.g. ochre #B08733,
 * orange #ED6B40, teal #1E8E96, medium green/purple), automatically brightens toward
 * #DEE8FF or crisp #FFFFFF white.
 */
function resolveReadableMetaColor(
  bgHex: string,
  defaultMetaHex: string,
  bgIsLight: boolean
): string {
  if (bgIsLight) {
    if (contrastRatio(bgHex, defaultMetaHex) >= 4.5) return defaultMetaHex;
    if (contrastRatio(bgHex, COLORS.ksDarkBlue) >= 4.5) return COLORS.ksDarkBlue;
    return COLORS.deepNavy;
  }
  if (contrastRatio(bgHex, defaultMetaHex) >= 4.8) {
    return defaultMetaHex;
  }
  if (contrastRatio(bgHex, COLORS.lightBgAlt) >= 5.5) {
    return COLORS.lightBgAlt;
  }
  return '#FFFFFF';
}

export function resolveTheme(config: RubricConfigState): ResolvedTheme {
  switch (config.rubric) {
    case 'summary': {
      const innerAccent = isLightHex(config.summaryAccentColor)
        ? findFamilyByHex(config.summaryAccentColor)?.base ?? COLORS.ksDarkBlue
        : config.summaryAccentColor;
      return {
        rubric: 'summary',
        coverBg: COLORS.deepNavy,
        coverBgTextureOpacity: 0.7,
        coverMetaColor: COLORS.lightBgAlt,
        coverTitleColor: config.summaryAccentColor,
        coverArrowColor: config.summaryAccentColor,
        coverTextHasPaperTexture: false,
        photoHasCutout: true,
        photoCutoutColor: COLORS.cutoutWhite,
        photoDuotoneMode:
          config.summaryPhotoMode === 'blue-duotone' ? 'blue-duotone' : 'tint',
        photoTintHex:
          config.summaryPhotoMode === 'blue-duotone'
            ? COLORS.ksCobalt
            : config.summaryAccentColor,
        photoOnLightBg: false,
        innerBg: COLORS.lightBg,
        innerBgTextureOpacity: 0.1,
        innerTextColor: COLORS.darkText,
        innerAccentColor: innerAccent,
        innerDividerColor: COLORS.darkText,
      };
    }
    case 'announcement': {
      const tintFam = findFamilyByHex(config.announcementTintColor);
      const innerAccent = isLightHex(config.announcementTintColor)
        ? tintFam?.dark ?? COLORS.ksDarkBlue
        : config.announcementTintColor;
      return {
        rubric: 'announcement',
        coverBg: COLORS.lightBg,
        coverBgTextureOpacity: 0.1,
        coverMetaColor: COLORS.mutedSlate,
        coverTitleColor: COLORS.ksRoyalBlue,
        coverArrowColor: COLORS.ksRoyalBlue,
        coverTextHasPaperTexture: false,
        photoHasCutout: false,
        photoCutoutColor: COLORS.cutoutWhite,
        photoDuotoneMode: 'tint',
        photoTintHex: config.announcementTintColor,
        photoOnLightBg: true,
        innerBg: COLORS.lightBg,
        innerBgTextureOpacity: 0.1,
        innerTextColor: COLORS.darkText,
        innerAccentColor: innerAccent,
        innerDividerColor: COLORS.darkText,
      };
    }
    case 'explainer': {
      const bgIsLight = isLightHex(config.explainerBgColor);
      const bgFam = findFamilyByHex(config.explainerBgColor);
      const innerAccent = bgIsLight
        ? bgFam?.dark ?? COLORS.ksDarkBlue
        : config.explainerBgColor;
      return {
        rubric: 'explainer',
        coverBg: config.explainerBgColor,
        coverBgTextureOpacity: bgIsLight ? 0.15 : 0.7,
        coverMetaColor: resolveReadableMetaColor(
          config.explainerBgColor,
          bgIsLight ? COLORS.ksDarkBlue : COLORS.mutedGrayLight,
          bgIsLight
        ),
        coverTitleColor: bgIsLight ? COLORS.ksDarkBlue : COLORS.cutoutWhite,
        coverArrowColor: bgIsLight ? COLORS.ksDarkBlue : COLORS.cutoutWhite,
        coverTextHasPaperTexture: !bgIsLight,
        photoHasCutout: true,
        photoCutoutColor: COLORS.cutoutWhite,
        photoDuotoneMode: 'blue-duotone',
        photoTintHex: COLORS.ksCobalt,
        photoOnLightBg: bgIsLight,
        innerBg: COLORS.lightBg,
        innerBgTextureOpacity: 0.1,
        innerTextColor: COLORS.darkText,
        innerAccentColor: innerAccent,
        innerDividerColor: COLORS.darkText,
      };
    }
    case 'crosspost':
      return {
        rubric: 'crosspost',
        coverBg: COLORS.crosspostNavy,
        coverBgTextureOpacity: 0.7,
        coverMetaColor: COLORS.lightBgAlt,
        coverTitleColor: COLORS.cutoutWhite,
        coverArrowColor: COLORS.cutoutWhite,
        coverTextHasPaperTexture: true,
        photoHasCutout: true,
        photoCutoutColor: COLORS.cutoutWhite,
        photoDuotoneMode: 'blue-duotone',
        photoTintHex: COLORS.ksCobalt,
        photoOnLightBg: false,
        innerBg: COLORS.lightBg,
        innerBgTextureOpacity: 0.1,
        innerTextColor: COLORS.darkText,
        innerAccentColor: COLORS.crosspostNavy,
        innerDividerColor: COLORS.darkText,
      };
    case 'freestyle': {
      const bgIsLight = isLightHex(config.freestyleBgColor);
      const titleIsLight = isLightHex(config.freestyleTitleColor);
      const innerAccent = titleIsLight
        ? bgIsLight
          ? COLORS.ksDarkBlue
          : config.freestyleBgColor
        : config.freestyleTitleColor;
      return {
        rubric: 'freestyle',
        coverBg: config.freestyleBgColor,
        coverBgTextureOpacity: bgIsLight ? 0.12 : 0.7,
        coverMetaColor: resolveReadableMetaColor(
          config.freestyleBgColor,
          bgIsLight ? COLORS.mutedSlate : COLORS.lightBgAlt,
          bgIsLight
        ),
        coverTitleColor: config.freestyleTitleColor,
        coverArrowColor: config.freestyleTitleColor,
        coverTextHasPaperTexture: titleIsLight,
        photoHasCutout: config.freestylePhotoCutout,
        photoCutoutColor: COLORS.cutoutWhite, // ALWAYS fixed #F7FAFF!
        photoDuotoneMode:
          config.freestylePhotoMode === 'blue-duotone' ? 'blue-duotone' : 'tint',
        photoTintHex:
          config.freestylePhotoMode === 'blue-duotone'
            ? COLORS.ksCobalt
            : config.freestyleTitleColor,
        photoOnLightBg: bgIsLight,
        innerBg: COLORS.lightBg,
        innerBgTextureOpacity: 0.1,
        innerTextColor: COLORS.darkText,
        innerAccentColor: innerAccent,
        innerDividerColor: COLORS.darkText,
      };
    }
  }
}

export function resolveInnerSlideVisuals(
  slide: InnerSlide,
  theme: ResolvedTheme
): {
  bg: string;
  bgTextureOpacity: number;
  textColor: string;
  accentColor: string;
  dividerColor: string;
  isDarkBg: boolean;
  photoTheme: ResolvedTheme;
} {
  const allowsColoredBg =
    theme.rubric === 'explainer' || theme.rubric === 'freestyle';
  const bg =
    allowsColoredBg && slide.bgColor ? slide.bgColor : theme.innerBg;
  const isDarkBg = !isLightHex(bg);
  const bgTextureOpacity = isDarkBg ? 0.7 : 0.1;
  const textColor = isDarkBg ? COLORS.cutoutWhite : COLORS.darkText;
  const dividerColor = isDarkBg ? COLORS.cutoutWhite : COLORS.darkText;
  const defaultAccent = isDarkBg ? COLORS.cutoutWhite : theme.innerAccentColor;
  const accentColor = slide.customAccentColor || defaultAccent;

  const photoTheme: ResolvedTheme = {
    ...theme,
    photoOnLightBg: !isDarkBg,
    photoHasCutout: isDarkBg ? true : theme.photoHasCutout,
  };

  return {
    bg,
    bgTextureOpacity,
    textColor,
    accentColor,
    dividerColor,
    isDarkBg,
    photoTheme,
  };
}

export function createId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

export function getTodayFormatted(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

export function createDefaultCover(
  rubric: RubricId = 'summary',
  format: CanvasFormatId = '4:5'
): CoverSlide {
  const defaults = RUBRIC_PRESETS[rubric].defaults;
  const spec = getFormatSpec(format);
  return {
    id: createId('cover'),
    type: 'cover',
    metadata: `XIII скликання • ${getTodayFormatted()}`,
    showMetadata: defaults.showMetadata,
    headline: defaults.headline,
    headlineSize: 123, // Figma KyivType Sans Heavy (100–125 pt)
    numberText: defaults.numberText,
    numberSize: 146, // Fixed Figma Reggae One 146 pt (87:19648 ov 587)
    showNumber: defaults.showNumber,
    showArrow: true,
    photos: [
      {
        uid: createId('photo'),
        id: '07_money_jar',
        source: 'builtin',
        src: './assets/07_money_jar.png',
        label: 'Банка з купюрами',
        x: spec.defaultPhotoX,
        y: spec.defaultPhotoY,
        scale: spec.defaultPhotoScale,
        rotation: -10,
        cutoutSeed: 1,
        whiteReplaceColor: COLORS.cutoutWhite,
      },
    ],
    stickers: [],
  };
}

export function createDefaultInnerSlide(
  rubric: RubricId = 'summary',
  overrideLayout?: InnerLayoutType
): InnerSlide {
  const defaults = RUBRIC_PRESETS[rubric].defaults;
  const layout = overrideLayout ?? defaults.defaultInnerLayout;
  return {
    id: createId('slide'),
    type: 'inner',
    layout,
    listTitle: defaults.listTitle,
    listTitleSize: 130, // Fixed Figma Proba Pro Bold 130 pt all-small-caps (75:12696, 87:19612)
    listStyle: 'numbered',
    listItemsHtml: [...defaults.listItemsHtml],
    listFontSize: 50, // Fixed Figma Proba Pro 50 pt (75:12696, 87:19612)
    blockCount: 2,
    blocks: defaults.blocks.map((b) => ({
      id: createId('blk'),
      heading: b.heading,
      bodyHtml: b.bodyHtml,
    })),
    blocksHeadingSize: 130, // Fixed Figma Proba Pro Bold 130 pt all-small-caps (87:19469, 87:19608)
    blocksFontSize: 50, // Fixed Figma Proba Pro 50 pt (87:19469, 87:19608)
    pagination: 'number',
    bgColor: null,
    bgShade: 'dark',
    customAccentColor: null,
    accentShade: 'base',
    photos: [],
    stickers: [],
  };
}

export function createDefaultProject(): CarouselProject {
  return {
    version: 3,
    config: {
      format: '4:5',
      rubric: 'summary',
      summaryColorShade: 'base',
      summaryAccentColor: '#F5B012',
      summaryPhotoMode: 'blue-duotone',
      announcementColorShade: 'base',
      announcementTintColor: '#1E8E96',
      explainerColorShade: 'dark',
      explainerBgColor: '#035227',
      freestyleBgShade: 'dark',
      freestyleBgColor: '#3A205D',
      freestyleTitleShade: 'base',
      freestyleTitleColor: '#F5B012',
      freestylePhotoMode: 'blue-duotone',
      freestylePhotoCutout: true,
    },
    slides: [
      createDefaultCover('summary', '4:5'),
      createDefaultInnerSlide('summary'),
    ],
    activeSlideIndex: 0,
    edited: {
      coverHeadline: false,
      coverNumber: false,
      coverMetadata: false,
      innerSlides: {},
    },
  };
}
