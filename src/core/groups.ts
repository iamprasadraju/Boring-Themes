import { ANSI_KEYS, TOKEN_MAP } from './catalog';

export type SidebarPanel = 'interface' | 'syntax';

export interface TokenGroupDefinition {
  id: string;
  label: string;
  panel: SidebarPanel;
  tokenIds: string[];
  kind?: 'rows' | 'ansi';
}

const bg = (list: string[]) => list.map((id) => `bg.${id}`);

export const TOKEN_GROUPS: TokenGroupDefinition[] = [
  {
    id: 'surface',
    label: 'Surface',
    panel: 'interface',
    tokenIds: bg(['base', 'gutter', 'surface', 'chromeDeep', 'elevated', 'active', 'hover', 'selected', 'cursorLine', 'selection']),
  },
  {
    id: 'border',
    label: 'Border',
    panel: 'interface',
    tokenIds: [
      'border.default',
      'border.focused',
      'border.muted',
      'border.activeGuide',
      'scrollbar.thumb',
      'scrollbar.track',
    ],
  },
  {
    id: 'text',
    label: 'Text',
    panel: 'interface',
    tokenIds: ['fg.primary', 'fg.secondary', 'fg.muted', 'fg.accent'],
  },
  {
    id: 'editor',
    label: 'Editor',
    panel: 'interface',
    tokenIds: ['fg.lineNr', 'fg.lineNrActive', 'virtual.inlayHint', 'virtual.jumpLabel'],
  },
  {
    id: 'cursor',
    label: 'Cursor & Modes',
    panel: 'interface',
    tokenIds: [
      'cursor.primary',
      'cursor.match',
      'search.match',
      'search.current',
      'mode.normal',
      'mode.insert',
      'mode.select',
    ],
  },
  {
    id: 'status',
    label: 'Status',
    panel: 'interface',
    tokenIds: [
      'status.error',
      'status.warning',
      'status.info',
      'status.hint',
      'status.success',
      'status.deprecated',
      'status.unnecessary',
    ],
  },
  {
    id: 'version-control',
    label: 'Version Control',
    panel: 'interface',
    tokenIds: ['diff.added', 'diff.modified', 'diff.deleted', 'diff.conflict'],
  },
  {
    id: 'terminal',
    label: 'Terminal',
    panel: 'interface',
    tokenIds: [...ANSI_KEYS],
    kind: 'ansi',
  },
  {
    id: 'comments-docs',
    label: 'Comments & Docs',
    panel: 'syntax',
    tokenIds: ['syntax.comment', 'syntax.commentDoc'],
  },
  {
    id: 'strings-literals',
    label: 'Strings & Literals',
    panel: 'syntax',
    tokenIds: [
      'syntax.string',
      'syntax.stringEscape',
      'syntax.stringRegex',
      'syntax.stringSpecial',
      'markup.raw',
    ],
  },
  {
    id: 'numbers-constants',
    label: 'Numbers & Constants',
    panel: 'syntax',
    tokenIds: ['syntax.number', 'syntax.boolean', 'syntax.constant'],
  },
  {
    id: 'keywords-operators',
    label: 'Keywords & Operators',
    panel: 'syntax',
    tokenIds: [
      'syntax.keyword',
      'syntax.keywordControl',
      'syntax.keywordImport',
      'syntax.operator',
    ],
  },
  {
    id: 'functions-methods',
    label: 'Functions & Methods',
    panel: 'syntax',
    tokenIds: ['syntax.function', 'syntax.functionBuiltin', 'syntax.functionMacro'],
  },
  {
    id: 'types-classes',
    label: 'Types & Classes',
    panel: 'syntax',
    tokenIds: ['syntax.type', 'syntax.constructor', 'syntax.namespace', 'syntax.special'],
  },
  {
    id: 'variables-properties',
    label: 'Variables & Properties',
    panel: 'syntax',
    tokenIds: [
      'syntax.variable',
      'syntax.variableBuiltin',
      'syntax.parameter',
      'syntax.property',
      'syntax.attribute',
      'syntax.label',
    ],
  },
  {
    id: 'punctuation',
    label: 'Punctuation',
    panel: 'syntax',
    tokenIds: ['syntax.punctuation', 'syntax.punctuationSpecial'],
  },
  {
    id: 'markup-tags',
    label: 'Markup & Tags',
    panel: 'syntax',
    tokenIds: [
      'markup.heading',
      'markup.bold',
      'markup.italic',
      'markup.linkText',
      'markup.linkUrl',
      'markup.list',
      'markup.quote',
      'syntax.tag',
    ],
  },
];

export const GROUPS_BY_PANEL: Record<SidebarPanel, TokenGroupDefinition[]> = {
  interface: TOKEN_GROUPS.filter((g) => g.panel === 'interface'),
  syntax: TOKEN_GROUPS.filter((g) => g.panel === 'syntax'),
};

export const GROUP_BY_ID: Record<string, TokenGroupDefinition> = Object.fromEntries(
  TOKEN_GROUPS.map((g) => [g.id, g]),
);

export function groupForToken(tokenId: string): TokenGroupDefinition | undefined {
  return TOKEN_GROUPS.find((g) => g.tokenIds.includes(tokenId));
}

export function panelForToken(tokenId: string): SidebarPanel {
  return groupForToken(tokenId)?.panel ?? 'interface';
}

export function filterGroups(
  panel: SidebarPanel,
  query: string,
  scope: 'all' | 'helix' | 'zed' | 'vim',
  overrides: Record<string, Record<string, unknown>> | undefined,
): TokenGroupDefinition[] {
  const q = query.trim().toLowerCase();
  return GROUPS_BY_PANEL[panel]
    .map((group) => {
      if (!q && scope === 'all') return group;
      const tokenIds = group.tokenIds.filter((id) => {
        if (scope !== 'all' && !overrides?.[scope]?.[id]) return false;
        if (!q) return true;
        const def = TOKEN_MAP[id];
        if (!def) return false;
        return (
          id.toLowerCase().includes(q) ||
          def.label.toLowerCase().includes(q) ||
          def.category.toLowerCase().includes(q) ||
          Object.values(def.mappings).some((m) =>
            m.keys.some((k) => k.toLowerCase().includes(q)),
          )
        );
      });
      return tokenIds.length > 0 ? { ...group, tokenIds } : null;
    })
    .filter((g): g is TokenGroupDefinition => g !== null);
}
