import { PRESETS } from './presets';
import type { CanonicalTheme, ThemeDocument } from './schema';

export const LIBRARY_STORAGE_KEY = 'boring-themes:v2:library';
export const STATE_STORAGE_KEY = 'boring-themes:v2:state';
export const LEGACY_DOC_KEY = 'boring-themes:v1:doc';
export const DEFAULT_FAMILY = 'Boring';

export interface LibraryItem {
  id: string;
  family: string;
  name: string;
  appearance: 'dark' | 'light';
  doc: ThemeDocument;
  updatedAt: number;
}

function cloneTheme(theme: CanonicalTheme): CanonicalTheme {
  return {
    ...theme,
    tokens: Object.fromEntries(Object.entries(theme.tokens).map(([k, v]) => [k, { ...v }])),
    overrides: Object.fromEntries(
      Object.entries(theme.overrides ?? {}).map(([ed, rec]) => [
        ed,
        Object.fromEntries(Object.entries(rec ?? {}).map(([k, v]) => [k, { ...v }])),
      ]),
    ),
  };
}

export function cloneDocument(doc: ThemeDocument): ThemeDocument {
  return {
    active: cloneTheme(doc.active),
    paired: doc.paired ? cloneTheme(doc.paired) : null,
  };
}

export function getFamily(theme: CanonicalTheme): string {
  const explicit = theme.family?.trim();
  if (explicit) return explicit;
  if (PRESETS.some((p) => p.id === theme.id)) return DEFAULT_FAMILY;
  return DEFAULT_FAMILY;
}

export function libraryItemId(family: string, name: string, appearance: string): string {
  return `${family.trim().toLowerCase()}::${name.trim().toLowerCase()}::${appearance}`;
}

export function upsertLibraryItem(
  items: LibraryItem[],
  doc: ThemeDocument,
  timestamp = Date.now(),
): { items: LibraryItem[]; item: LibraryItem } {
  const active = doc.active;
  const family = getFamily(active);
  const id = libraryItemId(family, active.name, active.appearance);
  const previous = items.find((it) => it.id === id);
  const item: LibraryItem = {
    id: previous?.id ?? id,
    family,
    name: active.name,
    appearance: active.appearance,
    doc: cloneDocument(doc),
    updatedAt: timestamp,
  };
  return {
    items: [...items.filter((it) => it.id !== item.id), item],
    item,
  };
}

export function parseStoredJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function loadStoredLibrary(): LibraryItem[] {
  if (typeof window === 'undefined') return [];
  const parsed = parseStoredJson<LibraryItem[] | { items?: LibraryItem[] }>(
    window.localStorage.getItem(LIBRARY_STORAGE_KEY),
  );
  if (!parsed) return [];
  const items = Array.isArray(parsed) ? parsed : Array.isArray(parsed.items) ? parsed.items : [];
  return items.filter(
    (it) =>
      it &&
      typeof it.family === 'string' &&
      typeof it.name === 'string' &&
      it.doc?.active?.tokens &&
      typeof it.doc.active.name === 'string',
  );
}
