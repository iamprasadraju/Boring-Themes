import { PRESET_GRAPHITE } from './presets';
import { decodeThemeFromHash } from './urlState';
import {
  slugify,
  type Appearance,
  type CanonicalTheme,
  type ThemeDocument,
  type TokenValue,
} from './schema';

function stripJsonComments(input: string): string {
  let out = '';
  let i = 0;
  let inString = false;
  let quote = '';
  while (i < input.length) {
    const ch = input[i];
    const next = input[i + 1];
    if (inString) {
      out += ch;
      if (ch === '\\') {
        out += input[i + 1] ?? '';
        i += 2;
        continue;
      }
      if (ch === quote) inString = false;
      i += 1;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inString = true;
      quote = ch;
      out += ch;
      i += 1;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < input.length && input[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < input.length && !(input[i] === '*' && input[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out.replace(/,\s*([}\]])/g, '$1');
}

function normalizeTokenValue(value: unknown): TokenValue | null {
  if (typeof value === 'string') return { color: value };
  if (value && typeof value === 'object') {
    const v = value as Partial<TokenValue>;
    if (typeof v.color === 'string') return { ...v, color: v.color };
  }
  return null;
}

function normalizeTheme(raw: unknown, defaultFamily: string | null = 'Imported'): CanonicalTheme | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<CanonicalTheme>;
  if (!candidate.tokens || typeof candidate.tokens !== 'object') return null;
  if (typeof candidate.name !== 'string' || !candidate.name.trim()) return null;

  const tokens: Record<string, TokenValue> = { ...PRESET_GRAPHITE.tokens };
  for (const [key, value] of Object.entries(candidate.tokens)) {
    const normalized = normalizeTokenValue(value);
    if (normalized) tokens[key] = normalized;
  }

  const overrides: CanonicalTheme['overrides'] = {};
  if (candidate.overrides && typeof candidate.overrides === 'object') {
    for (const [editor, record] of Object.entries(candidate.overrides)) {
      if (!record || typeof record !== 'object') continue;
      const cleaned: Record<string, Partial<TokenValue>> = {};
      for (const [tokenId, value] of Object.entries(record)) {
        if (value && typeof value === 'object') cleaned[tokenId] = { ...(value as Partial<TokenValue>) };
      }
      if (Object.keys(cleaned).length > 0) overrides[editor as keyof typeof overrides] = cleaned;
    }
  }

  const appearance: Appearance = candidate.appearance === 'light' ? 'light' : 'dark';
  const name = candidate.name.trim();
  const explicitFamily = typeof candidate.family === 'string' && candidate.family.trim() ? candidate.family.trim() : null;
  const family = explicitFamily ?? defaultFamily;
  return {
    id: typeof candidate.id === 'string' && candidate.id.trim() ? candidate.id.trim() : slugify(family ?? name) + '_' + slugify(name),
    name,
    ...(family ? { family } : {}),
    author: typeof candidate.author === 'string' && candidate.author.trim() ? candidate.author.trim() : 'Imported',
    appearance,
    description: typeof candidate.description === 'string' ? candidate.description : undefined,
    tokens,
    overrides,
  };
}

export function normalizeThemeDocument(value: unknown, defaultFamily: string | null = 'Imported'): ThemeDocument | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  if (record.active && typeof record.active === 'object') {
    const active = normalizeTheme(record.active, defaultFamily);
    if (!active) return null;
    const paired = record.paired ? normalizeTheme(record.paired, defaultFamily) : null;
    return { active, paired };
  }
  const active = normalizeTheme(record, defaultFamily);
  if (!active) return null;
  return { active, paired: null };
}

export function parseThemeText(text: string): ThemeDocument | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (trimmed.includes('t=') && (trimmed.startsWith('#') || trimmed.includes('#t='))) {
    const fromHash = decodeThemeFromHash(trimmed.slice(trimmed.indexOf('#')));
    if (fromHash) return normalizeThemeDocument(fromHash);
  }
  try {
    const parsed = JSON.parse(stripJsonComments(trimmed));
    return normalizeThemeDocument(parsed);
  } catch {
    return null;
  }
}

export function extractShareHash(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const at = trimmed.indexOf('#t=');
  if (at >= 0) {
    const doc = decodeThemeFromHash(trimmed.slice(at));
    if (doc) return trimmed.slice(at);
  }
  return null;
}
