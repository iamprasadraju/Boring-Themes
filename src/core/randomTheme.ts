import { contrastRatio, hexToOklch, oklchToHex, withAlpha } from './color';
import { PRESET_GRAPHITE } from './presets';
import { slugify, type Appearance, type CanonicalTheme, type TokenValue } from './schema';

type RandomSource = () => number;
type TokenColor = string | { color: string; bg: string };

const ADJECTIVES = [
  'Amber',
  'Cinder',
  'Copper',
  'Crimson',
  'Dusty',
  'Electric',
  'Frost',
  'Glass',
  'Golden',
  'Hollow',
  'Indigo',
  'Lunar',
  'Midnight',
  'Moss',
  'Muted',
  'Neon',
  'Obsidian',
  'Paper',
  'Quiet',
  'Rust',
  'Salt',
  'Smoky',
  'Soft',
  'Solar',
  'Static',
  'Tidal',
  'Twilight',
  'Velvet',
  'Wired',
];

const NOUNS = [
  'Archive',
  'Atlas',
  'Beacon',
  'Canopy',
  'Canyon',
  'Circuit',
  'Compass',
  'Current',
  'Drift',
  'Echo',
  'Ember',
  'Foundry',
  'Garden',
  'Grove',
  'Harbor',
  'Junction',
  'Lagoon',
  'Loom',
  'Meadow',
  'Orchard',
  'Quartz',
  'Shelf',
  'Signal',
  'Studio',
  'Summit',
  'Terrace',
  'Transit',
  'Workshop',
];

