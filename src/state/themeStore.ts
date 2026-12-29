import { useCallback, useEffect, useReducer, useRef } from 'react';
import { hexToOklch, oklchToHex } from '../core/color';
import { normalizeThemeDocument } from '../core/importTheme';
import {
  LEGACY_DOC_KEY,
  LIBRARY_STORAGE_KEY,
  STATE_STORAGE_KEY,
  cloneDocument,
  getFamily,
  loadStoredLibrary,
  parseStoredJson,
  upsertLibraryItem,
  type LibraryItem,
} from '../core/library';
import { PRESETS, PRESET_GRAPHITE } from '../core/presets';
import { decodeThemeFromHash } from '../core/urlState';
import {
  slugify,
  type Appearance,
  type CanonicalTheme,
  type EditorId,
  type ThemeDocument,
  type TokenValue,
} from '../core/schema';

export type ThemeOrigin = 'builtin' | 'custom';

const MAX_HISTORY = 80;

interface StoreState {
  doc: ThemeDocument;
  baseDoc: ThemeDocument;
  origin: ThemeOrigin;
  library: LibraryItem[];
  past: ThemeDocument[];
  future: ThemeDocument[];
}

type Action =
  | { type: 'SET_TOKEN'; tokenId: string; patch: Partial<TokenValue>; editor?: EditorId }
  | { type: 'RESET_OVERRIDE'; tokenId: string; editor: EditorId }
  | { type: 'RESET_ALL_OVERRIDES'; editor?: EditorId }
  | {
      type: 'SET_META';
      patch: Partial<Pick<CanonicalTheme, 'name' | 'family' | 'author' | 'appearance' | 'description'>>;
    }
  | { type: 'LOAD_PRESET'; preset: CanonicalTheme }
  | { type: 'LOAD_THEME'; doc: ThemeDocument; origin: ThemeOrigin; remember?: boolean }
  | { type: 'RANDOMIZE_THEME'; theme: CanonicalTheme }
  | { type: 'SAVE_THEME'; family: string; name: string; appearance: Appearance }
  | { type: 'RESET_CHANGES' }
  | { type: 'CREATE_PAIRED_VARIANT' }
  | { type: 'SWAP_PAIRED' }
  | { type: 'REMOVE_PAIRED' }
  | { type: 'UNDO' }
  | { type: 'REDO' };

function cloneTheme(t: CanonicalTheme): CanonicalTheme {
  return cloneDocument({ active: t, paired: null }).active;
}

export function documentsEqual(a: ThemeDocument, b: ThemeDocument): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function invertTheme(source: CanonicalTheme): CanonicalTheme {
  const nextAppearance: Appearance = source.appearance === 'dark' ? 'light' : 'dark';
  const nextTokens: Record<string, TokenValue> = {};

  for (const [id, val] of Object.entries(source.tokens)) {
    const lch = hexToOklch(val.color);
    let targetL: number;
    if (id.startsWith('bg.') || id.startsWith('border.')) {
      targetL = nextAppearance === 'light' ? 1 - lch.l * 0.85 : Math.max(0.12, 1 - lch.l * 0.92);
    } else if (id.startsWith('fg.')) {
      targetL = nextAppearance === 'light' ? Math.max(0.18, 1 - lch.l * 0.95) : Math.min(0.92, 1 - lch.l * 0.9);
    } else {
      targetL = nextAppearance === 'light' ? Math.min(0.54, lch.l * 0.62) : Math.min(0.84, Math.max(0.62, 1 - lch.l * 0.45));
    }
    const nextColor = oklchToHex({
      ...lch,
      l: Math.min(0.98, Math.max(0.08, targetL)),
      c: nextAppearance === 'light' ? Math.min(0.22, lch.c * 1.15) : lch.c,
    });
    const nextVal: TokenValue = { ...val, color: nextColor };
    if (val.bg) {
      const bgLch = hexToOklch(val.bg);
      nextVal.bg = oklchToHex({
        ...bgLch,
        l: Math.min(0.97, Math.max(0.1, 1 - bgLch.l * 0.9)),
      });
    }
    nextTokens[id] = nextVal;
  }

  const baseName = (source.family?.trim() || source.name).replace(/\s+(Dark|Light)$/i, '');
  return {
    id: `${source.id}-${nextAppearance}`,
    name: `${baseName} ${nextAppearance === 'dark' ? 'Dark' : 'Light'}`,
    family: source.family,
    author: source.author,
    appearance: nextAppearance,
    description: `Paired ${nextAppearance} variant of ${baseName}.`,
    tokens: nextTokens,
    overrides: {},
  };
}

