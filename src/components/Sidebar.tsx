import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Award,
  Check,
  Copy,
  Download,
  FileCode2,
  FlipHorizontal2,
  FlipVertical2,
  FolderDown,
  FolderUp,
  ImagePlus,
  LayoutList,
  Loader2,
  Moon,
  Package,
  Palette,
  PanelLeftClose,
  Plus,
  RotateCcw,
  Scissors,
  SquareSplitVertical,
  Sticker,
  Sun,
  Trash2,
} from 'lucide-react';
import {
  BASE_BRAND_SWATCHES,
  CANVAS_FORMATS,
  COLORS,
  FACULTY_COLOR_FAMILIES,
  GROUP72_ASSET_ID,
  GROUP72_DEFAULT_COLORS,
  GROUP72_LAYER_LABELS,
  GROUP72_QUICK_SWATCHES,
  KS_LOGO_VARIANTS,
  RUBRIC_PRESETS,
  STICKER_COLORS,
  STICKER_SYMBOLS,
  WHITE_REPLACE_SWATCHES,
  createId,
  findFamilyByHex,
  findKsLogoVariant,
  getFacultyShadeHex,
  getFormatSpec,
  isBrandbookHex,
  isDarkPhotoColorHex,
  isLightHex,
  resolveInnerSlideVisuals,
  type KsLogoVariant,
} from '../constants/brandbook';
import { ExtendedColorModal } from './ExtendedColorModal';
import { resolvePublicUrl } from '../utils/publicUrl';
import type {
  CanvasFormatId,
  CarouselProject,
  ColorShade,
  CoverPhoto,
  CoverSlide,
  FacultyColorFamily,
  InnerSlide,
  ResolvedTheme,
  RubricConfigState,
  RubricId,
  StickerItem,
  UiTheme,
} from '../types';

interface SidebarProps {
  project: CarouselProject;
  theme: ResolvedTheme;
  uiTheme: UiTheme;
  selectedPhotoUid: string | null;
  selectedStickerId: string | null;
  isInnerOverflowing: boolean;
  exportingState: { type: 'png' | 'svg' | 'post'; progress?: string } | null;
  storageWarning: string | null;
  importNotice?: { type: 'success' | 'error'; message: string } | null;
  isCompact?: boolean;
  isMobileSheet?: boolean;
  onCollapseDesktop?: () => void;
  onCycleUiTheme: () => void;
  onSelectFormat: (format: CanvasFormatId) => void;
  onSelectRubric: (rubric: RubricId) => void;
  onUpdateConfig: (patch: Partial<RubricConfigState>) => void;
  onUpdateCover: (
    updater: (prev: CoverSlide) => CoverSlide,
    editedField?: 'headline' | 'number' | 'metadata'
  ) => void;
  onUpdateInner: (
    updater: (prev: InnerSlide) => InnerSlide,
    markEdited?: boolean
  ) => void;
  onSelectPhoto: (uid: string | null) => void;
  onSelectSticker: (id: string | null) => void;
  onOpenAssetPicker: (mode: 'add' | 'replace', replaceUid?: string) => void;
  onQuickAddLogo: (variant: KsLogoVariant) => void;
  onSelectSlide: (index: number) => void;
  onAddSlide: () => void;
  onDuplicateSlide: (index: number) => void;
  onMoveSlide: (index: number, delta: -1 | 1) => void;
  onDeleteSlide: (index: number) => void;
  onExportPng: () => void;
  onExportSvg: () => void;
  onExportPost: () => void;
  onExportDesign: () => void;
  onImportDesign: (file: File) => void;
  onClearAll: () => void;
}

/** Official KS NaUKMA Logo from Frame 47 (Light), Frame 48 (Dark), and Frame 52 (Trian) */
const KsLogo: React.FC<{ uiTheme: UiTheme; compact?: boolean }> = ({
  uiTheme,
  compact = false,
}) => (
  <span
    className={`relative inline-block shrink-0 select-none ${
      compact ? 'h-[48px] w-[58px]' : 'h-[66px] w-[79px]'
    }`}
  >
    <img
      src={resolvePublicUrl('ks-logo-light.svg')}
      alt="Логотип Конгрегації Студентів НаУКМА"
      className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-500 ease-out ${
        uiTheme === 'light' ? 'opacity-100' : 'opacity-0'
      }`}
      draggable={false}
    />
    <img
      src={resolvePublicUrl('ks-logo-dark.svg')}
      alt=""
      aria-hidden="true"
      className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-500 ease-out ${
        uiTheme === 'dark' ? 'opacity-100' : 'opacity-0'
      }`}
      draggable={false}
    />
    <img
      src={resolvePublicUrl('ks-logo-trian.svg')}
      alt=""
      aria-hidden="true"
      className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-500 ease-out ${
        uiTheme === 'trian' ? 'opacity-100' : 'opacity-0'
      }`}
      draggable={false}
    />
  </span>
);

/** Faithful Trian icon ("32:00 to 7:59 · Not too bright, not too dark, mostly... green") */
const TrianIcon: React.FC<{ className?: string; filled?: boolean }> = ({
  className = 'h-4 w-4',
  filled = false,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <polygon
      points="7.2,6.2 18.6,10.6 9.4,18.6"
      fill={filled ? '#8DE97B' : 'currentColor'}
      fillOpacity={filled ? 1 : 0.28}
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    <polygon
      points="12.0,5.8 15.4,7.1 14.5,3.0"
      fill={filled ? '#8DE97B' : 'currentColor'}
      fillOpacity={filled ? 1 : 0.35}
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <polygon
      points="6.5,10.7 7.1,14.3 3.2,13.0"
      fill={filled ? '#8DE97B' : 'currentColor'}
      fillOpacity={filled ? 1 : 0.35}
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <polygon
      points="13.5,17.3 16.3,14.9 17.2,18.8"
      fill={filled ? '#8DE97B' : 'currentColor'}
      fillOpacity={filled ? 1 : 0.35}
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </svg>
);

const RUBRIC_ORDER: RubricId[] = [
  'summary',
  'announcement',
  'explainer',
  'crosspost',
  'freestyle',
];

const FORMAT_ORDER: CanvasFormatId[] = ['1:1', '4:5', '9:16'];
const FORMAT_ACTIVE_STYLES: Record<CanvasFormatId, string> = {
  '1:1': 'bg-[#1E8E96] text-[#F7FAFF] shadow-md',
  '4:5': 'bg-[#0075B2] text-[#F7FAFF] shadow-md',
  '9:16': 'bg-[#99338A] text-[#F7FAFF] shadow-md',
};

const STICKER_BTN_ACCENTS = [
  'hover:bg-[#F5B012] hover:text-[#03122E]',
  'hover:bg-[#1E8E96] hover:text-[#F7FAFF]',
  'hover:bg-[#ED6B40] hover:text-[#F7FAFF]',
  'hover:bg-[#0075B2] hover:text-[#F7FAFF]',
  'hover:bg-[#99338A] hover:text-[#F7FAFF]',
];

interface ShadeColorPickerProps {
  label: string;
  shade: ColorShade;
  selectedHex: string;
  families: FacultyColorFamily[];
  uiTheme: UiTheme;
  includeBaseSwatches?: boolean;
  onChangeShade: (shade: ColorShade, nextHex: string) => void;
  onSelectHex: (hex: string) => void;
}

const RAINBOW_WHEEL_BG =
  'conic-gradient(from 0deg, #ED6B40, #F5B012, #006E30, #1E8E96, #0075B2, #4D2178, #99338A, #8D0517, #ED6B40)';

const ShadeColorPicker: React.FC<ShadeColorPickerProps> = ({
  label,
  shade,
  selectedHex,
  families,
  uiTheme,
  includeBaseSwatches = false,
  onChangeShade,
  onSelectHex,
}) => {
  const [extendedOpen, setExtendedOpen] = useState(false);
  const isLight = uiTheme === 'light';
  const isTrian = uiTheme === 'trian';
  const activeFam = findFamilyByHex(selectedHex);
  const isBaseSelected =
    includeBaseSwatches &&
    BASE_BRAND_SWATCHES.some(
      (sw) => sw.hex.toLowerCase() === selectedHex.toLowerCase()
    );
  const isCustomSelected = !activeFam && !isBaseSelected;
  const isExtendedBrandbook = isCustomSelected && isBrandbookHex(selectedHex);
  const shades: Array<{ id: ColorShade; label: string; activeCls: string }> = [
    { id: 'light', label: 'Світлий', activeCls: 'bg-[#1E8E96] text-[#F7FAFF]' },
    { id: 'base', label: 'Основний', activeCls: 'bg-[#0D52BF] text-[#F7FAFF]' },
    { id: 'dark', label: 'Темний', activeCls: 'bg-[#4D2178] text-[#F7FAFF]' },
  ];

  const blockBg = isLight
    ? 'bg-[#FFFFFF] shadow-sm'
    : isTrian
    ? 'bg-[#15635D] shadow-sm'
    : 'bg-[#071A40]';
  const subBg = isLight
    ? 'bg-[#EAF0FF]'
    : isTrian
    ? 'bg-[#0A3532]'
    : 'bg-[#03122E]';
  const labelColor = isLight
    ? 'text-[#03122E]'
    : isTrian
    ? 'text-[#EFFDFB]'
    : 'text-[#F7FAFF]';
  const metaColor = isLight
    ? 'text-[#5A678A]'
    : isTrian
    ? 'text-[#AEE3DD]'
    : 'text-[#A6ADBF]';

  return (
    <div className={`space-y-2.5 rounded-2xl p-3.5 ${blockBg}`}>
      <div className="flex items-center justify-between gap-2">
        <span className={`text-xs font-bold ${labelColor}`}>{label}</span>
        <span className={`font-mono text-[10px] ${metaColor}`}>
          {activeFam
            ? `${activeFam.short} · `
            : isExtendedBrandbook
            ? 'Додатковий · '
            : isCustomSelected
            ? 'Свій · '
            : ''}
          {selectedHex.toUpperCase()}
        </span>
      </div>

      {/* Light / Base / Dark shade switch */}
      <div className={`grid grid-cols-3 gap-1 rounded-xl p-1 ${subBg}`}>
        {shades.map((sh) => {
          const active = shade === sh.id;
          return (
            <button
              key={sh.id}
              type="button"
              onClick={() => {
                const fam = activeFam ?? families[0];
                const nextHex = fam ? getFacultyShadeHex(fam, sh.id) : selectedHex;
                onChangeShade(sh.id, nextHex);
              }}
              className={`rounded-lg py-1 text-[10px] font-bold transition ${
                active
                  ? `${sh.activeCls} shadow-sm`
                  : isLight
                  ? 'text-[#062159]/75 hover:text-[#03122E]'
                  : 'text-[#DEE8FF]/70 hover:text-[#F7FAFF]'
              }`}
            >
              {sh.label}
            </button>
          );
        })}
      </div>

      {/* Optional core institutional base swatches */}
      {includeBaseSwatches && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {BASE_BRAND_SWATCHES.map((sw) => {
            const active = selectedHex.toLowerCase() === sw.hex.toLowerCase();
            return (
              <button
                key={sw.hex}
                type="button"
                title={`${sw.name} (${sw.hex})`}
                onClick={() => onSelectHex(sw.hex)}
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                  active
                    ? isTrian
                      ? 'bg-[#8DE97B] text-[#15331C] shadow-sm'
                      : 'bg-[#0D52BF] text-[#F7FAFF] shadow-sm'
                    : isLight
                    ? 'bg-[#EAF0FF] text-[#062159] hover:bg-[#D9E5FF]'
                    : isTrian
                    ? 'bg-[#0A3532] text-[#DDF7F3] hover:bg-[#1E8E96] hover:text-[#F7FAFF]'
                    : 'bg-[#03122E] text-[#DEE8FF]/85 hover:bg-[#0D2863]'
                }`}
              >
                <span
                  className="h-3.5 w-3.5 rounded-full shadow-inner"
                  style={{ backgroundColor: sw.hex }}
                />
                {sw.name.split(' ')[0]}
              </button>
            );
          })}
        </div>
      )}

      {/* Circular faculty color pills */}
      <div className="flex flex-wrap gap-1.5">
        {families.map((fam) => {
          const hex = getFacultyShadeHex(fam, shade);
          const isSelected = selectedHex.toLowerCase() === hex.toLowerCase();
          const checkDark = isLightHex(hex);
          return (
            <button
              key={fam.id}
              type="button"
              onClick={() => onSelectHex(hex)}
              title={`${fam.short} — ${fam.name} (${hex})`}
              className={`group flex items-center gap-1.5 rounded-full py-1 pl-1 pr-2.5 text-[10px] font-bold transition ${
                isSelected
                  ? isLight
                    ? 'bg-[#062159] text-[#F7FAFF] shadow-sm'
                    : isTrian
                    ? 'bg-[#8DE97B] text-[#15331C] shadow-sm'
                    : 'bg-[#0D52BF] text-[#F7FAFF] shadow-sm'
                  : isLight
                  ? 'bg-[#EAF0FF] text-[#062159] hover:bg-[#D9E5FF]'
                  : isTrian
                  ? 'bg-[#0A3532] text-[#DDF7F3] hover:bg-[#1E8E96] hover:text-[#F7FAFF]'
                  : 'bg-[#03122E] text-[#DEE8FF]/85 hover:bg-[#0D2863]'
              }`}
            >
              <span
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full shadow-sm"
                style={{ backgroundColor: hex }}
              >
                {isSelected && (
                  <Check
                    className={`h-3 w-3 stroke-[3] ${
                      checkDark ? 'text-[#03122E]' : 'text-[#F7FAFF]'
                    }`}
                  />
                )}
              </span>
              <span>{fam.short}</span>
            </button>
          );
        })}

        {/* Extended Brandbook Palette + Custom Off-Brand Picker Modal button */}
        <button
          type="button"
          onClick={() => setExtendedOpen(true)}
          title="Додаткові кольори брендбуку та свій довільний колір"
          aria-label={`${label}: додаткові кольори`}
          className={`group relative flex cursor-pointer items-center gap-1.5 rounded-full py-1 pl-1 pr-2.5 text-[10px] font-bold transition ${
            isCustomSelected
              ? isLight
                ? 'bg-[#062159] text-[#F7FAFF] shadow-sm'
                : isTrian
                ? 'bg-[#8DE97B] text-[#15331C] shadow-sm'
                : 'bg-[#0D52BF] text-[#F7FAFF] shadow-sm'
              : isLight
              ? 'bg-[#EAF0FF] text-[#062159] hover:bg-[#D9E5FF]'
              : isTrian
              ? 'bg-[#0A3532] text-[#DDF7F3] hover:bg-[#1E8E96] hover:text-[#F7FAFF]'
              : 'bg-[#03122E] text-[#DEE8FF]/85 hover:bg-[#0D2863]'
          }`}
        >
          <span
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full shadow-sm"
            style={{
              background: isCustomSelected ? selectedHex : RAINBOW_WHEEL_BG,
              boxShadow: isCustomSelected
                ? '0 0 0 1.5px rgba(255,255,255,0.65)'
                : undefined,
            }}
          >
            {isCustomSelected && (
              <Check
                className={`h-3 w-3 stroke-[3] ${
                  isLightHex(selectedHex) ? 'text-[#03122E]' : 'text-[#F7FAFF]'
                }`}
              />
            )}
          </span>
          <span>Більше</span>
        </button>
      </div>

      <ExtendedColorModal
        isOpen={extendedOpen}
        title={label}
        selectedHex={selectedHex}
        uiTheme={uiTheme}
        onSelectHex={onSelectHex}
        onClose={() => setExtendedOpen(false)}
      />
    </div>
  );
};