const HUE_NAMES = [
  'Crimson',
  'Coral',
  'Amber',
  'Lime',
  'Green',
  'Emerald',
  'Teal',
  'Azure',
  'Blue',
  'Indigo',
  'Violet',
  'Rose',
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeHue(hue: number): number {
  return ((hue % 360) + 360) % 360;
}

function pick<T>(items: readonly T[], rng: RandomSource): T {
  const index = Math.min(items.length - 1, Math.floor(rng() * items.length));
  return items[index];
}

function between(min: number, max: number, rng: RandomSource): number {
  return min + rng() * (max - min);
}

function hueLabel(hue: number): string {
  const index = Math.floor((normalizeHue(hue) / 360) * HUE_NAMES.length) % HUE_NAMES.length;
  return HUE_NAMES[index];
}

function tone(hue: number, lightness: number, chroma: number, alpha = 1): string {
  return oklchToHex({
    l: clamp(lightness, 0.01, 0.99),
    c: clamp(chroma, 0, 0.3),
    h: normalizeHue(hue),
    a: clamp(alpha, 0, 1),
  });
}

function buildToken(id: string, value: TokenColor): TokenValue {
  const template = PRESET_GRAPHITE.tokens[id];
  const { color: _color, bg: _bg, ...styles } = template ?? {};
  const { color, bg } = typeof value === 'string' ? { color: value, bg: undefined } : value;
  return { color, ...(bg ? { bg } : {}), ...styles };
}

export function generateRandomTheme(rng: RandomSource = Math.random): CanonicalTheme {
  const appearance: Appearance = rng() < 0.5 ? 'dark' : 'light';
  const isDark = appearance === 'dark';

  const baseHue = rng() * 360;
  const accentHue = normalizeHue(baseHue + between(110, 240, rng));
  const keywordHue = normalizeHue(accentHue + between(-10, 10, rng));
  const functionHue = normalizeHue(keywordHue + between(36, 58, rng));
  const typeHue = normalizeHue(functionHue + between(36, 58, rng));
  const stringHue = normalizeHue(typeHue + between(36, 58, rng));
  const numberHue = normalizeHue(stringHue + between(36, 58, rng));

  const errorHue = normalizeHue(22 + between(-10, 10, rng));
  const warningHue = normalizeHue(78 + between(-12, 12, rng));
  const successHue = normalizeHue(145 + between(-12, 12, rng));
  const infoHue = normalizeHue(225 + between(-12, 12, rng));
  const hintHue = normalizeHue(180 + between(-12, 12, rng));

  const baseL = isDark ? between(0.175, 0.225, rng) : between(0.96, 0.98, rng);
  const surfaceC = isDark ? between(0.012, 0.028, rng) : between(0.006, 0.018, rng);
  const accentC = between(0.1, 0.15, rng);
  const keywordC = between(0.105, 0.145, rng);
  const functionC = between(0.095, 0.135, rng);
  const typeC = between(0.085, 0.115, rng);
  const stringC = between(0.085, 0.125, rng);
  const numberC = between(0.1, 0.14, rng);

  const bgBase = tone(baseHue, baseL, surfaceC);
  const bgGutter = tone(baseHue, baseL + (isDark ? -0.006 : -0.008), surfaceC);
  const bgSurface = tone(baseHue, baseL + (isDark ? 0.025 : -0.022), surfaceC * 1.05);
  const bgChromeDeep = tone(baseHue, baseL + (isDark ? -0.03 : -0.045), surfaceC * 1.15);
  const bgElevated = tone(baseHue, baseL + (isDark ? 0.052 : 0.012), surfaceC * 0.85);
  const bgActive = tone(baseHue, baseL + (isDark ? 0.072 : -0.06), surfaceC * 1.35);
  const bgCursorLine = tone(baseHue, baseL + (isDark ? 0.03 : -0.028), surfaceC * 1.2);

  const read = (hue: number, lightness: number, chroma: number, minContrast = 4.2): string => {
    let lch = { ...hexToOklch(tone(hue, lightness, chroma)), a: 1 };
    let result = oklchToHex(lch);
    for (let i = 0; i < 40 && contrastRatio(result, bgBase) < minContrast; i++) {
      lch = {
        ...lch,
        l: clamp(lch.l + (isDark ? 0.015 : -0.015), 0.02, 0.985),
      };
      result = oklchToHex(lch);
    }
    return result;
  };

  const fgPrimary = read(baseHue, isDark ? 0.9 : 0.205, 0.014, 7);
  const fgSecondary = read(baseHue, isDark ? 0.69 : 0.39, 0.018, 4.5);
  const fgMuted = read(baseHue, isDark ? 0.51 : 0.55, 0.018, 3);
  const fgLineNr = read(baseHue, isDark ? 0.43 : 0.61, 0.018, 2.5);
  const fgLineNrActive = read(baseHue, isDark ? 0.84 : 0.26, 0.014, 4.5);
  const accentColor = read(accentHue, isDark ? 0.78 : 0.46, accentC, 4.5);

  const keywordColor = read(keywordHue, isDark ? 0.76 : 0.47, keywordC, 4.5);
  const functionColor = read(functionHue, isDark ? 0.79 : 0.45, functionC, 4.2);
  const typeColor = read(typeHue, isDark ? 0.82 : 0.48, typeC, 4.2);
  const stringColor = read(stringHue, isDark ? 0.8 : 0.44, stringC, 4.2);
  const numberColor = read(numberHue, isDark ? 0.81 : 0.49, numberC, 4.2);
  const importColor = read(normalizeHue(keywordHue + 35), isDark ? 0.78 : 0.46, 0.1, 4.2);
  const builtinColor = read(normalizeHue(functionHue + 18), isDark ? 0.8 : 0.45, functionC * 0.95, 4.2);
  const constructorColor = read(normalizeHue(stringHue + 25), isDark ? 0.78 : 0.45, stringC, 4.2);
  const errorColor = read(errorHue, isDark ? 0.72 : 0.46, 0.13, 4.5);
  const warningColor = read(warningHue, isDark ? 0.82 : 0.46, 0.13, 4.5);
  const infoColor = read(infoHue, isDark ? 0.76 : 0.45, 0.11, 4.5);
  const hintColor = read(hintHue, isDark ? 0.76 : 0.46, 0.09, 4.5);
  const successColor = read(successHue, isDark ? 0.76 : 0.45, 0.11, 4.5);

  const commentColor = read(baseHue, isDark ? 0.6 : 0.55, 0.032, 3.8);
  const commentDocColor = read(baseHue, isDark ? 0.7 : 0.47, 0.03, 4.2);
  const operatorColor = read(baseHue, isDark ? 0.68 : 0.4, 0.025, 4);
  const punctuationColor = read(baseHue, isDark ? 0.62 : 0.5, 0.02, 4);
  const specialPunctuationColor = read(infoHue, isDark ? 0.78 : 0.47, 0.09, 4);
  const stringEscapeColor = read(keywordHue, isDark ? 0.78 : 0.46, 0.11, 4);
  const stringRegexColor = read(numberHue, isDark ? 0.8 : 0.47, 0.12, 4);
  const propertyColor = read(functionHue, isDark ? 0.8 : 0.43, functionC * 0.7, 4);
  const namespaceColor = read(baseHue, isDark ? 0.76 : 0.43, 0.045, 4);
  const labelColor = read(infoHue, isDark ? 0.78 : 0.46, 0.08, 4);
  const parameterColor = read(baseHue, isDark ? 0.85 : 0.32, 0.02, 4.2);
  const deprecatedColor = read(baseHue, isDark ? 0.62 : 0.5, 0.02, 3.2);
  const unnecessaryColor = read(baseHue, isDark ? 0.55 : 0.58, 0.02, 2.8);
  const conflictColor = read(normalizeHue(warningHue - 30), isDark ? 0.78 : 0.46, 0.13, 4.5);

  const brighten = (color: string): string => {
    const lch = hexToOklch(color);
    return read(
      lch.h,
      lch.l + (isDark ? 0.06 : -0.04),
      Math.min(0.19, lch.c + 0.02),
      3.5,
    );
  };

  const borderDefault = tone(baseHue, baseL + (isDark ? 0.085 : -0.1), surfaceC * 1.7);
  const borderMuted = tone(baseHue, baseL + (isDark ? 0.06 : -0.055), surfaceC * 1.5);
  const borderGuide = tone(baseHue, baseL + (isDark ? 0.13 : -0.13), surfaceC * 1.8);
  const bgHover = withAlpha(
    isDark ? tone(accentHue, 0.85, 0.06) : tone(accentHue, 0.28, 0.07),
    isDark ? 0.12 : 0.1,
  );
  const bgSelected = tone(
    accentHue,
    baseL + (isDark ? 0.095 : -0.075),
    surfaceC + 0.035,
  );
  const bgSelection = withAlpha(accentColor, isDark ? 0.28 : 0.24);
  const inlayHintColor = read(baseHue, isDark ? 0.56 : 0.5, 0.02, 3);
  const jumpLabelBg = warningColor;

  const ansiBlack = isDark ? bgCursorLine : fgPrimary;
  const ansiWhite = tone(baseHue, 0.8, 0.015);
  const ansiBrightBlack = tone(baseHue, isDark ? 0.47 : 0.52, 0.02);
  const ansiBrightWhite = isDark ? tone(baseHue, 0.94, 0.01) : bgElevated;

  const entries: Record<string, TokenColor> = {
    'bg.base': bgBase,
    'bg.gutter': bgGutter,
    'bg.surface': bgSurface,
    'bg.chromeDeep': bgChromeDeep,
    'bg.elevated': bgElevated,
    'bg.active': bgActive,
    'bg.hover': bgHover,
    'bg.selected': bgSelected,
    'bg.cursorLine': bgCursorLine,
    'bg.selection': bgSelection,

    'border.default': borderDefault,
    'border.focused': accentColor,
    'border.muted': borderMuted,
    'border.activeGuide': borderGuide,
    'scrollbar.thumb': withAlpha(fgMuted, 0.55),
    'scrollbar.track': withAlpha(bgBase, 0),

    'fg.primary': fgPrimary,
    'fg.secondary': fgSecondary,
    'fg.muted': fgMuted,
    'fg.lineNr': fgLineNr,
    'fg.lineNrActive': fgLineNrActive,
    'fg.accent': accentColor,
    'virtual.inlayHint': { color: inlayHintColor, bg: bgSurface },
    'virtual.jumpLabel': { color: bgBase, bg: jumpLabelBg },

    'cursor.primary': { color: bgBase, bg: fgPrimary },
    'cursor.match': { color: warningColor, bg: withAlpha(warningColor, 0.16) },
    'mode.normal': { color: bgBase, bg: accentColor },
    'mode.insert': { color: bgBase, bg: successColor },
    'mode.select': { color: bgBase, bg: keywordColor },
    'search.match': { color: warningColor, bg: withAlpha(warningColor, 0.2) },
    'search.current': { color: bgBase, bg: warningColor },

    'status.error': errorColor,
    'status.warning': warningColor,
    'status.info': infoColor,
    'status.hint': hintColor,
    'status.success': successColor,
    'status.deprecated': deprecatedColor,
    'status.unnecessary': unnecessaryColor,

    'diff.added': successColor,
    'diff.modified': infoColor,
    'diff.deleted': errorColor,
    'diff.conflict': conflictColor,

    'syntax.comment': commentColor,
    'syntax.commentDoc': commentDocColor,
    'syntax.keyword': keywordColor,
    'syntax.keywordControl': keywordColor,
    'syntax.keywordImport': importColor,
    'syntax.operator': operatorColor,
    'syntax.punctuation': punctuationColor,
    'syntax.punctuationSpecial': specialPunctuationColor,
    'syntax.string': stringColor,
    'syntax.stringEscape': stringEscapeColor,
    'syntax.stringRegex': stringRegexColor,
    'syntax.stringSpecial': specialPunctuationColor,
    'syntax.number': numberColor,
    'syntax.boolean': numberColor,
    'syntax.constant': numberColor,
    'syntax.function': functionColor,
    'syntax.functionBuiltin': builtinColor,
    'syntax.functionMacro': keywordColor,
    'syntax.type': typeColor,
    'syntax.constructor': constructorColor,
    'syntax.enumVariant': constructorColor,
    'syntax.variable': fgPrimary,
    'syntax.variableBuiltin': errorColor,
    'syntax.parameter': parameterColor,
    'syntax.property': propertyColor,
    'syntax.attribute': typeColor,
    'syntax.namespace': namespaceColor,
    'syntax.label': labelColor,
    'syntax.tag': errorColor,
    'syntax.special': functionColor,

    'markup.heading': accentColor,
    'markup.bold': typeColor,
    'markup.italic': keywordColor,
    'markup.raw': stringColor,
    'markup.linkText': accentColor,
    'markup.linkUrl': specialPunctuationColor,
    'markup.list': numberColor,
    'markup.quote': commentDocColor,

    'ansi.black': ansiBlack,
    'ansi.red': errorColor,
    'ansi.green': successColor,
    'ansi.yellow': warningColor,
    'ansi.blue': infoColor,
    'ansi.magenta': keywordColor,
    'ansi.cyan': hintColor,
    'ansi.white': ansiWhite,
    'ansi.bright_black': ansiBrightBlack,
    'ansi.bright_red': brighten(errorColor),
    'ansi.bright_green': brighten(successColor),
    'ansi.bright_yellow': brighten(warningColor),
    'ansi.bright_blue': brighten(infoColor),
    'ansi.bright_magenta': brighten(keywordColor),
    'ansi.bright_cyan': brighten(hintColor),
    'ansi.bright_white': ansiBrightWhite,
  };

  const tokens: Record<string, TokenValue> = {};
  const ids = new Set([
    ...Object.keys(PRESET_GRAPHITE.tokens),
    ...Object.keys(entries),
  ]);
  for (const id of ids) {
    const value = entries[id];
    if (!value) {
      throw new Error(`Missing random theme token: ${id}`);
    }
    tokens[id] = buildToken(id, value);
  }

  const name = `${pick(ADJECTIVES, rng)} ${pick(NOUNS, rng)}`;
  const suffix = Math.floor(rng() * 0xffffff)
    .toString(36)
    .padStart(4, '0');

  return {
    id: `random-${slugify(name)}-${appearance}-${suffix}`,
    name,
    family: 'Random',
    author: 'boring-themes',
    appearance,
    description: `A randomized ${appearance} palette with ${hueLabel(baseHue).toLowerCase()} undertones.`,
    tokens,
    overrides: {},
  };
}
