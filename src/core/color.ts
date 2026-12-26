export interface RGBA {
  r: number; // 0..255
  g: number; // 0..255
  b: number; // 0..255
  a: number; // 0..1
}

export interface OKLCH {
  l: number; // 0..1
  c: number; // 0..~0.4
  h: number; // 0..360
  a: number; // 0..1
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function byteToHex(v: number): string {
  return clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
}

export function parseHex(input: string): RGBA | null {
  const trimmed = input.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]+$/.test(trimmed)) return null;

  if (trimmed.length === 3) {
    const r = parseInt(trimmed[0] + trimmed[0], 16);
    const g = parseInt(trimmed[1] + trimmed[1], 16);
    const b = parseInt(trimmed[2] + trimmed[2], 16);
    return { r, g, b, a: 1 };
  }
  if (trimmed.length === 4) {
    const r = parseInt(trimmed[0] + trimmed[0], 16);
    const g = parseInt(trimmed[1] + trimmed[1], 16);
    const b = parseInt(trimmed[2] + trimmed[2], 16);
    const a = parseInt(trimmed[3] + trimmed[3], 16) / 255;
    return { r, g, b, a };
  }
  if (trimmed.length === 6) {
    const r = parseInt(trimmed.slice(0, 2), 16);
    const g = parseInt(trimmed.slice(2, 4), 16);
    const b = parseInt(trimmed.slice(4, 6), 16);
    return { r, g, b, a: 1 };
  }
  if (trimmed.length === 8) {
    const r = parseInt(trimmed.slice(0, 2), 16);
    const g = parseInt(trimmed.slice(2, 4), 16);
    const b = parseInt(trimmed.slice(4, 6), 16);
    const a = parseInt(trimmed.slice(6, 8), 16) / 255;
    return { r, g, b, a };
  }
  return null;
}

export function rgbaToHex(rgba: RGBA, includeAlpha = false): string {
  const base = `#${byteToHex(rgba.r)}${byteToHex(rgba.g)}${byteToHex(rgba.b)}`;
  if (!includeAlpha && rgba.a >= 0.998) return base;
  return `${base}${byteToHex(rgba.a * 255)}`;
}

export function normalizeHex(input: string): string | null {
  const parsed = parseHex(input);
  if (!parsed) return null;
  return rgbaToHex(parsed, false);
}

/** Always returns #rrggbb (composited if translucent against fallbackBg). */
export function toHex6(color: string, fallbackBg = '#18181b'): string {
  const parsed = parseHex(color);
  if (!parsed) return '#ff00ff';
  if (parsed.a >= 0.998) return rgbaToHex({ ...parsed, a: 1 }, false);
  return compositeOver(color, fallbackBg);
}

/** Always returns #rrggbbaa for Zed v0.2.0.json consistency. */
export function toHex8(color: string): string {
  const parsed = parseHex(color);
  if (!parsed) return '#ff00ffff';
  return rgbaToHex(parsed, true);
}

export function withAlpha(color: string, alpha: number): string {
  const parsed = parseHex(color);
  if (!parsed) return color;
  return rgbaToHex({ ...parsed, a: clamp(alpha, 0, 1) }, alpha < 0.998);
}

export function getAlpha(color: string): number {
  const parsed = parseHex(color);
  return parsed ? parsed.a : 1;
}

/** Alpha-composite translucent fg over opaque bg, returning #rrggbb. */
export function compositeOver(fgColor: string, bgColor: string): string {
  const fg = parseHex(fgColor);
  const bg = parseHex(bgColor);
  if (!fg) return bgColor;
  if (!bg) return rgbaToHex({ ...fg, a: 1 }, false);
  const a = clamp(fg.a, 0, 1);
  return rgbaToHex(
    {
      r: fg.r * a + bg.r * (1 - a),
      g: fg.g * a + bg.g * (1 - a),
      b: fg.b * a + bg.b * (1 - a),
      a: 1,
    },
    false,
  );
}

export function mixColors(aColor: string, bColor: string, t: number): string {
  const a = parseHex(aColor);
  const b = parseHex(bColor);
  if (!a || !b) return aColor;
  const k = clamp(t, 0, 1);
  return rgbaToHex(
    {
      r: a.r + (b.r - a.r) * k,
      g: a.g + (b.g - a.g) * k,
      b: a.b + (b.b - a.b) * k,
      a: a.a + (b.a - a.a) * k,
    },
    false,
  );
}