function pushHistory(state: StoreState, nextDoc: ThemeDocument): StoreState {
  const past = [...state.past.slice(-MAX_HISTORY + 1), cloneDocument(state.doc)];
  return { ...state, doc: nextDoc, past, future: [] };
}

function reducer(state: StoreState, action: Action): StoreState {
  switch (action.type) {
    case 'SET_TOKEN': {
      const next = cloneDocument(state.doc);
      const merge = (prev: Partial<TokenValue>): TokenValue => {
        const merged: Record<string, unknown> = { ...prev, ...action.patch };
        for (const key of Object.keys(action.patch) as Array<keyof TokenValue>) {
          if (action.patch[key] === undefined) delete merged[key];
        }
        if (typeof merged.color !== 'string') merged.color = prev.color ?? '#888888';
        return merged as unknown as TokenValue;
      };
      if (action.editor) {
        const ed = action.editor;
        next.active.overrides[ed] = next.active.overrides[ed] ?? {};
        const prev = next.active.overrides[ed]![action.tokenId] ?? {};
        next.active.overrides[ed]![action.tokenId] = merge(prev);
      } else {
        const prev = next.active.tokens[action.tokenId] ?? { color: '#888888' };
        next.active.tokens[action.tokenId] = merge(prev);
      }
      return pushHistory(state, next);
    }

    case 'RESET_OVERRIDE': {
      const next = cloneDocument(state.doc);
      const bucket = next.active.overrides[action.editor];
      if (bucket && bucket[action.tokenId]) delete bucket[action.tokenId];
      return pushHistory(state, next);
    }

    case 'RESET_ALL_OVERRIDES': {
      const next = cloneDocument(state.doc);
      if (action.editor) delete next.active.overrides[action.editor];
      else next.active.overrides = {};
      return pushHistory(state, next);
    }

    case 'SET_META': {
      const next = cloneDocument(state.doc);
      next.active = { ...next.active, ...action.patch };
      return pushHistory(state, next);
    }

    case 'LOAD_PRESET': {
      const doc: ThemeDocument = { active: cloneTheme(action.preset), paired: null };
      return {
        ...state,
        doc,
        baseDoc: cloneDocument(doc),
        origin: 'builtin',
        past: [],
        future: [],
      };
    }

    case 'LOAD_THEME': {
      const doc = cloneDocument(action.doc);
      const library = action.remember
        ? upsertLibraryItem(state.library, doc).items
        : state.library;
      return {
        ...state,
        doc,
        baseDoc: cloneDocument(doc),
        origin: action.origin,
        library,
        past: [],
        future: [],
      };
    }

    case 'RANDOMIZE_THEME': {
      return pushHistory(state, { active: cloneTheme(action.theme), paired: null });
    }

    case 'SAVE_THEME': {
      const next = cloneDocument(state.doc);
      const family = action.family.trim() || 'Custom';
      const name = action.name.trim() || 'Untitled';
      next.active = {
        ...next.active,
        family,
        name,
        appearance: action.appearance,
        id: `${slugify(family)}-${slugify(name)}-${action.appearance}`,
      };
      if (next.paired) {
        next.paired = { ...next.paired, family };
      }
      const updated = pushHistory(state, next);
      const { items, item } = upsertLibraryItem(updated.library, next);
      return {
        ...updated,
        baseDoc: cloneDocument(next),
        origin: 'custom',
        library: items.map((it) => (it.id === item.id ? item : it)),
      };
    }

    case 'RESET_CHANGES': {
      if (documentsEqual(state.doc, state.baseDoc)) return state;
      return pushHistory(state, cloneDocument(state.baseDoc));
    }

    case 'CREATE_PAIRED_VARIANT': {
      const next = cloneDocument(state.doc);
      next.paired = invertTheme(next.active);
      return pushHistory(state, next);
    }

    case 'SWAP_PAIRED': {
      if (!state.doc.paired) return state;
      return pushHistory(state, {
        active: cloneTheme(state.doc.paired),
        paired: cloneTheme(state.doc.active),
      });
    }

    case 'REMOVE_PAIRED': {
      if (!state.doc.paired) return state;
      return pushHistory(state, {
        active: cloneTheme(state.doc.active),
        paired: null,
      });
    }

    case 'UNDO': {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      return {
        ...state,
        doc: previous,
        past: state.past.slice(0, -1),
        future: [cloneDocument(state.doc), ...state.future.slice(0, MAX_HISTORY - 1)],
      };
    }

    case 'REDO': {
      if (state.future.length === 0) return state;
      const [next, ...rest] = state.future;
      return {
        ...state,
        doc: next,
        past: [...state.past.slice(-MAX_HISTORY + 1), cloneDocument(state.doc)],
        future: rest,
      };
    }
  }
}

