export type UiTheme = 'light' | 'dark' | 'trian';

export type RubricId =
  | 'summary'
  | 'announcement'
  | 'explainer'
  | 'crosspost'
  | 'freestyle';

export type CanvasFormatId = '1:1' | '4:5' | '9:16';

export type ColorShade = 'light' | 'base' | 'dark';

export type SummaryPhotoMode = 'blue-duotone' | 'accent-tint';

export type InnerLayoutType = 'list' | 'blocks';

export type ListStyleType = 'numbered' | 'bulleted';

export type PaginationStyle = 'number' | 'down-arrow' | 'none';

export interface FacultyColorFamily {
  id: string;
  short: string;
  name: string;
  base: string;
  light: string;
  dark: string;
  explainerSuitable: boolean;
  onDarkNavy: boolean;
}

export interface CanvasFormatSpec {
  id: CanvasFormatId;
  label: string;
  subtitle: string;
  width: number;
  height: number;
  safeLeft: number;
  safeRight: number;
  safeWidth: number;
  safeTop: number;
  safeBottom: number;
  paginationY: number;
  arrowX: number;
  arrowY: number;
  defaultPhotoX: number;
  defaultPhotoY: number;
  defaultPhotoScale: number;
}

export interface CoverPhoto {
  /** Unique instance ID allowing multiple photos on a slide */
  uid: string;
  id: string;
  source: 'builtin' | 'upload';
  src: string;
  label: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  cutoutSeed: number;
  /** Replacement color strictly for white/highlight tones on photo (shadows always remain KS blue!) */
  whiteReplaceColor: string;
  /** Optional per-photo override for white paper cutout outline (especially on inner slides) */
  withCutout?: boolean;
  /** Mirror photo horizontally (left <-> right) */
  flipX?: boolean;
  /** Mirror photo vertically (top <-> bottom) */
  flipY?: boolean;
  /** Special multi-layer exception (Group 72 voting collage): 5 independent layer colors [box, hand1, hand2, hand3, hand4] */
  group72Colors?: [string, string, string, string, string];
}

export interface StickerItem {
  id: string;
  text: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  withCutout: boolean;
  color: string;
  strokeColor: string;
  cutoutSeed: number;
}

export interface CoverSlide {
  id: string;
  type: 'cover';
  metadata: string;
  showMetadata: boolean;
  headline: string;
  headlineSize: number;
  /** Explainer / Freestyle optional paper outline (20px outside stroke) */
  headlineOutline?: boolean;
  /** Optional Freestyle custom outline stroke color (defaults to #F7FAFF) */
  headlineOutlineColor?: string;
  numberText: string;
  numberSize: number;
  showNumber: boolean;
  showArrow: boolean;
  /** Direction of the cover arrow: 'right' (Instagram carousel ->) or 'down' (WhatsApp ↓ from Group 90.svg) */
  arrowDirection?: 'right' | 'down';
  photos: CoverPhoto[];
  stickers: StickerItem[];
}

export interface ContentBlock {
  id: string;
  heading: string;
  bodyHtml: string;
}

export interface InnerSlide {
  id: string;
  type: 'inner';
  layout: InnerLayoutType;
  listTitle: string;
  listTitleSize: number;
  listStyle: ListStyleType;
  listItemsHtml: string[];
  listFontSize: number;
  blockCount: 1 | 2 | 3;
  blocks: ContentBlock[];
  blocksHeadingSize: number;
  blocksFontSize: number;
  pagination: PaginationStyle;
  /** Optional colored background (enabled in explainer & freestyle rubrics) */
  bgColor?: string | null;
  bgShade?: ColorShade;
  /** Optional custom heading/pagination color override (with brandbook warning) */
  customAccentColor?: string | null;
  accentShade?: ColorShade;
  /** Optional photos placed on inner slide */
  photos: CoverPhoto[];
  /** Optional accent-font (Reggae One) symbol stickers placed on inner slide */
  stickers: StickerItem[];
}

export type Slide = CoverSlide | InnerSlide;

export interface EditedFlags {
  coverHeadline: boolean;
  coverNumber: boolean;
  coverMetadata: boolean;
  innerSlides: Record<string, boolean>;
}

export interface RubricConfigState {
  format: CanvasFormatId;
  rubric: RubricId;
  summaryColorShade: ColorShade;
  summaryAccentColor: string;
  summaryPhotoMode: SummaryPhotoMode;
  announcementColorShade: ColorShade;
  announcementTintColor: string;
  explainerColorShade: ColorShade;
  explainerBgColor: string;
  /** Freestyle rubric free controls (within brandbook palette) */
  freestyleBgShade: ColorShade;
  freestyleBgColor: string;
  freestyleTitleShade: ColorShade;
  freestyleTitleColor: string;
  freestylePhotoMode: SummaryPhotoMode;
  freestylePhotoCutout: boolean;
}

export interface CarouselProject {
  version: number;
  config: RubricConfigState;
  slides: Slide[];
  activeSlideIndex: number;
  edited: EditedFlags;
}

export interface ResolvedTheme {
  rubric: RubricId;
  coverBg: string;
  coverBgTextureOpacity: number;
  coverMetaColor: string;
  coverTitleColor: string;
  coverArrowColor: string;
  coverTextHasPaperTexture: boolean;
  photoHasCutout: boolean;
  photoCutoutColor: string;
  photoDuotoneMode: 'blue-duotone' | 'tint';
  photoTintHex: string;
  photoOnLightBg: boolean;
  innerBg: string;
  innerBgTextureOpacity: number;
  innerTextColor: string;
  innerAccentColor: string;
  innerDividerColor: string;
}

export interface AssetManifestItem {
  id: string;
  file: string;
  title: string;
  category: string;
  tags: string[];
}

export interface AssetManifest {
  version: number;
  assets: AssetManifestItem[];
}
