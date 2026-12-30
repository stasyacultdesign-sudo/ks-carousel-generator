/// <reference types="vite/client" />

/**
 * Resolve public static asset URLs cleanly in both Vite dev (`base: '/'`)
 * and GitHub Pages production builds (`base: './'`).
 * Preserves data:, blob:, and http(s): URLs untouched.
 */
export function resolvePublicUrl(path: string): string {
  if (!path || /^(?:data:|blob:|https?:\/\/)/i.test(path)) return path;
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const clean = path.replace(/^\.?\//, '');
  return `${normalizedBase}${clean}`;
}

/** Proper Ukrainian pluralization for slide counts (1 слайд, 2–4 слайди, 5+ слайдів) */
export function formatSlidesCount(count: number): string {
  const abs = Math.abs(count);
  const mod100 = abs % 100;
  const mod10 = abs % 10;
  if (mod100 >= 11 && mod100 <= 14) return `${count} слайдів`;
  if (mod10 === 1) return `${count} слайд`;
  if (mod10 >= 2 && mod10 <= 4) return `${count} слайди`;
  return `${count} слайдів`;
}
