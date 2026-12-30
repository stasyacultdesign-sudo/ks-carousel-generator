import JSZip from 'jszip';
import { getFormatSpec, resolveTheme } from '../constants/brandbook';
import type { CarouselProject, Slide } from '../types';
import { normalizeProject } from '../utils/storage';
import { renderSlideToCanvas } from './canvasRenderer';
import { renderSlideToEditableSvg } from './svgExporter';

export const PROJECT_DESIGN_FORMAT = 'ks-naukma-carousel-project';
export const PROJECT_ZIP_ENTRY_NAME = 'project.ksdesign.json';

interface ProjectDesignEnvelope {
  format: typeof PROJECT_DESIGN_FORMAT;
  version: number;
  exportedAt: string;
  project: CarouselProject;
}

export function serializeProjectEnvelope(project: CarouselProject): string {
  const envelope: ProjectDesignEnvelope = {
    format: PROJECT_DESIGN_FORMAT,
    version: 1,
    exportedAt: new Date().toISOString(),
    project,
  };
  return JSON.stringify(envelope, null, 2);
}

/** Export the complete editable project as a shareable .ksdesign file */
export function exportProjectDesignFile(project: CarouselProject): void {
  const json = serializeProjectEnvelope(project);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const prefix = slugifyTitle(project.slides[0]);
  triggerDownload(blob, `KS_NaUKMA_${prefix}.ksdesign`);
}

/**
 * Import a shared editable design from either:
 * - a standalone `.ksdesign` / `.json` project file, OR
 * - an exported post `.zip` archive (auto-reads `project.ksdesign.json` inside it!)
 */
export async function importProjectDesignFile(
  file: File
): Promise<CarouselProject> {
  let rawJsonText = '';
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.zip')) {
    const zip = await JSZip.loadAsync(file);
    const entry =
      zip.file(PROJECT_ZIP_ENTRY_NAME) ??
      zip.file(/\.ksdesign(?:\.json)?$/i)[0] ??
      null;
    if (!entry) {
      throw new Error(
        'У цьому ZIP-архіві немає файлу проєкту (project.ksdesign.json). Збережіть пост або проєкт через нову версію генератора.'
      );
    }
    rawJsonText = await entry.async('string');
  } else {
    rawJsonText = await file.text();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJsonText);
  } catch {
    throw new Error(
      'Не вдалося прочитати файл проєкту. Оберіть файл .ksdesign, .json або .zip, збережений із цього генератора.'
    );
  }

  const candidate: Partial<CarouselProject> | undefined =
    parsed &&
    typeof parsed === 'object' &&
    'project' in parsed &&
    (parsed as { project?: unknown }).project &&
    typeof (parsed as { project?: unknown }).project === 'object'
      ? ((parsed as ProjectDesignEnvelope).project as Partial<CarouselProject>)
      : (parsed as Partial<CarouselProject>);

  const normalized = normalizeProject(candidate);
  if (!normalized) {
    throw new Error(
      'Файл не містить коректної структури каруселі КС НаУКМА.'
    );
  }

  // Mark all imported slides as edited so switching rubrics won't overwrite the author's texts
  const innerEdited: Record<string, boolean> = { ...normalized.edited.innerSlides };
  for (const s of normalized.slides) {
    if (s.type === 'inner') innerEdited[s.id] = true;
  }

  return {
    ...normalized,
    activeSlideIndex: 0,
    edited: {
      coverHeadline: true,
      coverNumber: true,
      coverMetadata: true,
      innerSlides: innerEdited,
    },
  };
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Не вдалося сформувати PNG-файл'));
      },
      'image/png',
      1.0
    );
  });
}

async function ensureFontsReady(): Promise<void> {
  if ('fonts' in document) {
    await document.fonts.ready;
  }
}

const UK_TRANSLIT_MAP: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ye', ж: 'zh',
  з: 'z', и: 'y', і: 'i', ї: 'yi', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n',
  о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts',
  ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'yu', я: 'ya', ё: 'yo', ы: 'y',
  э: 'e', ъ: '',
};

function slugifyTitle(cover: Slide): string {
  const raw = cover.type === 'cover' ? cover.headline : 'ks-carousel';
  const transliterated = Array.from(raw.toLowerCase())
    .map((ch) => (ch in UK_TRANSLIT_MAP ? UK_TRANSLIT_MAP[ch] : ch))
    .join('');
  const cleaned = transliterated
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36)
    .replace(/-+$/g, '');
  return cleaned || 'ks-carousel';
}

