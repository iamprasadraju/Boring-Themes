import { describe, expect, it } from 'vitest';
import { TOKEN_CATALOG } from '../catalog';
import {
  compositeOver,
  contrastRatio,
  hexToOklch,
  nearestXterm256,
  oklchToHex,
  parseHex,
  toHex6,
  toHex8,
} from '../color';
import { generateHelixToml } from '../generators/helix';
import { generateVimColorscheme } from '../generators/vim';
import { generateZedJson } from '../generators/zed';
import { PRESETS, PRESET_GRAPHITE, PRESET_PAPER } from '../presets';
import { decodeThemeFromHash, encodeThemeToHash } from '../urlState';
import type { CanonicalTheme } from '../schema';

describe('color engine', () => {
  it('parses 3, 4, 6, and 8 digit hex strings', () => {
    expect(parseHex('#fff')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseHex('#112233')).toEqual({ r: 0x11, g: 0x22, b: 0x33, a: 1 });
    const rgba = parseHex('#11223380');
    expect(rgba).not.toBeNull();
    expect(rgba!.a).toBeCloseTo(0x80 / 255, 3);
    expect(parseHex('nope')).toBeNull();
  });

  it('computes exact WCAG contrast ratios', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 2);
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 2);
  });

  it('composites alpha overlays over opaque backgrounds accurately', () => {
    expect(compositeOver('#ffffff80', '#000000')).toBe('#808080');
    expect(toHex6('#35405299', '#18191c')).toMatch(/^#[0-9a-f]{6}$/);
    expect(toHex8('#18191c')).toBe('#18191cff');
  });

  it('round-trips OKLCH <-> hex within 1-2 RGB steps', () => {
    for (const hex of ['#18191c', '#d8dce3', '#85b1df', '#e07a7a', '#9ac28e']) {
      const rt = oklchToHex(hexToOklch(hex));
      const a = parseHex(hex)!;
      const b = parseHex(rt)!;
      expect(Math.abs(a.r - b.r)).toBeLessThanOrEqual(2);
      expect(Math.abs(a.g - b.g)).toBeLessThanOrEqual(2);
      expect(Math.abs(a.b - b.b)).toBeLessThanOrEqual(2);
    }
  });

  it('quantizes colors into safe xterm-256 indices [16..255]', () => {
    expect(nearestXterm256('#000000')).toBe(16);
    expect(nearestXterm256('#ffffff')).toBe(231);
    const mid = nearestXterm256('#808080');
    expect(mid).toBeGreaterThanOrEqual(16);
    expect(mid).toBeLessThanOrEqual(255);
  });
});