export const Sidebar: React.FC<SidebarProps> = ({
  project,
  theme,
  uiTheme,
  selectedPhotoUid,
  selectedStickerId,
  isInnerOverflowing,
  exportingState,
  storageWarning,
  importNotice = null,
  isCompact = false,
  isMobileSheet = false,
  onCollapseDesktop,
  onCycleUiTheme,
  onSelectFormat,
  onSelectRubric,
  onUpdateConfig,
  onUpdateCover,
  onUpdateInner,
  onSelectPhoto,
  onSelectSticker,
  onOpenAssetPicker,
  onQuickAddLogo,
  onSelectSlide,
  onAddSlide,
  onDuplicateSlide,
  onMoveSlide,
  onDeleteSlide,
  onExportPng,
  onExportSvg,
  onExportPost,
  onExportDesign,
  onImportDesign,
  onClearAll,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const [customStickerText, setCustomStickerText] = useState('');
  const [photoColorModalOpen, setPhotoColorModalOpen] = useState(false);
  const [headlineOutlineModalOpen, setHeadlineOutlineModalOpen] = useState(false);
  const [group72ModalLayerIdx, setGroup72ModalLayerIdx] = useState<number | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const isLight = uiTheme === 'light';
  const isTrian = uiTheme === 'trian';
  const activeSlide = project.slides[project.activeSlideIndex] ?? project.slides[0];
  const spec = getFormatSpec(project.config.format);

  // Tonal palette helpers (borderless editorial brandbook aesthetic — Day / Night / Trian Dark ФМВВ #10504B)
  const sidebarBg = isLight
    ? 'bg-[#F2F5FF] text-[#03122E]'
    : isTrian
    ? 'bg-[#0C3F3B] text-[#EFFDFB]'
    : 'bg-[#03122E] text-[#F2F5FF]';
  const cardBg = isLight
    ? 'bg-[#FFFFFF] shadow-sm'
    : isTrian
    ? 'bg-[#15635D] shadow-sm'
    : 'bg-[#071A40]';
  const innerPillBg = isLight
    ? 'bg-[#EAF0FF]'
    : isTrian
    ? 'bg-[#0A3532]'
    : 'bg-[#03122E]';
  const sectionTitleCls = isLight
    ? 'text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#062159]/65'
    : isTrian
    ? 'text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#AEE3DD]/90'
    : 'text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#DEE8FF]/70';
  const primaryText = isLight
    ? 'text-[#03122E]'
    : isTrian
    ? 'text-[#EFFDFB]'
    : 'text-[#F7FAFF]';
  const secondaryText = isLight
    ? 'text-[#5A678A]'
    : isTrian
    ? 'text-[#AEE3DD]'
    : 'text-[#A6ADBF]';
  const inactiveBtnCls = isLight
    ? 'bg-[#EAF0FF] text-[#062159] hover:bg-[#DAE5FF]'
    : isTrian
    ? 'bg-[#0A3532] text-[#DDF7F3] hover:bg-[#1E8E96] hover:text-[#F7FAFF]'
    : 'bg-[#03122E] text-[#DEE8FF]/80 hover:bg-[#0D2863] hover:text-[#F7FAFF]';
  const neutralActionCls = isLight
    ? 'bg-[#EAF0FF] text-[#062159]'
    : isTrian
    ? 'bg-[#0A3532] text-[#DDF7F3]'
    : 'bg-[#03122E] text-[#DEE8FF]';
  const footerBtnCls = isLight
    ? 'bg-[#EAF0FF] text-[#062159]'
    : isTrian
    ? 'bg-[#15635D] text-[#EFFDFB]'
    : 'bg-[#071A40] text-[#DEE8FF]';

  // Active slide's photos (works for BOTH Cover & Inner slides!)
  const slidePhotos: CoverPhoto[] = activeSlide.photos ?? [];
  const activePhoto =
    slidePhotos.find((p) => p.uid === selectedPhotoUid) ??
    slidePhotos[slidePhotos.length - 1] ??
    null;

  const updateActivePhoto = (patch: Partial<CoverPhoto>) => {
    if (!activePhoto) return;
    const uid = activePhoto.uid;
    if (activeSlide.type === 'cover') {
      onUpdateCover((prev) => ({
        ...prev,
        photos: prev.photos.map((p) => (p.uid === uid ? { ...p, ...patch } : p)),
      }));
    } else {
      onUpdateInner((prev) => ({
        ...prev,
        photos: (prev.photos ?? []).map((p) =>
          p.uid === uid ? { ...p, ...patch } : p
        ),
      }));
    }
  };

  const removeActivePhoto = () => {
    if (!activePhoto) return;
    const uid = activePhoto.uid;
    const remaining = slidePhotos.filter((p) => p.uid !== uid);
    if (activeSlide.type === 'cover') {
      onUpdateCover((prev) => ({ ...prev, photos: remaining }));
    } else {
      onUpdateInner((prev) => ({ ...prev, photos: remaining }));
    }
    onSelectPhoto(remaining[remaining.length - 1]?.uid ?? null);
  };

  // Active slide's stickers (works for BOTH Cover & Inner slides!)
  const slideStickers: StickerItem[] = activeSlide.stickers ?? [];
  const selectedSticker: StickerItem | null =
    slideStickers.find((s) => s.id === selectedStickerId) ?? null;

  const addSticker = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const isCover = activeSlide.type === 'cover';
    const innerVis = !isCover ? resolveInnerSlideVisuals(activeSlide, theme) : null;
    const isDarkSurface = isCover
      ? !isLightHex(theme.coverBg)
      : !!innerVis?.isDarkBg;
    const defaultColor = isDarkSurface
      ? '#0A3D8F'
      : isCover
      ? theme.coverTitleColor
      : innerVis?.accentColor || '#0A3D8F';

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
  };

  const updateSelectedSticker = (patch: Partial<StickerItem>) => {
    if (!selectedSticker) return;
    if (activeSlide.type === 'cover') {
      onUpdateCover((prev) => ({
        ...prev,
        stickers: prev.stickers.map((s) =>
          s.id === selectedSticker.id ? { ...s, ...patch } : s
        ),
      }));
    } else {
      onUpdateInner((prev) => ({
        ...prev,
        stickers: (prev.stickers ?? []).map((s) =>
          s.id === selectedSticker.id ? { ...s, ...patch } : s
        ),
      }));
    }
  };

  const deleteSelectedSticker = () => {
    if (!selectedSticker) return;
    const targetId = selectedSticker.id;
    if (activeSlide.type === 'cover') {
      onUpdateCover((prev) => ({
        ...prev,
        stickers: prev.stickers.filter((s) => s.id !== targetId),
      }));
    } else {
      onUpdateInner((prev) => ({
        ...prev,
        stickers: (prev.stickers ?? []).filter((s) => s.id !== targetId),
      }));
    }
    onSelectSticker(null);
  };

  const renderStickerControls = () => (
    <div className={`space-y-3 rounded-2xl p-3.5 ${cardBg}`}>
      <div className="flex items-center justify-between">
        <span className={`flex items-center gap-1.5 text-xs font-bold ${primaryText}`}>
          <Sticker className="h-3.5 w-3.5 text-[#ED6B40]" />
          Символи Reggae One {slideStickers.length > 0 ? `(${slideStickers.length})` : ''}
        </span>
      </div>

      <div className="grid grid-cols-5 gap-1.5">
        {STICKER_SYMBOLS.map((sym, idx) => (
          <button
            key={sym.text}
            type="button"
            onClick={() => addSticker(sym.text)}
            className={`cursor-pointer rounded-xl py-1.5 text-sm transition ${inactiveBtnCls} ${
              STICKER_BTN_ACCENTS[idx % STICKER_BTN_ACCENTS.length]
            }`}
            style={{ fontFamily: 'var(--font-reggae)' }}
            title={`Додати символ "${sym.text}"`}
          >
            {sym.label}
          </button>
        ))}
      </div>

      <form
        className="flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          addSticker(customStickerText);
          setCustomStickerText('');
        }}
      >
        <input
          type="text"
          maxLength={8}
          value={customStickerText}
          onChange={(e) => setCustomStickerText(e.target.value)}
          placeholder="Свій символ (напр. 2027)..."
          className={`flex-1 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#ED6B40] ${
            isLight
              ? 'bg-[#EAF0FF] text-[#03122E] placeholder-[#5A678A]'
              : isTrian
              ? 'bg-[#0A3532] text-[#EFFDFB] placeholder-[#AEE3DD]/75'
              : 'bg-[#03122E] text-[#F7FAFF] placeholder-[#70738B]'
          }`}
        />
        <button
          type="submit"
          className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold transition hover:bg-[#ED6B40] hover:text-[#F7FAFF] hover:shadow-sm ${neutralActionCls}`}
          title="Додати власний символ"
          aria-label="Додати власний символ"
        >
          +
        </button>
      </form>

      {slideStickers.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {slideStickers.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => onSelectSticker(st.id)}
              className={`cursor-pointer rounded-full px-3 py-1 text-xs transition ${
                selectedStickerId === st.id
                  ? 'bg-[#ED6B40] text-[#F7FAFF] shadow-sm'
                  : inactiveBtnCls
              }`}
              style={{ fontFamily: 'var(--font-reggae)' }}
            >
              {st.text}
            </button>
          ))}
        </div>
      )}

      {selectedSticker && (
        <div className={`space-y-2.5 rounded-xl p-3 ${innerPillBg}`}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#ED6B40]">
              Символ: «{selectedSticker.text}»
            </span>
            <button
              type="button"
              onClick={deleteSelectedSticker}
              className="cursor-pointer rounded-full p-1 text-[#8D0517] transition hover:bg-[#8D0517] hover:text-[#F7FAFF]"
              title="Видалити символ"
              aria-label="Видалити символ"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() =>
                updateSelectedSticker({
                  withCutout: true,
                  color:
                    selectedSticker.color === '#F7FAFF' &&
                    (selectedSticker.strokeColor || '#F7FAFF') === '#F7FAFF'
                      ? '#0A3D8F'
                      : selectedSticker.color,
                })
              }
              className={`cursor-pointer rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
                selectedSticker.withCutout
                  ? 'bg-[#062159] text-[#F7FAFF] shadow-sm'
                  : isLight
                  ? 'bg-[#FFFFFF] text-[#062159]/80'
                  : isTrian
                  ? 'bg-[#15635D] text-[#DDF7F3]'
                  : 'bg-[#071A40] text-[#DEE8FF]/80'
              }`}
            >
              З обводкою
            </button>
            <button
              type="button"
              onClick={() => updateSelectedSticker({ withCutout: false })}
              className={`cursor-pointer rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
                !selectedSticker.withCutout
                  ? 'bg-[#99338A] text-[#F7FAFF] shadow-sm'
                  : isLight
                  ? 'bg-[#FFFFFF] text-[#062159]/80'
                  : isTrian
                  ? 'bg-[#15635D] text-[#DDF7F3]'
                  : 'bg-[#071A40] text-[#DEE8FF]/80'
              }`}
            >
              Без обводки
            </button>
          </div>

          <div>
            <div className={`mb-1 text-[10px] font-semibold ${secondaryText}`}>
              Колір символу
            </div>
            <div className="flex flex-wrap gap-1.5">
              {STICKER_COLORS.map((col) => {
                const active =
                  selectedSticker.color.toLowerCase() === col.hex.toLowerCase();
                return (
                  <button
                    key={col.hex}
                    type="button"
                    title={col.name}
                    aria-label={`Колір символу: ${col.name}`}
                    onClick={() => updateSelectedSticker({ color: col.hex })}
                    className={`h-5 w-5 cursor-pointer rounded-full shadow-sm transition ${
                      active
                        ? 'scale-115 ring-2 ring-[#F5B012]'
                        : 'opacity-85 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: col.hex }}
                  />
                );
              })}
            </div>
          </div>

          {selectedSticker.withCutout && (
            <div>
              <div className={`mb-1 text-[10px] font-semibold ${secondaryText}`}>
                Колір обводки
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { hex: '#F7FAFF', name: 'Біла паперова (стандарт)' },
                  { hex: '#8D0517', name: 'Бордова (як #%&)' },
                  { hex: '#FAF0D9', name: 'Кремова ФСНСТ' },
                  { hex: '#D7EFF4', name: 'Світло-бірюзова' },
                  { hex: '#062159', name: 'Темно-синя КС' },
                ].map((col) => {
                  const active =
                    (selectedSticker.strokeColor || '#F7FAFF').toLowerCase() ===
                    col.hex.toLowerCase();
                  return (
                    <button
                      key={col.hex}
                      type="button"
                      title={col.name}
                      aria-label={`Колір обводки: ${col.name}`}
                      onClick={() => updateSelectedSticker({ strokeColor: col.hex })}
                      className={`h-5 w-5 cursor-pointer rounded-full shadow-sm transition ${
                        active
                          ? 'scale-115 ring-2 ring-[#F5B012]'
                          : 'opacity-85 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: col.hex }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          <div className={`grid gap-2 ${isCompact ? 'grid-cols-1' : 'grid-cols-2'}`}>
            <div>
              <div className={`mb-0.5 flex justify-between text-[10px] ${secondaryText}`}>
                <span>Розмір</span>
                <span>{Math.round(selectedSticker.scale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.45}
                max={2.2}
                step={0.05}
                value={selectedSticker.scale}
                onChange={(e) =>
                  updateSelectedSticker({ scale: Number(e.target.value) })
                }
                className="w-full accent-[#F5B012]"
              />
            </div>
            <div>
              <div className={`mb-0.5 flex justify-between text-[10px] ${secondaryText}`}>
                <span>Поворот</span>
                <span>{selectedSticker.rotation}°</span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                step={1}
                value={selectedSticker.rotation}
                onChange={(e) =>
                  updateSelectedSticker({ rotation: Number(e.target.value) })
                }
                className="w-full accent-[#ED6B40]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const renderPhotoControls = (
    defaultHasCutout: boolean,
    allowCutoutToggle = false
  ) => {
    const isGroup72Photo = Boolean(
      activePhoto &&
        (activePhoto.id === GROUP72_ASSET_ID || Array.isArray(activePhoto.group72Colors))
    );
    const activeLogoVariant = findKsLogoVariant(activePhoto);
    const isKsLogoPhoto = Boolean(activeLogoVariant);
    const isBuiltinCutoutLogo = Boolean(activeLogoVariant?.hasBuiltinCutout);
    const effectiveHasCutout = activePhoto
      ? isBuiltinCutoutLogo
        ? false
        : activePhoto.withCutout ?? (isGroup72Photo || isKsLogoPhoto ? false : defaultHasCutout)
      : defaultHasCutout;

    return (
    <div className={`space-y-3 rounded-2xl p-3.5 ${cardBg}`}>
      <div className="flex items-center justify-between gap-2">
        <span className={`text-xs font-bold ${primaryText}`}>
          Фото {slidePhotos.length > 0 ? `(${slidePhotos.length})` : ''}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenAssetPicker('add')}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition hover:bg-[#1E8E96] hover:text-[#F7FAFF] hover:shadow-sm ${neutralActionCls}`}
          >
            <ImagePlus className="h-3.5 w-3.5" />
            {slidePhotos.length > 0 ? '+ Ще фото' : 'Додати'}
          </button>
          {activePhoto && (
            <button
              type="button"
              onClick={removeActivePhoto}
              className={`cursor-pointer rounded-full p-1.5 transition hover:bg-[#8D0517] hover:text-[#F7FAFF] ${neutralActionCls}`}
              title="Видалити обране фото"
              aria-label="Видалити обране фото"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Photo selector chips when 1+ photos exist */}
      {slidePhotos.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {slidePhotos.map((p, idx) => {
            const isSel = activePhoto?.uid === p.uid;
            return (
              <button
                key={p.uid}
                type="button"
                onClick={() => onSelectPhoto(p.uid)}
                className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                  isSel
                    ? 'bg-[#0075B2] text-[#F7FAFF] shadow-sm'
                    : inactiveBtnCls
                }`}
              >
                Фото {idx + 1}: {p.label.slice(0, 14)}
              </button>
            );
          })}
        </div>
      )}

      {activePhoto ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className={`truncate text-[11px] font-medium ${secondaryText}`}>
              {activePhoto.label}
            </span>
            <button
              type="button"
              onClick={() => onOpenAssetPicker('replace', activePhoto.uid)}
              className={`shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[10px] font-bold transition hover:bg-[#0075B2] hover:text-[#F7FAFF] ${neutralActionCls}`}
            >
              Замінити
            </button>
          </div>

          {/* Per-photo cutout outline toggle (enabled on ALL inner slides, Freestyle, Group 72 & non-cutout KS Logos!) */}
          {(allowCutoutToggle || isGroup72Photo || isKsLogoPhoto) && !isBuiltinCutoutLogo && (
            <div className="space-y-1.5">
              <span className={`block text-[11px] font-semibold ${secondaryText}`}>
                Біла висічка (обводка)
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => updateActivePhoto({ withCutout: true })}
                  className={`cursor-pointer rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition ${
                    effectiveHasCutout
                      ? 'bg-[#062159] text-[#F7FAFF] shadow-sm'
                      : inactiveBtnCls
                  }`}
                >
                  З обводкою
                </button>
                <button
                  type="button"
                  onClick={() => updateActivePhoto({ withCutout: false })}
                  className={`cursor-pointer rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition ${
                    !effectiveHasCutout
                      ? 'bg-[#99338A] text-[#F7FAFF] shadow-sm'
                      : inactiveBtnCls
                  }`}
                >
                  Без обводки
                </button>
              </div>
            </div>
          )}

          {/* Special 5-variant KS Logo switcher OR 5-layer Group 72 color customizer OR standard photo highlight swatches */}
          {isKsLogoPhoto ? (
            <div className={`space-y-2 rounded-xl p-2.5 ${innerPillBg}`}>
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[11px] font-extrabold ${primaryText}`}>
                  Варіант логотипа КС (5)
                </span>
                {isBuiltinCutoutLogo && (
                  <span className="rounded-full bg-[#F5B012]/20 px-2 py-0.5 text-[9px] font-bold text-[#F5B012]">
                    Фірмова висічка
                  </span>
                )}
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {KS_LOGO_VARIANTS.map((variant) => {
                  const isSel = activeLogoVariant?.id === variant.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      title={variant.title}
                      aria-label={variant.title}
                      onClick={() =>
                        updateActivePhoto({
                          id: variant.id,
                          src: variant.src,
                          label: variant.title,
                          withCutout: variant.hasBuiltinCutout
                            ? false
                            : activePhoto.withCutout,
                        })
                      }
                      className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl p-1 transition ${
                        isSel
                          ? 'ring-2 ring-[#F5B012] bg-[#F5B012]/10'
                          : 'opacity-85 hover:opacity-100 hover:ring-1 hover:ring-[#0075B2]'
                      }`}
                    >
                      <span
                        className={`flex h-9 w-full items-center justify-center rounded-lg p-1 shadow-sm ring-1 ring-black/10 ${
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
                      <span className={`w-full truncate text-center text-[9px] font-bold ${secondaryText}`}>
                        {variant.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : isGroup72Photo ? (
            (() => {
              const g72Colors: [string, string, string, string, string] =
                activePhoto.group72Colors && activePhoto.group72Colors.length === 5
                  ? activePhoto.group72Colors
                  : [...GROUP72_DEFAULT_COLORS];

              const setLayerColor = (layerIdx: number, hex: string) => {
                const next = [...g72Colors] as [string, string, string, string, string];
                next[layerIdx] = hex;
                updateActivePhoto({ group72Colors: next });
              };

              return (
                <div className={`space-y-2.5 rounded-xl p-2.5 ${innerPillBg}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[11px] font-extrabold ${primaryText}`}>
                      Кольори колажу (5 шарів)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateActivePhoto({
                          group72Colors: [...GROUP72_DEFAULT_COLORS] as [
                            string,
                            string,
                            string,
                            string,
                            string,
                          ],
                        })
                      }
                      title="Повернути оригінальні кольори Group 72"
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold transition hover:bg-[#0075B2] hover:text-[#F7FAFF] ${neutralActionCls}`}
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      Скинути
                    </button>
                  </div>

                  <div className="space-y-2">
                    {GROUP72_LAYER_LABELS.map((layerLabel, layerIdx) => {
                      const curHex = g72Colors[layerIdx] || GROUP72_DEFAULT_COLORS[layerIdx];
                      const isQuick = GROUP72_QUICK_SWATCHES.some(
                        (s) => s.toLowerCase() === curHex.toLowerCase()
                      );
                      return (
                        <div key={layerLabel} className="space-y-1">
                          <div className="flex items-center justify-between text-[10px]">
                            <span className={`flex items-center gap-1.5 font-semibold ${secondaryText}`}>
                              <span
                                className="h-2.5 w-2.5 rounded-full ring-1 ring-white/40"
                                style={{ backgroundColor: curHex }}
                              />
                              {layerLabel}
                            </span>
                            <span className={`font-mono text-[9px] ${secondaryText}`}>
                              {curHex.toUpperCase()}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {GROUP72_QUICK_SWATCHES.map((hex) => {
                              const isSel = curHex.toLowerCase() === hex.toLowerCase();
                              return (
                                <button
                                  key={hex}
                                  type="button"
                                  title={`${layerLabel}: ${hex}`}
                                  aria-label={`${layerLabel}: ${hex}`}
                                  onClick={() => setLayerColor(layerIdx, hex)}
                                  className={`h-4 w-4 cursor-pointer rounded-full shadow-sm transition ${
                                    isSel
                                      ? 'scale-120 ring-2 ring-[#F5B012] ring-offset-1'
                                      : 'opacity-85 hover:scale-110 hover:opacity-100'
                                  }`}
                                  style={{ backgroundColor: hex }}
                                />
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => setGroup72ModalLayerIdx(layerIdx)}
                              title={`Усі кольори брендбуку або свій колір для «${layerLabel}»`}
                              aria-label={`Обрати інший колір для ${layerLabel}`}
                              className={`relative flex h-4 w-4 cursor-pointer items-center justify-center rounded-full shadow-sm transition ${
                                !isQuick
                                  ? 'scale-120 ring-2 ring-[#F5B012] ring-offset-1'
                                  : 'opacity-90 hover:scale-110 hover:opacity-100'
                              }`}
                              style={{ background: RAINBOW_WHEEL_BG }}
                            >
                              {!isQuick && (
                                <span
                                  className="h-2 w-2 rounded-full ring-1 ring-white/90"
                                  style={{ backgroundColor: curHex }}
                                />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <ExtendedColorModal
                    isOpen={group72ModalLayerIdx !== null}
                    title={
                      group72ModalLayerIdx !== null
                        ? `Колір шару: ${GROUP72_LAYER_LABELS[group72ModalLayerIdx]}`
                        : 'Колір шару'
                    }
                    selectedHex={
                      group72ModalLayerIdx !== null
                        ? g72Colors[group72ModalLayerIdx]
                        : GROUP72_DEFAULT_COLORS[0]
                    }
                    uiTheme={uiTheme}
                    onSelectHex={(hex) => {
                      if (group72ModalLayerIdx !== null) {
                        setLayerColor(group72ModalLayerIdx, hex);
                      }
                    }}
                    onClose={() => setGroup72ModalLayerIdx(null)}
                  />
                </div>
              );
            })()
          ) : (
            (() => {
              const currentPhotoColor = activePhoto.whiteReplaceColor || COLORS.cutoutWhite;
              const isPresetSwatch = WHITE_REPLACE_SWATCHES.some(
                (sw) => sw.hex.toLowerCase() === currentPhotoColor.toLowerCase()
              );
              const isDarkInverted = isDarkPhotoColorHex(currentPhotoColor);
              return (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className={`font-semibold ${secondaryText}`}>
                      Колір тонування фото
                    </span>
                    <span className={`font-mono text-[10px] ${secondaryText}`}>
                      {currentPhotoColor.toUpperCase()}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {WHITE_REPLACE_SWATCHES.map((sw) => {
                      const isSel =
                        currentPhotoColor.toLowerCase() === sw.hex.toLowerCase();
                      return (
                        <button
                          key={sw.hex}
                          type="button"
                          title={`${sw.label} (${sw.hex})`}
                          aria-label={`Колір тонування фото: ${sw.label}`}
                          onClick={() => updateActivePhoto({ whiteReplaceColor: sw.hex })}
                          className={`h-5 w-5 cursor-pointer rounded-full shadow-sm transition ${
                            isSel
                              ? 'scale-115 ring-2 ring-[#F5B012] ring-offset-1'
                              : 'opacity-85 hover:scale-110 hover:opacity-100'
                          }`}
                          style={{
                            backgroundColor: sw.hex,
                            boxShadow: isLight
                              ? 'inset 0 0 0 1px rgba(6,33,89,0.18)'
                              : undefined,
                          }}
                        />
                      );
                    })}

                    {/* Extended Brandbook Palette + Custom Color Modal button for photos */}
                    <button
                      type="button"
                      onClick={() => setPhotoColorModalOpen(true)}
                      title="Додаткові кольори брендбуку та свій колір (темні кольори замінять тіні, світла частина стане синьою)"
                      aria-label="Додаткові кольори для фото"
                      className={`relative flex h-5 w-5 cursor-pointer items-center justify-center rounded-full shadow-sm transition ${
                        !isPresetSwatch
                          ? 'scale-115 ring-2 ring-[#F5B012] ring-offset-1'
                          : 'opacity-90 hover:scale-110 hover:opacity-100'
                      }`}
                      style={{
                        background: RAINBOW_WHEEL_BG,
                      }}
                    >
                      {!isPresetSwatch && (
                        <span
                          className="h-2.5 w-2.5 rounded-full ring-1 ring-white/90"
                          style={{ backgroundColor: currentPhotoColor }}
                        />
                      )}
                    </button>
                  </div>
                  {isDarkInverted && (
                    <p
                      className={`text-[10px] leading-snug ${
                        isLight
                          ? 'text-[#0075B2]'
                          : isTrian
                          ? 'text-[#8DE97B]'
                          : 'text-[#8BB9FF]'
                      }`}
                    >
                      Темний колір: тіні фото у ваш колір, світла частина — синя
                    </p>
                  )}

                  <ExtendedColorModal
                    isOpen={photoColorModalOpen}
                    title="Колір тонування фото"
                    selectedHex={currentPhotoColor}
                    mode="photo"
                    uiTheme={uiTheme}
                    onSelectHex={(hex) => updateActivePhoto({ whiteReplaceColor: hex })}
                    onClose={() => setPhotoColorModalOpen(false)}
                  />
                </div>
              );
            })()
          )}

          {/* Zoom */}
          <div>
            <div className={`mb-1 flex justify-between text-[11px] ${secondaryText}`}>
              <span>Масштаб</span>
              <span className={`font-mono font-semibold ${primaryText}`}>
                {Math.round(activePhoto.scale * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.25}
              max={2.8}
              step={0.01}
              value={activePhoto.scale}
              onChange={(e) => updateActivePhoto({ scale: Number(e.target.value) })}
              className="w-full accent-[#1E8E96]"
            />
          </div>

          {/* Rotation */}
          <div>
            <div className={`mb-1 flex justify-between text-[11px] ${secondaryText}`}>
              <span>Поворот</span>
              <span className={`font-mono font-semibold ${primaryText}`}>
                {activePhoto.rotation}°
              </span>
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              step={1}
              value={activePhoto.rotation}
              onChange={(e) => updateActivePhoto({ rotation: Number(e.target.value) })}
              className="w-full accent-[#F5B012]"
            />
          </div>

          {/* Mirror / Flip photo controls */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => updateActivePhoto({ flipX: !activePhoto.flipX })}
              aria-pressed={Boolean(activePhoto.flipX)}
              title="Віддзеркалити фото по горизонталі (ліво ↔ право)"
              className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] font-bold transition ${
                activePhoto.flipX
                  ? 'bg-[#0075B2] text-[#F7FAFF] shadow-sm'
                  : `${neutralActionCls} hover:bg-[#0075B2] hover:text-[#F7FAFF] hover:shadow-sm`
              }`}
            >
              <FlipHorizontal2 className="h-3.5 w-3.5 shrink-0" />
              Віддзеркалити
            </button>
            <button
              type="button"
              onClick={() => updateActivePhoto({ flipY: !activePhoto.flipY })}
              aria-pressed={Boolean(activePhoto.flipY)}
              title="Перевернути фото по вертикалі (верх ↕ низ)"
              className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] font-bold transition ${
                activePhoto.flipY
                  ? 'bg-[#1E8E96] text-[#F7FAFF] shadow-sm'
                  : `${neutralActionCls} hover:bg-[#1E8E96] hover:text-[#F7FAFF] hover:shadow-sm`
              }`}
            >
              <FlipVertical2 className="h-3.5 w-3.5 shrink-0" />
              По вертикалі
            </button>
          </div>

          {/* Actions: New Cutout Shape + Reset Position */}
          <div className="flex gap-2">
            {effectiveHasCutout && (
              <button
                type="button"
                onClick={() =>
                  updateActivePhoto({ cutoutSeed: activePhoto.cutoutSeed + 1 })
                }
                className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] font-extrabold transition hover:bg-[#F5B012] hover:text-[#03122E] hover:shadow-sm ${neutralActionCls}`}
              >
                <Scissors className="h-3.5 w-3.5" />
                Нова форма висічки
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                updateActivePhoto({
                  x: spec.defaultPhotoX,
                  y: spec.defaultPhotoY,
                  scale: spec.defaultPhotoScale,
                  rotation: -8,
                  flipX: false,
                  flipY: false,
                })
              }
              title="Скинути позицію фото"
              aria-label="Скинути позицію фото"
              className={`inline-flex cursor-pointer items-center justify-center rounded-xl px-3 py-2 text-[11px] font-bold transition hover:bg-[#4D2178] hover:text-[#F7FAFF] hover:shadow-sm ${neutralActionCls}`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <p className={`text-[11px] ${secondaryText}`}>
          Додайте фото з паку КС або завантажте своє — можна розмістити кілька фото на одному слайді.
        </p>
      )}
      {/* Quick-add KS Logo (all 5 brandbook variants) */}
      <div className={`space-y-2 rounded-xl p-2.5 ${innerPillBg}`}>
        <div className="flex items-center justify-between gap-2">
          <span className={`flex items-center gap-1.5 text-[11px] font-bold ${primaryText}`}>
            <Award className="h-3.5 w-3.5 text-[#0075B2]" />
            Додати логотип КС (5)
          </span>
          <span className={`text-[9px] font-semibold ${secondaryText}`}>
            Вектор у Figma
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {KS_LOGO_VARIANTS.map((variant) => (
            <button
              key={variant.id}
              type="button"
              onClick={() => onQuickAddLogo(variant)}
              title={`Додати: ${variant.title}`}
              aria-label={`Додати ${variant.title}`}
              className="group flex cursor-pointer flex-col items-center gap-1 rounded-xl p-1 transition hover:scale-105 hover:ring-2 hover:ring-[#F5B012]"
            >
              <span
                className={`flex h-9 w-full items-center justify-center rounded-lg p-1 shadow-sm ring-1 ring-black/10 ${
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
              <span className={`w-full truncate text-center text-[9px] font-bold ${secondaryText} group-hover:opacity-100`}>
                {variant.shortLabel}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
    );
  };

  const innerAllowsColoredBg =
    project.config.rubric === 'explainer' || project.config.rubric === 'freestyle';

  return (
    <aside
      className={`flex h-full w-full flex-col transition-colors duration-200 ${sidebarBg}`}
    >
      {/* Header: Official KS Logo + Collapse & Single Cycling Day / Night / Trian Button */}
      {!isMobileSheet && (
        <div
          className={`relative flex items-center justify-between gap-2 py-3.5 ${
            isCompact ? 'px-3.5' : 'px-5 py-4'
          } ${
            isLight
              ? 'bg-[#FFFFFF] shadow-[0_2px_12px_rgba(6,33,89,0.06)]'
              : isTrian
              ? 'bg-[#135D57] shadow-[0_2px_12px_rgba(5,32,29,0.28)]'
              : 'bg-[#062159]/55'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <KsLogo uiTheme={uiTheme} compact={isCompact} />
            <div className="min-w-0">
              <h1
                className={`truncate font-black uppercase tracking-tight ${
                  isCompact ? 'text-sm' : 'text-base'
                } ${primaryText}`}
                style={{ fontFamily: 'var(--font-kyiv)' }}
              >
                КС НаУКМА
              </h1>
              <p className={`truncate text-[11px] font-medium ${secondaryText}`}>
                Генератор постів
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {/* Single Cycling Theme Button: Day (Light) → Night (Dark) → Trian (Dark ФМВВ Green) */}
            <button
              type="button"
              onClick={onCycleUiTheme}
              title={
                uiTheme === 'light'
                  ? 'Day · Світла тема (клік — перемкнути на Ніч)'
                  : uiTheme === 'dark'
                  ? 'Night · Темна тема (клік — перемкнути на Trian)'
                  : 'Trian · 32:00–7:59 (клік — перемкнути на День)'
              }
              aria-label={
                uiTheme === 'light'
                  ? 'Світла тема (перемкнути режим)'
                  : uiTheme === 'dark'
                  ? 'Темна тема (перемкнути режим)'
                  : 'Режим Trian (перемкнути режим)'
              }
              className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition ${
                isLight
                  ? 'bg-[#EAF0FF] text-[#062159] hover:bg-[#062159] hover:text-[#F7FAFF]'
                  : isTrian
                  ? 'bg-[#0A3532] text-[#8DE97B] hover:bg-[#8DE97B] hover:text-[#0A3532]'
                  : 'bg-[#03122E] text-[#DEE8FF] hover:bg-[#F5B012] hover:text-[#03122E]'
              }`}
            >
              <span
                key={uiTheme}
                className="ks-theme-icon-enter inline-flex items-center justify-center"
              >
                {uiTheme === 'light' ? (
                  <Sun className="h-4 w-4" />
                ) : uiTheme === 'dark' ? (
                  <Moon className="h-4 w-4" />
                ) : (
                  <TrianIcon className="h-[23px] w-[23px]" />
                )}
              </span>
            </button>

            {onCollapseDesktop && (
              <button
                type="button"
                onClick={onCollapseDesktop}
                title="Згорнути панель керування"
                aria-label="Згорнути панель керування"
                className={`hidden h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition lg:flex ${
                  isLight
                    ? 'bg-[#EAF0FF] text-[#062159] hover:bg-[#0075B2] hover:text-[#F7FAFF]'
                    : isTrian
                    ? 'bg-[#0A3532] text-[#DDF7F3] hover:bg-[#1E8E96] hover:text-[#F7FAFF]'
                    : 'bg-[#03122E] text-[#DEE8FF] hover:bg-[#0D52BF] hover:text-[#F7FAFF]'
                }`}
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {storageWarning && (
        <div className="mx-4 mt-3 flex items-start gap-2 rounded-xl bg-[#F5B012]/15 px-3 py-2 text-[11px] font-medium text-[#B08733]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F5B012]" />
          <span>{storageWarning}</span>
        </div>
      )}

      {/* Scrollable Borderless Controls Body */}
      <div className={`flex-1 space-y-5 overflow-y-auto py-4 ${isCompact ? 'px-3' : 'px-4'}`}>
        {/* 0. CANVAS FORMAT */}
        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h2 className={sectionTitleCls}>Формат полотна</h2>
            <span className={`font-mono text-[10px] ${secondaryText}`}>
              {spec.label} px
            </span>
          </div>
          <div className={`grid grid-cols-3 gap-1.5 rounded-2xl p-1.5 ${cardBg}`}>
            {FORMAT_ORDER.map((fid) => {
              const f = CANVAS_FORMATS[fid];
              const active = project.config.format === fid;
              return (
                <button
                  key={fid}
                  type="button"
                  onClick={() => onSelectFormat(fid)}
                  className={`flex flex-col items-center rounded-xl px-2 py-2 text-center transition ${
                    active ? FORMAT_ACTIVE_STYLES[fid] : inactiveBtnCls
                  }`}
                >
                  <span className="text-xs font-extrabold">{fid}</span>
                  <span className="text-[10px] opacity-85">{f.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 1. RUBRIC PRESETS + FREESTYLE (Clean, no verbose rules box!) */}
        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h2 className={sectionTitleCls}>1. Рубрика</h2>
            <span className={`text-[10px] font-medium ${secondaryText}`}>
              4 пресети + Фрістайл
            </span>
          </div>

          <div className={`grid gap-2 ${isCompact ? 'grid-cols-1' : 'grid-cols-2'}`}>
            {RUBRIC_ORDER.map((rid) => {
              const preset = RUBRIC_PRESETS[rid];
              const active = project.config.rubric === rid;
              const isFreestyle = rid === 'freestyle';

              const previewBg =
                rid === 'summary'
                  ? COLORS.deepNavy
                  : rid === 'announcement'
                  ? COLORS.lightBg
                  : rid === 'explainer'
                  ? project.config.explainerBgColor
                  : rid === 'freestyle'
                  ? project.config.freestyleBgColor
                  : COLORS.crosspostNavy;

              const previewText =
                rid === 'summary'
                  ? project.config.summaryAccentColor
                  : rid === 'announcement'
                  ? COLORS.ksRoyalBlue
                  : rid === 'explainer'
                  ? isLightHex(project.config.explainerBgColor)
                    ? COLORS.ksDarkBlue
                    : COLORS.cutoutWhite
                  : rid === 'freestyle'
                  ? project.config.freestyleTitleColor
                  : COLORS.cutoutWhite;

              // Dynamic active button colors synced directly to the rubric's live settings
              const activeBg =
                rid === 'summary'
                  ? project.config.summaryAccentColor
                  : rid === 'announcement'
                  ? project.config.announcementTintColor
                  : rid === 'explainer'
                  ? project.config.explainerBgColor
                  : rid === 'freestyle'
                  ? project.config.freestyleBgColor
                  : COLORS.crosspostNavy;

              const activeBgIsLight = isLightHex(activeBg);
              const activeText =
                rid === 'freestyle' &&
                isLightHex(project.config.freestyleTitleColor) !== activeBgIsLight
                  ? project.config.freestyleTitleColor
                  : activeBgIsLight
                  ? COLORS.deepNavy
                  : COLORS.cutoutWhite;

              const badgeBg =
                active && (rid === 'explainer' || rid === 'freestyle' || rid === 'crosspost')
                  ? activeBgIsLight
                    ? 'rgba(3, 18, 46, 0.12)'
                    : 'rgba(247, 250, 255, 0.18)'
                  : previewBg;

              const badgeText =
                active && (rid === 'explainer' || rid === 'freestyle' || rid === 'crosspost')
                  ? activeText
                  : previewText;

              const needsDarkRing =
                active &&
                !isLight &&
                (activeBg.toLowerCase() === COLORS.deepNavy.toLowerCase() ||
                  activeBg.toLowerCase() === COLORS.crosspostNavy.toLowerCase() ||
                  activeBg.toLowerCase() === COLORS.ksDarkBlue.toLowerCase());

              const needsLightRing =
                active &&
                isLight &&
                (activeBg.toLowerCase() === COLORS.lightBg.toLowerCase() ||
                  activeBg.toLowerCase() === COLORS.cutoutWhite.toLowerCase());

              return (
                <button
                  key={rid}
                  type="button"
                  onClick={() => onSelectRubric(rid)}
                  style={
                    active
                      ? { backgroundColor: activeBg, color: activeText }
                      : undefined
                  }
                  className={`group flex cursor-pointer flex-col gap-1.5 rounded-2xl p-3 text-left transition ${
                    isFreestyle && !isCompact ? 'col-span-2' : ''
                  } ${
                    active
                      ? `shadow-md ${
                          needsDarkRing
                            ? 'ring-2 ring-[#0D52BF]'
                            : needsLightRing
                            ? 'ring-2 ring-[#062159]/30'
                            : ''
                        }`
                      : isLight
                      ? 'bg-[#FFFFFF] text-[#03122E] shadow-sm hover:bg-[#EAF0FF]'
                      : isTrian
                      ? 'bg-[#15635D] text-[#EFFDFB] shadow-sm hover:bg-[#1B7871]'
                      : 'bg-[#071A40] text-[#DEE8FF] hover:bg-[#0D2863]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-black shadow-sm"
                      style={{ backgroundColor: badgeBg, color: badgeText }}
                    >
                      Aa
                    </span>
                    <span
                      className="text-[11px] opacity-80"
                      style={{ fontFamily: 'var(--font-reggae)' }}
                    >
                      {preset.badge}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold leading-tight">
                      {preset.title}
                    </span>
                    {isFreestyle && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          active
                            ? activeBgIsLight
                              ? 'bg-[#03122E]/12'
                              : 'bg-white/20'
                            : isLight
                            ? 'bg-[#EBD6E8] text-[#732769]'
                            : 'bg-[#99338A]/35 text-[#EBD6E8]'
                        }`}
                      >
                        Вільні кольори
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. ACTIVE SLIDE SETTINGS */}
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className={sectionTitleCls}>
              2.{' '}
              {activeSlide.type === 'cover'
                ? 'Обкладинка (Слайд 1)'
                : `Слайд ${project.activeSlideIndex + 1}`}
            </h2>
          </div>

          {activeSlide.type === 'cover' ? (
            <div className="space-y-3">
              {/* Rubric-specific Color Controls */}
              {project.config.rubric === 'summary' && (
                <div className="space-y-3">
                  <ShadeColorPicker
                    label="Колір заголовка та стрілки"
                    shade={project.config.summaryColorShade}
                    selectedHex={project.config.summaryAccentColor}
                    families={FACULTY_COLOR_FAMILIES.filter((f) => f.onDarkNavy)}
                    uiTheme={uiTheme}
                    onChangeShade={(shade, nextHex) =>
                      onUpdateConfig({
                        summaryColorShade: shade,
                        summaryAccentColor: nextHex,
                      })
                    }
                    onSelectHex={(hex) => onUpdateConfig({ summaryAccentColor: hex })}
                  />

                  <div className={`space-y-2 rounded-2xl p-3.5 ${cardBg}`}>
                    <label className={`block text-xs font-bold ${primaryText}`}>
                      Обробка фото
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateConfig({ summaryPhotoMode: 'blue-duotone' })
                        }
                        className={`rounded-xl px-2.5 py-2 text-[11px] font-bold transition ${
                          project.config.summaryPhotoMode === 'blue-duotone'
                            ? 'bg-[#0D52BF] text-[#F7FAFF] shadow-sm'
                            : inactiveBtnCls
                        }`}
                      >
                        Синій дуотон
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateConfig({ summaryPhotoMode: 'accent-tint' })
                        }
                        className={`rounded-xl px-2.5 py-2 text-[11px] font-bold transition ${
                          project.config.summaryPhotoMode === 'accent-tint'
                            ? 'bg-[#ED6B40] text-[#F7FAFF] shadow-sm'
                            : inactiveBtnCls
                        }`}
                      >
                        У колір заголовка
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {project.config.rubric === 'announcement' && (
                <ShadeColorPicker
                  label="Тонування фото (без висічки)"
                  shade={project.config.announcementColorShade}
                  selectedHex={project.config.announcementTintColor}
                  families={FACULTY_COLOR_FAMILIES}
                  uiTheme={uiTheme}
                  onChangeShade={(shade, nextHex) =>
                    onUpdateConfig({
                      announcementColorShade: shade,
                      announcementTintColor: nextHex,
                    })
                  }
                  onSelectHex={(hex) => onUpdateConfig({ announcementTintColor: hex })}
                />
              )}

              {project.config.rubric === 'explainer' && (
                <ShadeColorPicker
                  label="Колір фону факультету"
                  shade={project.config.explainerColorShade}
                  selectedHex={project.config.explainerBgColor}
                  families={FACULTY_COLOR_FAMILIES.filter((f) => f.explainerSuitable)}
                  uiTheme={uiTheme}
                  onChangeShade={(shade, nextHex) =>
                    onUpdateConfig({
                      explainerColorShade: shade,
                      explainerBgColor: nextHex,
                    })
                  }
                  onSelectHex={(hex) => onUpdateConfig({ explainerBgColor: hex })}
                />
              )}

              {project.config.rubric === 'freestyle' && (
                <div className="space-y-3">
                  <ShadeColorPicker
                    label="Фон обкладинки (Фрістайл)"
                    shade={project.config.freestyleBgShade}
                    selectedHex={project.config.freestyleBgColor}
                    families={FACULTY_COLOR_FAMILIES}
                    uiTheme={uiTheme}
                    includeBaseSwatches
                    onChangeShade={(shade, nextHex) =>
                      onUpdateConfig({
                        freestyleBgShade: shade,
                        freestyleBgColor: nextHex,
                      })
                    }
                    onSelectHex={(hex) => onUpdateConfig({ freestyleBgColor: hex })}
                  />

                  <ShadeColorPicker
                    label="Колір заголовка і стрілки"
                    shade={project.config.freestyleTitleShade}
                    selectedHex={project.config.freestyleTitleColor}
                    families={FACULTY_COLOR_FAMILIES}
                    uiTheme={uiTheme}
                    includeBaseSwatches
                    onChangeShade={(shade, nextHex) =>
                      onUpdateConfig({
                        freestyleTitleShade: shade,
                        freestyleTitleColor: nextHex,
                      })
                    }
                    onSelectHex={(hex) => onUpdateConfig({ freestyleTitleColor: hex })}
                  />

                  {/* Freestyle Cover Headline Outline Control (prominent right beside title color) */}
                  <div className={`space-y-2.5 rounded-2xl p-3.5 ${cardBg}`}>
                    <label
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-[11px] font-bold transition ${
                        activeSlide.headlineOutline
                          ? 'bg-[#0A3D8F] text-[#F7FAFF] shadow-sm ring-2 ring-[#F7FAFF]/60'
                          : inactiveBtnCls
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={Boolean(activeSlide.headlineOutline)}
                          onChange={(e) =>
                            onUpdateCover((prev) => ({
                              ...prev,
                              headlineOutline: e.target.checked,
                            }))
                          }
                          className="rounded accent-[#F5B012]"
                        />
                        Обводка заголовка
                      </span>
                      <span
                        className={`text-[10px] font-mono ${
                          activeSlide.headlineOutline ? 'text-[#DEE8FF]' : secondaryText
                        }`}
                      >
                        {(activeSlide.headlineOutlineColor || COLORS.cutoutWhite).toUpperCase()}
                      </span>
                    </label>

                    {activeSlide.headlineOutline && (
                      <div className="space-y-1.5">
                        <div className={`text-[10px] font-semibold ${secondaryText}`}>
                          Колір обводки заголовка
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {[
                            { hex: '#F7FAFF', name: 'Біла паперова (стандарт)' },
                            { hex: '#03122E', name: 'Глибокий синій КС' },
                            { hex: '#8D0517', name: 'Бордова ФПвН' },
                            { hex: '#FAF0D9', name: 'Кремова ФСНСТ' },
                            { hex: '#D7EFF4', name: 'Світло-бірюзова ФМВВ' },
                            { hex: '#F5B012', name: 'Золота ФСНСТ' },
                          ].map((col) => {
                            const curOutline =
                              activeSlide.headlineOutlineColor || COLORS.cutoutWhite;
                            const isSel =
                              curOutline.toLowerCase() === col.hex.toLowerCase();
                            return (
                              <button
                                key={col.hex}
                                type="button"
                                title={`${col.name} (${col.hex})`}
                                aria-label={`Колір обводки заголовка: ${col.name}`}
                                onClick={() =>
                                  onUpdateCover((prev) => ({
                                    ...prev,
                                    headlineOutlineColor: col.hex,
                                  }))
                                }
                                className={`h-5 w-5 cursor-pointer rounded-full shadow-sm transition ${
                                  isSel
                                    ? 'scale-115 ring-2 ring-[#F5B012] ring-offset-1'
                                    : 'opacity-85 hover:scale-110 hover:opacity-100'
                                }`}
                                style={{
                                  backgroundColor: col.hex,
                                  boxShadow: isLight
                                    ? 'inset 0 0 0 1px rgba(6,33,89,0.18)'
                                    : undefined,
                                }}
                              />
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => setHeadlineOutlineModalOpen(true)}
                            title="Усі кольори брендбуку або свій колір для обводки заголовка"
                            aria-label="Додаткові кольори обводки заголовка"
                            className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full shadow-sm transition opacity-90 hover:scale-110 hover:opacity-100"
                            style={{ background: RAINBOW_WHEEL_BG }}
                          />
                        </div>
                        <ExtendedColorModal
                          isOpen={headlineOutlineModalOpen}
                          title="Колір обводки заголовка"
                          selectedHex={
                            activeSlide.headlineOutlineColor || COLORS.cutoutWhite
                          }
                          uiTheme={uiTheme}
                          onSelectHex={(hex) =>
                            onUpdateCover((prev) => ({
                              ...prev,
                              headlineOutlineColor: hex,
                            }))
                          }
                          onClose={() => setHeadlineOutlineModalOpen(false)}
                        />
                      </div>
                    )}
                  </div>

                  <div className={`space-y-2.5 rounded-2xl p-3.5 ${cardBg}`}>
                    <span className={`block text-xs font-bold ${primaryText}`}>
                      Стиль фото (Фрістайл)
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateConfig({ freestylePhotoMode: 'blue-duotone' })
                        }
                        className={`rounded-xl px-2 py-2 text-[11px] font-bold transition ${
                          project.config.freestylePhotoMode === 'blue-duotone'
                            ? 'bg-[#0D52BF] text-[#F7FAFF] shadow-sm'
                            : inactiveBtnCls
                        }`}
                      >
                        Синій дуотон
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateConfig({ freestylePhotoMode: 'accent-tint' })
                        }
                        className={`rounded-xl px-2 py-2 text-[11px] font-bold transition ${
                          project.config.freestylePhotoMode === 'accent-tint'
                            ? 'bg-[#ED6B40] text-[#F7FAFF] shadow-sm'
                            : inactiveBtnCls
                        }`}
                      >
                        У колір заголовка
                      </button>
                    </div>
                    <label
                      className={`flex cursor-pointer items-center gap-2 text-[11px] font-medium ${primaryText}`}
                    >
                      <input
                        type="checkbox"
                        checked={project.config.freestylePhotoCutout}
                        onChange={(e) =>
                          onUpdateConfig({ freestylePhotoCutout: e.target.checked })
                        }
                        className="rounded accent-[#1E8E96]"
                      />
                      Біла паперова висічка (#F7FAFF)
                    </label>
                  </div>
                </div>
              )}

              {/* Cover Multi-Photo Controls */}
              {renderPhotoControls(
                theme.photoHasCutout,
                project.config.rubric === 'freestyle'
              )}

              {/* Cover Typography — Only Headline 100–125 pt adjustable */}
              <div className={`space-y-3 rounded-2xl p-3.5 ${cardBg}`}>
                <span className={`block text-xs font-bold ${primaryText}`}>
                  Типографіка обкладинки
                </span>
                <div>
                  <div className={`mb-1 flex justify-between text-[11px] ${secondaryText}`}>
                    <span>Заголовок (KyivType Heavy)</span>
                    <span className={`font-mono font-semibold ${primaryText}`}>
                      {Math.max(100, Math.min(125, activeSlide.headlineSize))} pt
                    </span>
                  </div>
                  <input
                    type="range"
                    min={100}
                    max={125}
                    step={1}
                    value={Math.max(100, Math.min(125, activeSlide.headlineSize))}
                    onChange={(e) =>
                      onUpdateCover((prev) => ({
                        ...prev,
                        headlineSize: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#0075B2]"
                  />
                </div>

                {(project.config.rubric === 'explainer' ||
                  project.config.rubric === 'freestyle') && (
                  <label
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-[11px] font-bold transition ${
                      activeSlide.headlineOutline
                        ? 'bg-[#0A3D8F] text-[#F7FAFF] shadow-sm ring-2 ring-[#F7FAFF]/60'
                        : inactiveBtnCls
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={Boolean(activeSlide.headlineOutline)}
                        onChange={(e) =>
                          onUpdateCover((prev) => ({
                            ...prev,
                            headlineOutline: e.target.checked,
                          }))
                        }
                        className="rounded accent-[#F5B012]"
                      />
                      {project.config.rubric === 'freestyle'
                        ? 'Обводка заголовка'
                        : 'Заголовок з білою обводкою'}
                    </span>
                    <span
                      className={`text-[10px] font-mono ${
                        activeSlide.headlineOutline ? 'text-[#DEE8FF]' : secondaryText
                      }`}
                    >
                      {project.config.rubric === 'freestyle'
                        ? (activeSlide.headlineOutlineColor || COLORS.cutoutWhite).toUpperCase()
                        : '#F7FAFF'}
                    </span>
                  </label>
                )}

                <div className={`flex flex-wrap gap-3 text-[11px] font-semibold ${primaryText}`}>
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={activeSlide.showMetadata}
                      onChange={(e) =>
                        onUpdateCover(
                          (prev) => ({
                            ...prev,
                            showMetadata: e.target.checked,
                          }),
                          'metadata'
                        )
                      }
                      className="rounded accent-[#1E8E96]"
                    />
                    Метадані
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={activeSlide.showNumber}
                      onChange={(e) =>
                        onUpdateCover(
                          (prev) => ({
                            ...prev,
                            showNumber: e.target.checked,
                            numberText:
                              e.target.checked && !prev.numberText.trim()
                                ? RUBRIC_PRESETS[project.config.rubric].defaults.numberText ||
                                  '№ 2'
                                : prev.numberText,
                          }),
                          'number'
                        )
                      }
                      className="rounded accent-[#F5B012]"
                    />
                    Номер (№)
                  </label>
                </div>

                {/* Cover Arrow Selector: Right (-> Instagram), Down (↓ WhatsApp, Group 90.svg), or Off */}
                <div className="space-y-1.5">
                  <span className={`block text-[11px] font-semibold ${secondaryText}`}>
                    Стрілка на обкладинці
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCover((prev) => ({
                          ...prev,
                          showArrow: true,
                          arrowDirection: 'right',
                        }))
                      }
                      title="Стрілка вправо -> (для Instagram-каруселі)"
                      className={`cursor-pointer rounded-xl px-2 py-1.5 text-[11px] font-bold transition ${
                        activeSlide.showArrow && (activeSlide.arrowDirection ?? 'right') === 'right'
                          ? 'bg-[#ED6B40] text-[#F7FAFF] shadow-sm'
                          : inactiveBtnCls
                      }`}
                    >
                      Вправо →
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCover((prev) => ({
                          ...prev,
                          showArrow: true,
                          arrowDirection: 'down',
                        }))
                      }
                      title="Стрілка вниз ↓ (для WhatsApp)"
                      className={`cursor-pointer rounded-xl px-2 py-1.5 text-[11px] font-bold transition ${
                        activeSlide.showArrow && activeSlide.arrowDirection === 'down'
                          ? 'bg-[#006E30] text-[#F7FAFF] shadow-sm'
                          : inactiveBtnCls
                      }`}
                    >
                      Вниз ↓
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCover((prev) => ({
                          ...prev,
                          showArrow: false,
                        }))
                      }
                      title="Приховати стрілку на обкладинці"
                      className={`cursor-pointer rounded-xl px-2 py-1.5 text-[11px] font-bold transition ${
                        !activeSlide.showArrow
                          ? 'bg-[#062159] text-[#F7FAFF] shadow-sm'
                          : inactiveBtnCls
                      }`}
                    >
                      Немає
                    </button>
                  </div>
                </div>
              </div>

              {/* Stickers Panel (Cover) */}
              {renderStickerControls()}
            </div>
          ) : (
            /* INNER SLIDE SETTINGS (SLIDE 2+) */
            <div className="space-y-3">
              {isInnerOverflowing && (
                <div className="space-y-2 rounded-2xl bg-[#8D0517] p-3.5 text-[#F7FAFF] shadow-md">
                  <div className="flex items-start gap-2 text-xs font-semibold">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F5B012]" />
                    <span>
                      Текст виходить за безпечну зону слайду! Скоротіть текст або перенесіть частину на наступний слайд.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onAddSlide}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#F5B012] py-2 text-xs font-extrabold text-[#03122E] shadow-sm transition hover:bg-[#FFC233]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Додати новий слайд
                  </button>
                </div>
              )}

              {/* Layout Switcher */}
              <div className={`space-y-2.5 rounded-2xl p-3.5 ${cardBg}`}>
                <label className={`block text-xs font-bold ${primaryText}`}>
                  Макет слайду
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateInner((prev) => ({ ...prev, layout: 'list' }), true)
                    }
                    className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition ${
                      activeSlide.layout === 'list'
                        ? 'bg-[#1E8E96] text-[#F7FAFF] shadow-sm'
                        : inactiveBtnCls
                    }`}
                  >
                    <LayoutList className="h-3.5 w-3.5" />
                    Список
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateInner((prev) => ({ ...prev, layout: 'blocks' }), true)
                    }
                    className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition ${
                      activeSlide.layout === 'blocks'
                        ? 'bg-[#0075B2] text-[#F7FAFF] shadow-sm'
                        : inactiveBtnCls
                    }`}
                  >
                    <SquareSplitVertical className="h-3.5 w-3.5" />
                    Блоки
                  </button>
                </div>

                {activeSlide.layout === 'list' ? (
                  <div className="space-y-2 pt-1">
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateInner((prev) => ({ ...prev, listStyle: 'numbered' }))
                        }
                        className={`rounded-xl py-1.5 text-[11px] font-bold transition ${
                          activeSlide.listStyle === 'numbered'
                            ? 'bg-[#F5B012] text-[#03122E] shadow-sm'
                            : inactiveBtnCls
                        }`}
                      >
                        1. 2. 3. Нумерований
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateInner((prev) => ({ ...prev, listStyle: 'bulleted' }))
                        }
                        className={`rounded-xl py-1.5 text-[11px] font-bold transition ${
                          activeSlide.listStyle === 'bulleted'
                            ? 'bg-[#ED6B40] text-[#F7FAFF] shadow-sm'
                            : inactiveBtnCls
                        }`}
                      >
                        - Маркований
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateInner(
                          (prev) => ({
                            ...prev,
                            listItemsHtml: [...prev.listItemsHtml, 'тєкст тєкст тєкст'],
                          }),
                          true
                        )
                      }
                      className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition hover:bg-[#006E30] hover:text-[#F7FAFF] hover:shadow-sm ${neutralActionCls}`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Додати пункт списку
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateInner((prev) => ({ ...prev, blockCount: 1 }))
                      }
                      className={`cursor-pointer rounded-xl py-1.5 text-[11px] font-bold transition ${
                        activeSlide.blockCount === 1
                          ? 'bg-[#1E8E96] text-[#F7FAFF] shadow-sm'
                          : inactiveBtnCls
                      }`}
                    >
                      1 блок
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateInner((prev) => ({ ...prev, blockCount: 2 }))
                      }
                      className={`cursor-pointer rounded-xl py-1.5 text-[11px] font-bold transition ${
                        activeSlide.blockCount === 2
                          ? 'bg-[#F5B012] text-[#03122E] shadow-sm'
                          : inactiveBtnCls
                      }`}
                    >
                      2 блоки
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateInner((prev) => ({ ...prev, blockCount: 3 }))
                      }
                      className={`cursor-pointer rounded-xl py-1.5 text-[11px] font-bold transition ${
                        activeSlide.blockCount === 3
                          ? 'bg-[#ED6B40] text-[#F7FAFF] shadow-sm'
                          : inactiveBtnCls
                      }`}
                    >
                      3 блоки
                    </button>
                  </div>
                )}
              </div>

              {/* Colored Inner Slides — Enabled for Explainer & Freestyle */}
              {innerAllowsColoredBg && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className={`flex items-center gap-1.5 text-xs font-bold ${primaryText}`}>
                      <Palette className="h-3.5 w-3.5 text-[#99338A]" />
                      Кольоровий слайд
                    </span>
                    {activeSlide.bgColor && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateInner((prev) => ({ ...prev, bgColor: null }))
                        }
                        className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[10px] font-bold transition hover:bg-[#0075B2] hover:text-[#F7FAFF] ${neutralActionCls}`}
                      >
                        Світлий (#F2F5FF)
                      </button>
                    )}
                  </div>
                  <ShadeColorPicker
                    label={
                      activeSlide.bgColor
                        ? 'Фон цього слайду'
                        : 'Фон (стандарт #F2F5FF)'
                    }
                    shade={activeSlide.bgShade ?? 'dark'}
                    selectedHex={activeSlide.bgColor || COLORS.lightBg}
                    families={FACULTY_COLOR_FAMILIES}
                    uiTheme={uiTheme}
                    includeBaseSwatches
                    onChangeShade={(shade, nextHex) =>
                      onUpdateInner((prev) => ({
                        ...prev,
                        bgShade: shade,
                        bgColor: nextHex,
                      }))
                    }
                    onSelectHex={(hex) =>
                      onUpdateInner((prev) => ({
                        ...prev,
                        bgColor: hex.toUpperCase() === COLORS.lightBg ? null : hex,
                      }))
                    }
                  />
                </div>
              )}

              {/* Custom Heading Color with Brandbook Warning */}
              <div className={`space-y-2.5 rounded-2xl p-3.5 ${cardBg}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs font-bold ${primaryText}`}>
                    Колір заголовків
                  </span>
                  {activeSlide.customAccentColor ? (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateInner((prev) => ({ ...prev, customAccentColor: null }))
                      }
                      className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[10px] font-bold transition hover:bg-[#1E8E96] hover:text-[#F7FAFF] ${neutralActionCls}`}
                    >
                      Авто (за рубрикою)
                    </button>
                  ) : (
                    <span className={`text-[10px] font-semibold ${secondaryText}`}>
                      Авто (за рубрикою)
                    </span>
                  )}
                </div>

                {/* Brandbook Warning Banner */}
                <div
                  className={`flex items-start gap-2 rounded-xl px-2.5 py-2 text-[11px] leading-snug ${
                    activeSlide.customAccentColor
                      ? isLight
                        ? 'bg-[#FAF0D9] font-semibold text-[#8D0517]'
                        : 'bg-[#F5B012]/20 font-semibold text-[#FAF0D9]'
                      : isLight
                      ? 'bg-[#FAF0D9] text-[#6C4A05]'
                      : 'bg-[#F5B012]/12 text-[#FAF0D9]'
                  }`}
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F5B012]" />
                  <span>
                    {activeSlide.customAccentColor
                      ? 'Увага: колір заголовків змінено вручну! За брендбуком він має відповідати кольору рубрики.'
                      : 'За брендбуком заголовки мають відповідати кольору рубрики — змінюйте лише за потреби.'}
                  </span>
                </div>

                {/* Shade toggle + circular swatches */}
                <div className={`grid grid-cols-3 gap-1 rounded-xl p-1 ${innerPillBg}`}>
                  {(
                    [
                      { id: 'light', label: 'Світлий', activeCls: 'bg-[#1E8E96] text-[#F7FAFF]' },
                      { id: 'base', label: 'Основний', activeCls: 'bg-[#0D52BF] text-[#F7FAFF]' },
                      { id: 'dark', label: 'Темний', activeCls: 'bg-[#4D2178] text-[#F7FAFF]' },
                    ] as const
                  ).map((sh) => {
                    const active = (activeSlide.accentShade ?? 'base') === sh.id;
                    return (
                      <button
                        key={sh.id}
                        type="button"
                        onClick={() => {
                          const fam =
                            findFamilyByHex(
                              activeSlide.customAccentColor || theme.innerAccentColor
                            ) ?? FACULTY_COLOR_FAMILIES[0];
                          onUpdateInner((prev) => ({
                            ...prev,
                            accentShade: sh.id,
                            customAccentColor: getFacultyShadeHex(fam, sh.id),
                          }));
                        }}
                        className={`rounded-lg py-1 text-[10px] font-bold transition ${
                          active
                            ? `${sh.activeCls} shadow-sm`
                            : isLight
                            ? 'text-[#062159]/75 hover:text-[#03122E]'
                            : 'text-[#DEE8FF]/70 hover:text-[#F7FAFF]'
                        }`}
                      >
                        {sh.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    { hex: '#F7FAFF', label: 'Білий КС' },
                    { hex: '#03122E', label: 'Темно-синій КС' },
                    ...FACULTY_COLOR_FAMILIES.map((f) => ({
                      hex: getFacultyShadeHex(f, activeSlide.accentShade ?? 'base'),
                      label: f.short,
                    })),
                  ].map((item) => {
                    const isSel =
                      (activeSlide.customAccentColor || '').toLowerCase() ===
                      item.hex.toLowerCase();
                    return (
                      <button
                        key={`${item.label}-${item.hex}`}
                        type="button"
                        title={`${item.label} (${item.hex})`}
                        aria-label={`Колір заголовків: ${item.label}`}
                        onClick={() =>
                          onUpdateInner((prev) => ({
                            ...prev,
                            customAccentColor: item.hex,
                          }))
                        }
                        className={`h-6 w-6 rounded-full shadow-sm transition ${
                          isSel
                            ? 'scale-115 ring-2 ring-[#F5B012] ring-offset-1'
                            : 'opacity-85 hover:scale-110 hover:opacity-100'
                        }`}
                        style={{
                          backgroundColor: item.hex,
                          boxShadow: isLight
                            ? 'inset 0 0 0 1px rgba(6,33,89,0.18)'
                            : undefined,
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Inner Slide Multi-Photo Controls (with per-photo cutout outline toggle!) */}
              {renderPhotoControls(
                innerAllowsColoredBg && activeSlide.bgColor
                  ? !isLightHex(activeSlide.bgColor) || theme.photoHasCutout
                  : theme.photoHasCutout,
                true
              )}

              {/* Inner Slide Accent-Font Symbols (Reggae One) */}
              {renderStickerControls()}

              {/* Bottom Pagination */}
              <div className={`space-y-2 rounded-2xl p-3.5 ${cardBg}`}>
                <label className={`block text-xs font-bold ${primaryText}`}>
                  Індикатор унизу слайду
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateInner((prev) => ({ ...prev, pagination: 'number' }))
                    }
                    className={`rounded-xl py-2 text-[11px] font-bold transition ${
                      activeSlide.pagination === 'number'
                        ? 'bg-[#0D52BF] text-[#F7FAFF] shadow-sm'
                        : inactiveBtnCls
                    }`}
                  >
                    • {project.activeSlideIndex} •
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateInner((prev) => ({ ...prev, pagination: 'down-arrow' }))
                    }
                    className={`rounded-xl py-2 text-[11px] font-bold transition ${
                      activeSlide.pagination === 'down-arrow'
                        ? 'bg-[#006E30] text-[#F7FAFF] shadow-sm'
                        : inactiveBtnCls
                    }`}
                  >
                    ↓ Фінал
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateInner((prev) => ({ ...prev, pagination: 'none' }))
                    }
                    className={`rounded-xl py-2 text-[11px] font-bold transition ${
                      activeSlide.pagination === 'none'
                        ? 'bg-[#4D2178] text-[#F7FAFF] shadow-sm'
                        : inactiveBtnCls
                    }`}
                  >
                    Без
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 3. SLIDE NAVIGATION */}
        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h2 className={sectionTitleCls}>
              3. Слайди поста ({project.slides.length})
            </h2>
            <button
              type="button"
              onClick={onAddSlide}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition hover:bg-[#006E30] hover:text-[#F7FAFF] hover:shadow-sm ${footerBtnCls}`}
            >
              <Plus className="h-3.5 w-3.5" />
              Додати
            </button>
          </div>

          <div className="space-y-1.5">
            {project.slides.map((s, idx) => {
              const isCurrent = idx === project.activeSlideIndex;
              const titlePreview =
                s.type === 'cover'
                  ? s.headline.replace(/\n/g, ' ').trim() || 'Обкладинка'
                  : s.layout === 'list'
                  ? s.listTitle.trim() || 'Список'
                  : s.blocks[0]?.heading.trim() || 'Блоки';

              return (
                <div
                  key={s.id}
                  onClick={() => onSelectSlide(idx)}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-2xl px-3 py-2.5 transition ${
                    isCurrent
                      ? isTrian
                        ? 'bg-[#0A3532] text-[#EFFDFB] ring-1 ring-[#8DE97B]/45 shadow-md'
                        : 'bg-[#062159] text-[#F7FAFF] shadow-md'
                      : isLight
                      ? 'bg-[#FFFFFF] text-[#03122E] shadow-sm hover:bg-[#EAF0FF]'
                      : isTrian
                      ? 'bg-[#15635D] text-[#EFFDFB] shadow-sm hover:bg-[#1B7871]'
                      : 'bg-[#071A40] text-[#DEE8FF] hover:bg-[#0D2863]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                        isCurrent
                          ? isTrian
                            ? 'bg-[#8DE97B] text-[#0A3532]'
                            : 'bg-[#F5B012] text-[#03122E]'
                          : isLight
                          ? 'bg-[#EAF0FF] text-[#062159]'
                          : isTrian
                          ? 'bg-[#0A3532] text-[#AEE3DD]'
                          : 'bg-[#03122E] text-[#DEE8FF]/80'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold">{titlePreview}</div>
                      <div className="text-[10px] opacity-70">
                        {s.type === 'cover'
                          ? 'Обкладинка'
                          : s.layout === 'list'
                          ? 'Макет: Список'
                          : s.blockCount === 1
                          ? 'Макет: 1 блок'
                          : `Макет: ${s.blockCount} блоки`}
                      </div>
                    </div>
                  </div>

                  {idx > 0 && (
                    <div
                      className="flex shrink-0 items-center gap-0.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={idx === 1}
                        onClick={() => onMoveSlide(idx, -1)}
                        title="Вгору"
                        aria-label="Перемістити слайд вгору"
                        className="rounded-full p-1 opacity-70 transition hover:bg-white/15 hover:opacity-100 disabled:opacity-25"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === project.slides.length - 1}
                        onClick={() => onMoveSlide(idx, 1)}
                        title="Вниз"
                        aria-label="Перемістити слайд вниз"
                        className="rounded-full p-1 opacity-70 transition hover:bg-white/15 hover:opacity-100 disabled:opacity-25"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateSlide(idx)}
                        title="Дублювати слайд"
                        aria-label="Дублювати слайд"
                        className="rounded-full p-1 opacity-70 transition hover:bg-white/15 hover:opacity-100"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSlide(idx)}
                        title="Видалити слайд"
                        aria-label="Видалити слайд"
                        className="rounded-full p-1 text-[#ED6B40] opacity-85 transition hover:bg-[#8D0517] hover:text-[#F7FAFF]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Sticky Export & Reset Footer — Calm Neutral by Default, Faculty Accents on Hover */}
      <div
        className={`space-y-2 ${isCompact ? 'p-3' : 'p-4'} ${
          isLight
            ? 'bg-[#FFFFFF] shadow-[0_-4px_18px_rgba(6,33,89,0.06)]'
            : isTrian
            ? 'bg-[#0A3532] shadow-[0_-6px_20px_rgba(5,32,29,0.35)]'
            : 'bg-[#03122E] shadow-[0_-6px_20px_rgba(0,0,0,0.35)]'
        }`}
      >
        <button
          type="button"
          disabled={!!exportingState}
          onClick={onExportPost}
          className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-extrabold transition hover:bg-[#F5B012] hover:text-[#03122E] hover:shadow-md disabled:opacity-60 ${footerBtnCls}`}
        >
          {exportingState?.type === 'post' ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Формування поста ({exportingState.progress || '...'})
            </>
          ) : (
            <>
              <Package className="h-4 w-4 shrink-0" />
              <span className="truncate">
                {isCompact ? 'Завантажити пост' : 'Завантажити пост (PNG + SVG для Figma)'}
              </span>
            </>
          )}
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!!exportingState}
            onClick={onExportPng}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition hover:bg-[#0075B2] hover:text-[#F7FAFF] hover:shadow-sm disabled:opacity-60 ${footerBtnCls}`}
          >
            {exportingState?.type === 'png' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            Слайд (PNG)
          </button>
          <button
            type="button"
            disabled={!!exportingState}
            onClick={onExportSvg}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition hover:bg-[#99338A] hover:text-[#F7FAFF] hover:shadow-sm disabled:opacity-60 ${footerBtnCls}`}
          >
            {exportingState?.type === 'svg' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileCode2 className="h-3.5 w-3.5" />
            )}
            Слайд (SVG)
          </button>
        </div>

        {/* Shareable Design Export & Import (.ksdesign / .json / .zip) */}
        <input
          ref={importInputRef}
          type="file"
          accept=".ksdesign,.json,.zip,application/json,application/zip"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onImportDesign(file);
            }
            e.target.value = '';
          }}
        />
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onExportDesign}
            title="Зберегти редагований файл проєкту (.ksdesign), щоб передати колезі"
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] font-bold transition hover:bg-[#1E8E96] hover:text-[#F7FAFF] hover:shadow-sm ${footerBtnCls}`}
          >
            <FolderDown className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {isCompact ? 'Експорт файлу' : 'Зберегти проєкт'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            title="Відкрити чужий готовий дизайн (.ksdesign, .json або експортований .zip поста) для редагування"
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] font-bold transition hover:bg-[#006E30] hover:text-[#F7FAFF] hover:shadow-sm ${footerBtnCls}`}
          >
            <FolderUp className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {isCompact ? 'Імпорт файлу' : 'Імпорт дизайну'}
            </span>
          </button>
        </div>

        {importNotice && (
          <div
            className={`rounded-xl px-3 py-2 text-[11px] font-bold leading-snug ${
              importNotice.type === 'success'
                ? 'bg-[#006E30] text-[#F7FAFF]'
                : 'bg-[#8D0517] text-[#F7FAFF]'
            }`}
          >
            {importNotice.message}
          </div>
        )}

        {!confirmClear ? (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl py-1.5 text-[11px] font-bold transition hover:bg-[#8D0517] hover:text-[#F7FAFF] hover:shadow-sm ${footerBtnCls}`}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Очистити все
          </button>
        ) : (
          <div className="flex items-center gap-2 rounded-xl bg-[#8D0517]/15 p-1.5">
            <span className={`flex-1 pl-1.5 text-[11px] font-bold ${primaryText}`}>
              Скинути чернетку?
            </span>
            <button
              type="button"
              onClick={() => {
                onClearAll();
                setConfirmClear(false);
              }}
              className="rounded-lg bg-[#8D0517] px-2.5 py-1 text-[11px] font-bold text-[#F7FAFF] hover:bg-[#AD091F]"
            >
              Так
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="rounded-lg bg-[#062159] px-2.5 py-1 text-[11px] font-bold text-[#F7FAFF] hover:bg-[#0D52BF]"
            >
              Ні
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
