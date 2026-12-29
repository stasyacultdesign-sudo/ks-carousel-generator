import JSZip from 'jszip';
import { getFormatSpec, resolveTheme } from '../constants/brandbook';
import type { CarouselProject, Slide } from '../types';
import { renderSlideToCanvas } from './canvasRenderer';
import { renderSlideToEditableSvg } from './svgExporter';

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

function slugifyTitle(cover: Slide): string {
  const raw = cover.type === 'cover' ? cover.headline : 'ks-carousel';
  const cleaned = raw
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-zа-яіїєґ0-9-]/gi, '')
    .slice(0, 36);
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

  zip.file(
    'README.txt',
    `Конгрегація Студентів НаУКМА — Пакет поста (${spec.width}x${spec.height}, ${spec.subtitle})\n\n` +
      `Папки всередині архіву:\n` +
      `- png/        — готові растрові слайди для публікації в Instagram.\n` +
      `- svg-figma/  — пошарові векторні SVG-файли з редагованими текстами, стікерами та висічкою.\n` +
      `                Просто перетягніть .svg файли у Figma, щоб за потреби докрутити макет.\n`
  );

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(zipBlob, `KS_NaUKMA_${prefix}_${spec.width}x${spec.height}.zip`);
}