// sRGB <-> linear
function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function linearToSrgb(v: number): number {
  const c = clamp(v, 0, 1);
  const s = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return clamp(s * 255, 0, 255);
}

export function relativeLuminance(color: string, bgContext = '#18181b'): number {
  const opaque = toHex6(color, bgContext);
  const rgb = parseHex(opaque);
  if (!rgb) return 0;
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(fg: string, bg: string): number {
  const bgOpaque = toHex6(bg, '#000000');
  const fgOpaque = toHex6(fg, bgOpaque);
  const l1 = relativeLuminance(fgOpaque);
  const l2 = relativeLuminance(bgOpaque);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export type WcagGrade = 'AAA' | 'AA' | 'AA Large' | 'Fail';

export function wcagGrade(ratio: number): WcagGrade {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA Large';
  return 'Fail';
}

// OKLab conversions (Björn Ottosson)
interface OKLab {
  L: number;
  a: number;
  b: number;
}

function rgbToOklab(rgba: RGBA): OKLab {
  const r = srgbToLinear(rgba.r);
  const g = srgbToLinear(rgba.g);
  const b = srgbToLinear(rgba.b);

  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  return {
    L: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  };
}

function oklabToRgb(lab: OKLab, alpha = 1): RGBA {
  const l_ = lab.L + 0.3963377774 * lab.a + 0.2158037573 * lab.b;
  const m_ = lab.L - 0.1055613458 * lab.a - 0.0638541728 * lab.b;
  const s_ = lab.L - 0.0894841775 * lab.a - 1.291485548 * lab.b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const b = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

  return {
    r: linearToSrgb(r),
    g: linearToSrgb(g),
    b: linearToSrgb(b),
    a: clamp(alpha, 0, 1),
  };
}

export function hexToOklch(color: string): OKLCH {
  const rgba = parseHex(color) ?? { r: 128, g: 128, b: 128, a: 1 };
  const lab = rgbToOklab(rgba);
  const c = Math.sqrt(lab.a * lab.a + lab.b * lab.b);
  let h = (Math.atan2(lab.b, lab.a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return {
    l: clamp(lab.L, 0, 1),
    c: clamp(c, 0, 0.4),
    h: c < 0.0005 ? 0 : h,
    a: rgba.a,
  };
}

export function oklchToHex(oklch: OKLCH): string {
  const rad = (oklch.h * Math.PI) / 180;
  const lab: OKLab = {
    L: clamp(oklch.l, 0, 1),
    a: Math.cos(rad) * clamp(oklch.c, 0, 0.4),
    b: Math.sin(rad) * clamp(oklch.c, 0, 0.4),
  };
  const rgba = oklabToRgb(lab, oklch.a);
  return rgbaToHex(rgba, oklch.a < 0.998);
}

/** Generate a dimmed version of a terminal ANSI color for Zed terminal.ansi.dim_*. */
export function deriveDimAnsi(color: string, appearance: 'dark' | 'light'): string {
  const lch = hexToOklch(color);
  const nextL =
    appearance === 'dark'
      ? Math.max(0.18, lch.l * 0.78)
      : Math.min(0.88, lch.l + (1 - lch.l) * 0.25);
  return oklchToHex({ ...lch, l: nextL, c: lch.c * 0.88, a: 1 });
}

// Standard xterm-256 palette indices 16..255 (excludes 0..15 so user terminal colors can't distort Vim UI)
interface XtermEntry {
  index: number;
  lab: OKLab;
}

const CUBE_LEVELS = [0, 95, 135, 175, 215, 255];

const XTERM_256: XtermEntry[] = (() => {
  const entries: XtermEntry[] = [];
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 6; g++) {
      for (let b = 0; b < 6; b++) {
        const index = 16 + 36 * r + 6 * g + b;
        entries.push({
          index,
          lab: rgbToOklab({
            r: CUBE_LEVELS[r],
            g: CUBE_LEVELS[g],
            b: CUBE_LEVELS[b],
            a: 1,
          }),
        });
      }
    }
  }
  for (let i = 0; i < 24; i++) {
    const v = 8 + i * 10;
    entries.push({
      index: 232 + i,
      lab: rgbToOklab({ r: v, g: v, b: v, a: 1 }),
    });
  }
  return entries;
})();

/** Map any hex color to the perceptually nearest xterm-256 index in [16..255]. */
export function nearestXterm256(color: string, fallbackBg = '#18181b'): number {
  const opaque = toHex6(color, fallbackBg);
  const rgba = parseHex(opaque);
  if (!rgba) return 244;
  const target = rgbToOklab(rgba);
  let bestIndex = 16;
  let bestDist = Infinity;
  for (const entry of XTERM_256) {
    const dL = target.L - entry.lab.L;
    const da = target.a - entry.lab.a;
    const db = target.b - entry.lab.b;
    const dist = dL * dL + da * da + db * db;
    if (dist < bestDist) {
      bestDist = dist;
      bestIndex = entry.index;
    }
  }
  return bestIndex;
}

export interface HSV {
  h: number; // 0..360
  s: number; // 0..1
  v: number; // 0..1
  a: number; // 0..1
}

export interface HSL {
  h: number; // 0..360
  s: number; // 0..1
  l: number; // 0..1
  a: number; // 0..1
}

export function rgbaToHsv(rgba: RGBA): HSV {
  const r = clamp(rgba.r, 0, 255) / 255;
  const g = clamp(rgba.g, 0, 255) / 255;
  const b = clamp(rgba.b, 0, 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d > 0.00001) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  if (h < 0) h += 360;
  return { h, s: max <= 0 ? 0 : d / max, v: max, a: clamp(rgba.a, 0, 1) };
}

export function hsvToRgba(hsv: HSV): RGBA {
  const h = ((hsv.h % 360) + 360) % 360;
  const s = clamp(hsv.s, 0, 1);
  const v = clamp(hsv.v, 0, 1);
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (h < 60) [rp, gp, bp] = [c, x, 0];
  else if (h < 120) [rp, gp, bp] = [x, c, 0];
  else if (h < 180) [rp, gp, bp] = [0, c, x];
  else if (h < 240) [rp, gp, bp] = [0, x, c];
  else if (h < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];
  return {
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255),
    a: clamp(hsv.a, 0, 1),
  };
}

export function hexToHsv(color: string): HSV {
  return rgbaToHsv(parseHex(color) ?? { r: 0, g: 0, b: 0, a: 1 });
}

export function hsvToHex(hsv: HSV): string {
  return rgbaToHex(hsvToRgba(hsv), hsv.a < 0.998);
}

export function rgbaToHsl(rgba: RGBA): HSL {
  const r = clamp(rgba.r, 0, 255) / 255;
  const g = clamp(rgba.g, 0, 255) / 255;
  const b = clamp(rgba.b, 0, 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (d > 0.00001) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  if (h < 0) h += 360;
  return { h, s: clamp(s, 0, 1), l, a: clamp(rgba.a, 0, 1) };
}

export function hslToRgba(hsl: HSL): RGBA {
  const h = ((hsl.h % 360) + 360) % 360;
  const s = clamp(hsl.s, 0, 1);
  const l = clamp(hsl.l, 0, 1);
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (h < 60) [rp, gp, bp] = [c, x, 0];
  else if (h < 120) [rp, gp, bp] = [x, c, 0];
  else if (h < 180) [rp, gp, bp] = [0, c, x];
  else if (h < 240) [rp, gp, bp] = [0, x, c];
  else if (h < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];
  return {
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255),
    a: clamp(hsl.a, 0, 1),
  };
}

export function hexToHsl(color: string): HSL {
  return rgbaToHsl(parseHex(color) ?? { r: 0, g: 0, b: 0, a: 1 });
}

export function hslToHex(hsl: HSL): string {
  return rgbaToHex(hslToRgba(hsl), hsl.a < 0.998);
}

export function formatRgb(color: string): string {
  const c = parseHex(color) ?? { r: 0, g: 0, b: 0, a: 1 };
  if (c.a < 0.998) {
    return `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, ${Number(c.a.toFixed(2))})`;
  }
  return `rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})`;
}

export function formatHsl(color: string): string {
  const hsl = hexToHsl(color);
  const h = Math.round(hsl.h);
  const s = Math.round(hsl.s * 100);
  const l = Math.round(hsl.l * 100);
  if (hsl.a < 0.998) return `hsla(${h}, ${s}%, ${l}%, ${Number(hsl.a.toFixed(2))})`;
  return `hsl(${h}, ${s}%, ${l}%)`;
}
