export type EditorId = 'helix' | 'zed' | 'vim';

export type Appearance = 'dark' | 'light';

export type UnderlineStyle =
  | 'none'
  | 'line'
  | 'curl'
  | 'dashed'
  | 'dotted'
  | 'double_line';

export type TokenCategory =
  | 'surfaces'
  | 'borders'
  | 'ink'
  | 'cursor'
  | 'status'
  | 'diff'
  | 'syntax'
  | 'markup'
  | 'ansi';

export type TokenKind = 'surface' | 'border' | 'fg' | 'syntax' | 'ansi' | 'status' | 'pair';

export interface TokenValue {
  /** Primary hex color (#rrggbb or #rrggbbaa) */
  color: string;
  /** Optional background color (used on cursor/statusline badges, inlay hints, etc.) */
  bg?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: UnderlineStyle;
  underlineColor?: string;
  strikethrough?: boolean;
  dim?: boolean;
}

export interface EditorMappingInfo {
  keys: string[];
  note?: string;
}

export interface TokenDefinition {
  id: string;
  label: string;
  category: TokenCategory;
  kind: TokenKind;
  description: string;
  /** Supports alpha slider in Zed / composited preview */
  allowAlpha?: boolean;
  /** Supports optional secondary background color */
  supportsBg?: boolean;
  /** Supports bold / italic / underline / strikethrough / dim controls */
  supportsStyles?: boolean;
  /** Canonical token id to compute WCAG contrast ratio against */
  contrastAgainst?: string;
  /** Exact verified native scope keys for each editor */
  mappings: Record<EditorId, EditorMappingInfo>;
  /** Caveat or capability mismatch across editors */
  gapNote?: string;
}

export interface CanonicalTheme {
  id: string;
  name: string;
  /** Optional theme-family grouping used by custom/saved themes. */
  family?: string;
  author: string;
  appearance: Appearance;
  description?: string;
  tokens: Record<string, TokenValue>;
  /** Optional per-editor fine-tuning overrides keyed by canonical token id */
  overrides: Partial<Record<EditorId, Record<string, Partial<TokenValue>>>>;
}

export interface ThemeDocument {
  active: CanonicalTheme;
  /** Optional paired variant (e.g. light counterpart of a dark theme) for Zed Theme Family export */
  paired: CanonicalTheme | null;
}

export function slugify(name: string): string {
  const cleaned = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'custom_theme';
}

export function resolveToken(
  theme: CanonicalTheme,
  tokenId: string,
  editor?: EditorId,
): TokenValue {
  const base = theme.tokens[tokenId] ?? { color: '#ff00ff' };
  if (!editor) return base;
  const ov = theme.overrides[editor]?.[tokenId];
  if (!ov) return base;
  return { ...base, ...ov };
}

export function isTokenOverridden(
  theme: CanonicalTheme,
  tokenId: string,
  editor: EditorId,
): boolean {
  const ov = theme.overrides[editor]?.[tokenId];
  return Boolean(ov && Object.keys(ov).length > 0);
}
