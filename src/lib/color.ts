import { CATEGORY_IDS } from './categories';
import type { CategoryId } from '../types';

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

const cache = new Map<string, Rgb>();

function clamp01(n: number) {
  return Math.min(1, Math.max(0, n));
}

function linearToSrgb(c: number) {
  return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

/** Convert an oklch() CSS colour string to sRGB channels (0-255). */
export function oklchToRgb(value: string): Rgb {
  const cached = cache.get(value);
  if (cached) return cached;

  let rgb: Rgb = { r: 128, g: 128, b: 128 };
  const match = value.match(/oklch\(\s*([\d.]+)%\s+([\d.]+)\s+([\d.]+)/i);
  if (match) {
    const L = Number(match[1]) / 100;
    const C = Number(match[2]);
    const h = (Number(match[3]) * Math.PI) / 180;
    const a = C * Math.cos(h);
    const b = C * Math.sin(h);
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.291485548 * b;
    const l = l_ * l_ * l_;
    const m = m_ * m_ * m_;
    const s = s_ * s_ * s_;
    const r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
    const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
    const bl = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
    rgb = {
      r: Math.round(clamp01(linearToSrgb(r)) * 255),
      g: Math.round(clamp01(linearToSrgb(g)) * 255),
      b: Math.round(clamp01(linearToSrgb(bl)) * 255),
    };
  }
  cache.set(value, rgb);
  return rgb;
}

export function rgbString(rgb: Rgb, alpha = 1): string {
  return alpha >= 1
    ? `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`
    : `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

function readToken(token: string): string {
  if (typeof window === 'undefined') return 'oklch(75% 0.1 250)';
  return getComputedStyle(document.documentElement).getPropertyValue(token).trim();
}

const tokenCache = new Map<string, Rgb>();

/** Resolve a design token (for example --cat-war) to sRGB for WebGL. */
export function tokenRgb(token: string): Rgb {
  const cached = tokenCache.get(token);
  if (cached) return cached;
  const rgb = oklchToRgb(readToken(token));
  tokenCache.set(token, rgb);
  return rgb;
}

export function tokenRgba(token: string, alpha = 1): string {
  return rgbString(tokenRgb(token), alpha);
}

const categoryRgb = new Map<CategoryId, Rgb>();

export function categoryRgbValue(category: CategoryId): Rgb {
  let rgb = categoryRgb.get(category);
  if (!rgb) {
    rgb = tokenRgb(`--cat-${category}`);
    categoryRgb.set(category, rgb);
  }
  return rgb;
}

export function categoryColor(category: CategoryId, alpha = 1): string {
  return rgbString(categoryRgbValue(category), alpha);
}

export function clearColorCache() {
  tokenCache.clear();
  categoryRgb.clear();
}

export function allCategoryTokens(): string[] {
  return CATEGORY_IDS.map((id) => `--cat-${id}`);
}