function revivePersistedDoc(value: unknown): ThemeDocument | null {
  return normalizeThemeDocument(value, null);
}

function loadInitialState(): StoreState {
  const library = typeof window !== 'undefined' ? loadStoredLibrary() : [];
  const fallbackDoc: ThemeDocument = {
    active: cloneTheme(PRESET_GRAPHITE),
    paired: null,
  };
  const fresh: StoreState = {
    doc: fallbackDoc,
    baseDoc: cloneDocument(fallbackDoc),
    origin: 'builtin',
    library,
    past: [],
    future: [],
  };
  if (typeof window === 'undefined') return fresh;

  const fromHash = decodeThemeFromHash(window.location.hash);
  if (fromHash) {
    const normalized = normalizeThemeDocument(fromHash, 'Shared');
    if (normalized) {
      return {
        ...fresh,
        doc: normalized,
        baseDoc: cloneDocument(normalized),
        origin: 'custom',
      };
    }
  }

  try {
    const storedState = parseStoredJson<{
      doc?: unknown;
      baseDoc?: unknown;
      origin?: string;
    }>(window.localStorage.getItem(STATE_STORAGE_KEY));
    if (storedState?.doc) {
      const doc = revivePersistedDoc(storedState.doc);
      if (doc) {
        const baseDoc = revivePersistedDoc(storedState.baseDoc) ?? cloneDocument(doc);
        return {
          ...fresh,
          doc,
          baseDoc,
          origin: storedState.origin === 'builtin' || storedState.origin === 'custom'
            ? storedState.origin
            : 'custom',
        };
      }
    }
  } catch {
    // ignore unavailable storage
  }

  try {
    const raw = window.localStorage.getItem(LEGACY_DOC_KEY);
    if (raw) {
      const legacy = revivePersistedDoc(JSON.parse(raw));
      if (legacy) {
        const preset = PRESETS.find(
          (p) => p.id === legacy.active.id && p.appearance === legacy.active.appearance,
        );
        const baseDoc: ThemeDocument = preset
          ? { active: cloneTheme(preset), paired: null }
          : cloneDocument(legacy);
        const cleanBuiltin = preset ? documentsEqual(legacy, baseDoc) : false;
        return {
          ...fresh,
          doc: legacy,
          baseDoc: cleanBuiltin ? cloneDocument(legacy) : baseDoc,
          origin: preset ? 'builtin' : 'custom',
        };
      }
    }
  } catch {
    // ignore corrupted legacy data
  }

  return fresh;
}