describe('catalog & presets integrity', () => {
  it('defines unique canonical token ids with mappings for all 3 editors', () => {
    const ids = new Set<string>();
    for (const def of TOKEN_CATALOG) {
      expect(ids.has(def.id)).toBe(false);
      ids.add(def.id);
      expect(def.mappings.helix.keys.length).toBeGreaterThan(0);
      expect(def.mappings.zed.keys.length).toBeGreaterThan(0);
      expect(def.mappings.vim.keys.length).toBeGreaterThan(0);
    }
  });

  it('every preset supplies all catalog tokens and passes WCAG AA for primary text', () => {
    for (const preset of PRESETS) {
      for (const def of TOKEN_CATALOG) {
        expect(preset.tokens[def.id], `${preset.id} missing ${def.id}`).toBeDefined();
        expect(parseHex(preset.tokens[def.id].color)).not.toBeNull();
      }
      const ratio = contrastRatio(
        preset.tokens['fg.primary'].color,
        preset.tokens['bg.base'].color,
      );
      expect(ratio, `${preset.id} primary contrast`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('generators', () => {
  it('generates valid Helix TOML without deprecated underlined modifier or dangling palette refs', () => {
    const toml = generateHelixToml(PRESET_GRAPHITE);
    expect(toml).toContain('[palette]');
    expect(toml).toContain('"diagnostic.error" = { underline = { color = ');
    expect(toml).not.toContain('"underlined"');

    // Collect palette names
    const paletteSection = toml.split('[palette]')[1];
    const defined = new Set<string>();
    for (const line of paletteSection.split('\n')) {
      const m = line.match(/^([a-z0-9_]+)\s*=\s*"#[0-9a-f]{6}"$/);
      if (m) defined.add(m[1]);
    }
    expect(defined.size).toBeGreaterThan(15);

    // Every fg/bg/color reference in rules must exist in [palette]
    const body = toml.split('[palette]')[0];
    const refs = body.matchAll(/(?:fg|bg|color)\s*=\s*"([a-z0-9_]+)"/g);
    for (const match of refs) {
      expect(defined.has(match[1]), `missing palette ref ${match[1]}`).toBe(true);
    }
  });

  it('generates strict Zed v0.2.0.json Theme Family (single and paired)', () => {
    const raw = generateZedJson(PRESET_GRAPHITE, PRESET_PAPER);
    const parsed = JSON.parse(raw);
    expect(parsed.$schema).toBe('https://zed.dev/schema/themes/v0.2.0.json');
    expect(parsed.themes).toHaveLength(2);
    expect(parsed.themes[0].appearance).toBe('dark');
    expect(parsed.themes[1].appearance).toBe('light');

    for (const t of parsed.themes) {
      expect(t.style.players).toHaveLength(8);
      expect(t.style['terminal.ansi.black']).toMatch(/^#[0-9a-f]{8}$/);
      expect(t.style['terminal.ansi.dim_red']).toMatch(/^#[0-9a-f]{8}$/);
      for (const [, syn] of Object.entries<Record<string, unknown>>(t.style.syntax)) {
        expect(syn.color).toMatch(/^#[0-9a-f]{8}$/);
        if (syn.font_style !== null) {
          expect(['normal', 'italic', 'oblique']).toContain(syn.font_style);
        }
        if (syn.font_weight !== null) {
          expect(typeof syn.font_weight).toBe('number');
          expect(syn.font_weight).toBeGreaterThanOrEqual(100);
          expect(syn.font_weight).toBeLessThanOrEqual(900);
        }
      }
    }
  });

  it('generates valid Vim 9 colorscheme with clean Normal group and 16 ANSI colors', () => {
    const vim = generateVimColorscheme(PRESET_GRAPHITE);
    expect(vim).toContain("let g:colors_name = 'graphite'");
    expect(vim).toContain('set background=dark');

    const ansiMatch = vim.match(/let g:terminal_ansi_colors = \[(.*)\]/);
    expect(ansiMatch).not.toBeNull();
    const colors = ansiMatch![1].split(',').map((s) => s.trim().replace(/'/g, ''));
    expect(colors).toHaveLength(16);
    for (const col of colors) expect(col).toMatch(/^#[0-9a-f]{6}$/);

    const normalLine = vim.split('\n').find((l) => l.startsWith('hi Normal '));
    expect(normalLine).toBeDefined();
    expect(normalLine).toContain('gui=NONE');
    expect(normalLine).toContain('cterm=NONE');
  });

  it('isolates per-editor overrides to only the targeted editor', () => {
    const custom: CanonicalTheme = {
      ...PRESET_GRAPHITE,
      overrides: {
        helix: { 'syntax.keyword': { color: '#ff0055' } },
      },
    };
    expect(generateHelixToml(custom)).toContain('#ff0055');
    expect(generateZedJson(custom)).not.toContain('#ff0055');
    expect(generateVimColorscheme(custom)).not.toContain('#ff0055');
  });
});

describe('url state round-trip', () => {
  it('encodes and decodes a full ThemeDocument identically', () => {
    const doc = {
      active: {
        ...PRESET_GRAPHITE,
        name: 'My Custom',
        overrides: { vim: { 'syntax.comment': { italic: false } } },
      },
      paired: PRESET_PAPER,
    };
    const hash = encodeThemeToHash(doc);
    expect(hash.startsWith('#t=')).toBe(true);
    const decoded = decodeThemeFromHash(hash);
    expect(decoded).toEqual(doc);
  });
});