/** Export a single slide as crisp PNG at the selected format resolution */
export async function exportCurrentSlidePng(
  project: CarouselProject,
  slideIndex: number
): Promise<void> {
  await ensureFontsReady();
  const theme = resolveTheme(project.config);
  const spec = getFormatSpec(project.config.format);
  const slide = project.slides[slideIndex];
  if (!slide) return;

  const canvas = document.createElement('canvas');
  canvas.width = spec.width;
  canvas.height = spec.height;

  await renderSlideToCanvas(canvas, slide, slideIndex, theme, project.config.format, {
    includeText: true,
  });
  const blob = await canvasToPngBlob(canvas);

  const prefix = slugifyTitle(project.slides[0]);
  const num = String(slideIndex + 1).padStart(2, '0');
  triggerDownload(blob, `${prefix}_slide-${num}_${spec.width}x${spec.height}.png`);
}

/** Export a single slide as an editable layered SVG (opens cleanly in Figma!) */
export async function exportCurrentSlideSvg(
  project: CarouselProject,
  slideIndex: number
): Promise<void> {
  await ensureFontsReady();
  const theme = resolveTheme(project.config);
  const spec = getFormatSpec(project.config.format);
  const slide = project.slides[slideIndex];
  if (!slide) return;

  const svgText = await renderSlideToEditableSvg(
    slide,
    slideIndex,
    theme,
    project.config.format
  );
  const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
  const prefix = slugifyTitle(project.slides[0]);
  const num = String(slideIndex + 1).padStart(2, '0');
  triggerDownload(blob, `${prefix}_slide-${num}_${spec.width}x${spec.height}.svg`);
}

/**
 * "Завантажити пост" — exports BOTH ready-to-publish PNGs AND Figma-editable layered SVGs
 * inside a structured archive (png/ + svg-figma/ + README.txt).
 */
export async function exportPostBundle(
  project: CarouselProject,
  onProgress?: (current: number, total: number) => void
): Promise<void> {
  await ensureFontsReady();
  const theme = resolveTheme(project.config);
  const spec = getFormatSpec(project.config.format);
  const zip = new JSZip();

  const pngFolder = zip.folder('png')!;
  const svgFolder = zip.folder('svg-figma')!;

  const canvas = document.createElement('canvas');
  canvas.width = spec.width;
  canvas.height = spec.height;

  const prefix = slugifyTitle(project.slides[0]);
  const total = project.slides.length;

  for (let i = 0; i < total; i++) {
    onProgress?.(i + 1, total);
    const slide = project.slides[i];
    const num = String(i + 1).padStart(2, '0');
    const role = i === 0 ? 'cover' : `slide-${num}`;

    // 1. Crisp PNG
    await renderSlideToCanvas(canvas, slide, i, theme, project.config.format, {
      includeText: true,
    });
    const pngBlob = await canvasToPngBlob(canvas);
    pngFolder.file(`${num}_${role}.png`, pngBlob);

    // 2. Editable layered SVG for Figma / Illustrator
    const svgText = await renderSlideToEditableSvg(
      slide,
      i,
      theme,
      project.config.format
    );
    svgFolder.file(`${num}_${role}.svg`, svgText);
  }

  // 3. Embed editable KS Generator project file so teammates can re-import the ZIP directly!
  zip.file(PROJECT_ZIP_ENTRY_NAME, serializeProjectEnvelope(project));

  zip.file(
    'README.txt',
    `Конгрегація Студентів НаУКМА — Пакет поста (${spec.width}x${spec.height}, ${spec.subtitle})\n\n` +
      `Файли всередині архіву:\n` +
      `- png/                  — готові растрові слайди для публікації в Instagram.\n` +
      `- svg-figma/            — пошарові векторні SVG-файли з редагованими текстами, стікерами та висічкою.\n` +
      `                          Просто перетягніть .svg файли у Figma, щоб за потреби докрутити макет.\n` +
      `- project.ksdesign.json — файл проєкту для генератора КС НаУКМА.\n` +
      `                          Інша людина може натиснути «Імпорт дизайну» і завантажити цей .zip або .ksdesign файл, щоб відредагувати макет.\n`
  );

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(zipBlob, `KS_NaUKMA_${prefix}_${spec.width}x${spec.height}.zip`);
}