export function useThemeStore() {
  const [state, dispatch] = useReducer(reducer, undefined, loadInitialState);

  const saveTimer = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-appearance', state.doc.active.appearance);
  }, [state.doc.active.appearance]);

  useEffect(() => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      try {
        window.localStorage.setItem(
          STATE_STORAGE_KEY,
          JSON.stringify({
            doc: state.doc,
            baseDoc: state.baseDoc,
            origin: state.origin,
          }),
        );
        window.localStorage.setItem(LEGACY_DOC_KEY, JSON.stringify(state.doc));
      } catch {
        // quota exceeded or unavailable
      }
    }, 200);
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [state.doc, state.baseDoc, state.origin]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(state.library));
    } catch {
      // ignore unavailable storage
    }
  }, [state.library]);

  const setToken = useCallback(
    (tokenId: string, patch: Partial<TokenValue>, editor?: EditorId) => {
      dispatch({ type: 'SET_TOKEN', tokenId, patch, editor });
    },
    [],
  );
  const resetOverride = useCallback((tokenId: string, editor: EditorId) => {
    dispatch({ type: 'RESET_OVERRIDE', tokenId, editor });
  }, []);
  const resetAllOverrides = useCallback((editor?: EditorId) => {
    dispatch({ type: 'RESET_ALL_OVERRIDES', editor });
  }, []);
  const setMeta = useCallback(
    (patch: Partial<Pick<CanonicalTheme, 'name' | 'family' | 'author' | 'appearance' | 'description'>>) => {
      dispatch({ type: 'SET_META', patch });
    },
    [],
  );
  const loadPreset = useCallback((preset: CanonicalTheme) => {
    dispatch({ type: 'LOAD_PRESET', preset });
  }, []);
  const loadTheme = useCallback((doc: ThemeDocument, origin: ThemeOrigin, remember = false) => {
    dispatch({ type: 'LOAD_THEME', doc, origin, remember });
  }, []);
  const importTheme = useCallback((doc: ThemeDocument) => {
    dispatch({ type: 'LOAD_THEME', doc, origin: 'custom', remember: true });
  }, []);
  const randomizeTheme = useCallback((theme: CanonicalTheme) => {
    dispatch({ type: 'RANDOMIZE_THEME', theme });
  }, []);
  const saveTheme = useCallback((family: string, name: string, appearance: Appearance) => {
    dispatch({ type: 'SAVE_THEME', family, name, appearance });
  }, []);
  const resetChanges = useCallback(() => dispatch({ type: 'RESET_CHANGES' }), []);
  const createPaired = useCallback(() => dispatch({ type: 'CREATE_PAIRED_VARIANT' }), []);
  const swapPaired = useCallback(() => dispatch({ type: 'SWAP_PAIRED' }), []);
  const removePaired = useCallback(() => dispatch({ type: 'REMOVE_PAIRED' }), []);
  const undo = useCallback(() => dispatch({ type: 'UNDO' }), []);
  const redo = useCallback(() => dispatch({ type: 'REDO' }), []);

  const isDirty = !documentsEqual(state.doc, state.baseDoc);
  const canExport = isDirty || state.origin !== 'builtin';

  return {
    doc: state.doc,
    theme: state.doc.active,
    paired: state.doc.paired,
    baseDoc: state.baseDoc,
    baseTheme: state.baseDoc.active,
    family: getFamily(state.doc.active),
    library: state.library,
    origin: state.origin,
    isDirty,
    canExport,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    setToken,
    resetOverride,
    resetAllOverrides,
    setMeta,
    loadPreset,
    loadTheme,
    importTheme,
    randomizeTheme,
    saveTheme,
    resetChanges,
    createPaired,
    swapPaired,
    removePaired,
    undo,
    redo,
  };
}
