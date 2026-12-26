export type SampleId = 'rust' | 'typescript' | 'python' | 'markdown';

export interface Span {
  text: string;
  /** Canonical token id driving color/style */
  token: string;
  /** Optional decoration flags for authentic editor previews */
  flags?: Array<
    | 'cursor'
    | 'selection'
    | 'matchParen'
    | 'search'
    | 'searchCurrent'
    | 'diagError'
    | 'diagWarning'
    | 'diagHint'
    | 'diagInfo'
    | 'inlayHint'
    | 'jumpLabel'
    | 'deprecated'
    | 'unnecessary'
    | 'whitespace'
    | 'ghost'
    | 'spellBad'
    | 'player2Cursor'
  >;
}

export interface SampleLine {
  num: number;
  spans: Span[];
  diff?: 'add' | 'mod' | 'del';
  active?: boolean;
  folded?: boolean;
  indent?: number;
  diagSign?: 'error' | 'warning' | 'hint' | 'info';
  /** Optional end-of-line diagnostic message shown in preview */
  eolDiag?: { severity: 'error' | 'warning' | 'info' | 'hint'; message: string };
}

export interface CodeSample {
  id: SampleId;
  label: string;
  filename: string;
  language: string;
  lines: SampleLine[];
}

const s = (text: string, token: string, flags?: Span['flags']): Span => ({
  text,
  token,
  flags,
});

export const RUST_SAMPLE: CodeSample = {
  id: 'rust',
  label: 'Rust',
  filename: 'src/theme.rs',
  language: 'rust',
  lines: [
    {
      num: 1,
      spans: [s('/// Maps a canonical palette across Helix, Zed, and Vim.', 'syntax.commentDoc')],
    },
    {
      num: 2,
      spans: [
        s('use', 'syntax.keywordImport'),
        s(' ', 'fg.primary'),
        s('std', 'syntax.namespace'),
        s('::', 'syntax.punctuation'),
        s('collections', 'syntax.namespace'),
        s('::', 'syntax.punctuation'),
        s('BTreeMap', 'syntax.type'),
        s(';', 'syntax.punctuation'),
      ],
    },
    {
      num: 3,
      spans: [
        s('#[derive(', 'syntax.attribute'),
        s('Debug', 'syntax.type'),
        s(', ', 'syntax.punctuation'),
        s('Clone', 'syntax.type'),
        s(')]', 'syntax.attribute'),
      ],
    },
    {
      num: 4,
      diff: 'add',
      spans: [
        s('pub', 'syntax.keyword'),
        s(' ', 'fg.primary'),
        s('struct', 'syntax.keyword'),
        s(' ', 'fg.primary'),
        s('Palette', 'syntax.type'),
        s('<', 'syntax.punctuation'),
        s("'a", 'syntax.label'),
        s('>', 'syntax.punctuation'),
        s(' ', 'fg.primary'),
        s('{', 'syntax.punctuation', ['matchParen']),
      ],
    },
    {
      num: 5,
      indent: 1,
      spans: [
        s('    ', 'fg.muted', ['whitespace']),
        s('pub', 'syntax.keyword'),
        s(' ', 'fg.primary'),
        s('name', 'syntax.property'),
        s(': ', 'syntax.punctuation'),
        s('&', 'syntax.operator'),
        s("'a", 'syntax.label'),
        s(' ', 'fg.primary'),
        s('str', 'syntax.type'),
        s(',', 'syntax.punctuation'),
      ],
    },
    {
      num: 6,
      indent: 1,
      diff: 'mod',
      spans: [
        s('    ', 'fg.muted', ['whitespace']),
        s('pub', 'syntax.keyword'),
        s(' ', 'fg.primary'),
        s('slots', 'syntax.property'),
        s(': ', 'syntax.punctuation'),
        s('BTreeMap', 'syntax.type'),
        s('<', 'syntax.punctuation'),
        s('String', 'syntax.type'),
        s(', ', 'syntax.punctuation'),
        s('u32', 'syntax.type'),
        s('>,', 'syntax.punctuation'),
      ],
    },
    {
      num: 7,
      spans: [s('}', 'syntax.punctuation', ['matchParen'])],
    },
    {
      num: 8,
      spans: [],
    },
    {
      num: 9,
      spans: [
        s('const', 'syntax.keyword'),
        s(' ', 'fg.primary'),
        s('MAX_CONTRAST', 'syntax.constant'),
        s(': ', 'syntax.punctuation'),
        s('f64', 'syntax.type'),
        s(' = ', 'syntax.operator'),
        s('21.0', 'syntax.number'),
        s(';', 'syntax.punctuation'),
        s('  // WCAG ceiling', 'syntax.comment'),
      ],
    },
    {
      num: 10,
      active: true,
      diagSign: 'warning',
      spans: [
        s('pub fn', 'syntax.keyword'),
        s(' ', 'fg.primary'),
        s('compile', 'syntax.function'),
        s('(', 'syntax.punctuation'),
        s('&self', 'syntax.variableBuiltin'),
        s(', ', 'syntax.punctuation'),
        s('strict', 'syntax.parameter'),
        s(': ', 'syntax.punctuation'),
        s('bool', 'syntax.type'),
        s(') -> ', 'syntax.operator'),
        s('Result', 'syntax.type'),
        s('<', 'syntax.punctuation'),
        s('usize', 'syntax.type'),
        s(', ', 'syntax.punctuation'),
        s('Error', 'syntax.type'),
        s('> {', 'syntax.punctuation'),
      ],
    },
    {
      num: 11,
      indent: 1,
      spans: [
        s('    ', 'fg.muted', ['whitespace']),
        s('let', 'syntax.keyword'),
        s(' ', 'fg.primary'),
        s('unused_flag', 'syntax.variable', ['unnecessary']),
        s(' = ', 'syntax.operator'),
        s('true', 'syntax.boolean'),
        s(';', 'syntax.punctuation'),
        s('  : bool', 'virtual.inlayHint', ['inlayHint']),
      ],
    },
    {
      num: 12,
      indent: 1,
      spans: [
        s('    ', 'fg.muted', ['whitespace']),
        s('let', 'syntax.keyword'),
        s(' ', 'fg.primary'),
        s('msg', 'syntax.variable'),
        s(' = ', 'syntax.operator'),
        s('format!', 'syntax.functionMacro'),
        s('(', 'syntax.punctuation'),
        s('"theme: ', 'syntax.string'),
        s('{}', 'syntax.punctuationSpecial'),
        s('\\n', 'syntax.stringEscape'),
        s('"', 'syntax.string'),
        s(', ', 'syntax.punctuation'),
        s('self', 'syntax.variableBuiltin'),
        s('.', 'syntax.punctuation'),
        s('name', 'syntax.property'),
        s(');', 'syntax.punctuation'),
      ],
    },
    {
      num: 13,
      indent: 1,
      diagSign: 'warning',
      eolDiag: { severity: 'warning', message: 'deprecated: use compile_v2' },
      spans: [
        s('    ', 'fg.muted', ['whitespace']),
        s('if', 'syntax.keywordControl'),
        s(' ', 'fg.primary'),
        s('strict', 'syntax.variable', ['search']),
        s(' && ', 'syntax.operator'),
        s('self', 'syntax.variableBuiltin'),
        s('.', 'syntax.punctuation'),
        s('slots', 'syntax.property'),
        s('.', 'syntax.punctuation'),
        s('len', 'syntax.functionBuiltin'),
        s('() > ', 'syntax.operator'),
        s('0', 'syntax.number'),
        s(' {', 'syntax.punctuation'),
      ],
    },
    {
      num: 14,
      indent: 2,
      spans: [
        s('        ', 'fg.muted', ['whitespace']),
        s('let', 'syntax.keyword'),
        s(' ', 'fg.primary'),
        s('token', 'syntax.variable', ['selection']),
        s(' = ', 'syntax.operator'),
        s('self.legacy_key', 'status.deprecated', ['deprecated']),
        s('(', 'syntax.punctuation'),
        s('msg', 'syntax.variable', ['cursor']),
        s(')', 'syntax.punctuation'),
        s('?;', 'syntax.operator'),
      ],
    },
    {
      num: 15,
      indent: 2,
      diagSign: 'error',
      eolDiag: { severity: 'error', message: 'expected `usize`, found `()`' },
      spans: [
        s('        ', 'fg.muted', ['whitespace']),
        s('return', 'syntax.keywordControl'),
        s(' ', 'fg.primary'),
        s('Ok', 'syntax.constructor'),
        s('(', 'syntax.punctuation'),
        s('missing_id', 'syntax.variable', ['diagError']),
        s(');', 'syntax.punctuation'),
      ],
    },
    {
      num: 16,
      indent: 1,
      spans: [
        s('    ', 'fg.muted', ['whitespace']),
        s('}', 'syntax.punctuation'),
      ],
    },
    {
      num: 17,
      indent: 1,
      diff: 'del',
      spans: [
        s('    ', 'fg.muted', ['whitespace']),
        s('Err', 'syntax.constructor'),
        s('(', 'syntax.punctuation'),
        s('Error::empty', 'syntax.function', ['spellBad']),
        s('())', 'syntax.punctuation'),
        s(' // TODO: verify fallback', 'syntax.comment'),
      ],
    },
    {
      num: 18,
      spans: [s('}', 'syntax.punctuation')],
    },
  ],
};

export const TS_SAMPLE: CodeSample = {
  id: 'typescript',
  label: 'TypeScript',
  filename: 'src/export.tsx',
  language: 'tsx',
  lines: [
    {
      num: 1,
      spans: [s('/** Export a unified theme as Zed v0.2.0 JSON. */', 'syntax.commentDoc')],
    },
    {
      num: 2,
      spans: [
        s('import', 'syntax.keywordImport'),
        s(' { ', 'syntax.punctuation'),
        s('z', 'syntax.variable'),
        s(' } ', 'syntax.punctuation'),
        s('from', 'syntax.keywordImport'),
        s(" 'zod'", 'syntax.string'),
        s(';', 'syntax.punctuation'),
      ],
    },
    {
      num: 3,
      spans: [],
    },
    {
      num: 4,
      spans: [
        s('export const', 'syntax.keyword'),
        s(' ', 'fg.primary'),
        s('HEX_PATTERN', 'syntax.constant'),
        s(' = ', 'syntax.operator'),
        s('/^#[0-9a-f]{6,8}$/i', 'syntax.stringRegex'),
        s(';', 'syntax.punctuation'),
      ],
    },
    {
      num: 5,
      active: true,
      diff: 'mod',
      spans: [
        s('export function', 'syntax.keyword'),
        s(' ', 'fg.primary'),
        s('TokenBadge', 'syntax.function'),
        s('({ ', 'syntax.punctuation', ['matchParen']),
        s('name', 'syntax.parameter'),
        s(', ', 'syntax.punctuation'),
        s('active', 'syntax.parameter'),
        s(' = ', 'syntax.operator'),
        s('false', 'syntax.boolean'),
        s(' }: ', 'syntax.punctuation'),
        s('BadgeProps', 'syntax.type'),
        s(') {', 'syntax.punctuation'),
      ],
    },
    {
      num: 6,
      indent: 1,
      spans: [
        s('  const', 'syntax.keyword'),
        s(' ', 'fg.primary'),
        s('label', 'syntax.variable'),
        s(' = ', 'syntax.operator'),
        s('`scope:', 'syntax.string'),
        s('${', 'syntax.punctuationSpecial'),
        s('name', 'syntax.variable', ['cursor']),
        s('}', 'syntax.punctuationSpecial'),
        s('`', 'syntax.string'),
        s(';', 'syntax.punctuation'),
      ],
    },
    {
      num: 7,
      indent: 1,
      diagSign: 'info',
      eolDiag: { severity: 'info', message: 'memoized render path' },
      spans: [
        s('  if', 'syntax.keywordControl'),
        s(' (!', 'syntax.operator'),
        s('HEX_PATTERN', 'syntax.constant', ['search']),
        s('.', 'syntax.punctuation'),
        s('test', 'syntax.functionBuiltin'),
        s('(', 'syntax.punctuation'),
        s('label', 'syntax.variable', ['selection']),
        s(')) ', 'syntax.punctuation'),
        s('return null', 'syntax.keywordControl'),
        s(';', 'syntax.punctuation'),
      ],
    },
    {
      num: 8,
      indent: 1,
      spans: [
        s('  return', 'syntax.keywordControl'),
        s(' (', 'syntax.punctuation'),
      ],
    },
    {
      num: 9,
      indent: 2,
      spans: [
        s('    <', 'syntax.punctuation'),
        s('span', 'syntax.tag'),
        s(' ', 'fg.primary'),
        s('data-active', 'syntax.attribute'),
        s('={', 'syntax.punctuation'),
        s('active', 'syntax.variable'),
        s('} ', 'syntax.punctuation'),
        s('className', 'syntax.attribute'),
        s('=', 'syntax.operator'),
        s('"badge"', 'syntax.string'),
        s('>', 'syntax.punctuation'),
      ],
    },
    {
      num: 10,
      indent: 3,
      spans: [
        s('      {', 'syntax.punctuation'),
        s('label', 'syntax.variable'),
        s('}', 'syntax.punctuation'),
        s('  // rendered', 'syntax.comment'),
      ],
    },
    {
      num: 11,
      indent: 2,
      spans: [
        s('    </', 'syntax.punctuation'),
        s('span', 'syntax.tag'),
        s('>', 'syntax.punctuation'),
      ],
    },
    {
      num: 12,
      indent: 1,
      spans: [s('  );', 'syntax.punctuation')],
    },
    {
      num: 13,
      spans: [s('}', 'syntax.punctuation')],
    },
  ],
};

export const PYTHON_SAMPLE: CodeSample = {
  id: 'python',
  label: 'Python',
  filename: 'quantize.py',
  language: 'python',
  lines: [
    {
      num: 1,
      spans: [
        s('from', 'syntax.keywordImport'),
        s(' ', 'fg.primary'),
        s('dataclasses', 'syntax.namespace'),
        s(' ', 'fg.primary'),
        s('import', 'syntax.keywordImport'),
        s(' ', 'fg.primary'),
        s('dataclass', 'syntax.type'),
      ],
    },
    {
      num: 2,
      spans: [],
    },
    {
      num: 3,
      spans: [s('@dataclass', 'syntax.attribute')],
    },
    {
      num: 4,
      spans: [
        s('class', 'syntax.keyword'),
        s(' ', 'fg.primary'),
        s('ColorSlot', 'syntax.type'),
        s(':', 'syntax.punctuation'),
      ],
    },
    {
      num: 5,
      indent: 1,
      spans: [
        s('    """Represents one quantized xterm-256 entry."""', 'syntax.commentDoc'),
      ],
    },
    {
      num: 6,
      indent: 1,
      spans: [
        s('    hex', 'syntax.property'),
        s(': ', 'syntax.punctuation'),
        s('str', 'syntax.type'),
      ],
    },
    {
      num: 7,
      indent: 1,
      active: true,
      spans: [
        s('    index', 'syntax.property'),
        s(': ', 'syntax.punctuation'),
        s('int', 'syntax.type'),
        s(' = ', 'syntax.operator'),
        s('244', 'syntax.number'),
        s('  # safe neutral', 'syntax.comment'),
      ],
    },
    {
      num: 8,
      spans: [],
    },
    {
      num: 9,
      diff: 'add',
      spans: [
        s('def', 'syntax.keyword'),
        s(' ', 'fg.primary'),
        s('contrast', 'syntax.function'),
        s('(', 'syntax.punctuation'),
        s('fg', 'syntax.parameter'),
        s(', ', 'syntax.punctuation'),
        s('bg', 'syntax.parameter'),
        s(', ', 'syntax.punctuation'),
        s('aa', 'syntax.parameter'),
        s('=', 'syntax.operator'),
        s('True', 'syntax.boolean'),
        s('):', 'syntax.punctuation'),
      ],
    },
    {
      num: 10,
      indent: 1,
      diagSign: 'hint',
      spans: [
        s('    if', 'syntax.keywordControl'),
        s(' ', 'fg.primary'),
        s('len', 'syntax.functionBuiltin'),
        s('(', 'syntax.punctuation'),
        s('fg', 'syntax.variable', ['cursor']),
        s(') != ', 'syntax.operator'),
        s('7', 'syntax.number'),
        s(':', 'syntax.punctuation'),
      ],
    },
    {
      num: 11,
      indent: 2,
      spans: [
        s('        raise', 'syntax.keywordControl'),
        s(' ', 'fg.primary'),
        s('ValueError', 'syntax.constructor'),
        s('(', 'syntax.punctuation'),
        s('f"invalid: ', 'syntax.string'),
        s('{fg}', 'syntax.punctuationSpecial'),
        s('\\n', 'syntax.stringEscape'),
        s('"', 'syntax.string'),
        s(')', 'syntax.punctuation'),
      ],
    },
    {
      num: 12,
      indent: 1,
      spans: [
        s('    return', 'syntax.keywordControl'),
        s(' ', 'fg.primary'),
        s('4.5', 'syntax.number', ['selection']),
        s(' ', 'fg.primary'),
        s('if', 'syntax.keywordControl'),
        s(' ', 'fg.primary'),
        s('aa', 'syntax.variable'),
        s(' ', 'fg.primary'),
        s('else', 'syntax.keywordControl'),
        s(' ', 'fg.primary'),
        s('3.0', 'syntax.number'),
      ],
    },
  ],
};

export const MARKDOWN_SAMPLE: CodeSample = {
  id: 'markdown',
  label: 'Markdown',
  filename: 'THEME.md',
  language: 'markdown',
  lines: [
    {
      num: 1,
      spans: [s('# boring-themes Design Notes', 'markup.heading')],
    },
    {
      num: 2,
      spans: [],
    },
    {
      num: 3,
      active: true,
      spans: [
        s('One canonical palette compiled for ', 'fg.primary'),
        s('every', 'markup.italic'),
        s(' ', 'fg.primary'),
        s('editor', 'markup.bold', ['cursor']),
        s('.', 'fg.primary'),
      ],
    },
    {
      num: 4,
      spans: [],
    },
    {
      num: 5,
      spans: [s('## Included Targets', 'markup.heading')],
    },
    {
      num: 6,
      spans: [
        s('- ', 'markup.list'),
        s('Helix', 'markup.bold'),
        s(' — ', 'fg.muted'),
        s('~/.config/helix/themes/', 'markup.raw'),
      ],
    },
    {
      num: 7,
      spans: [
        s('- ', 'markup.list'),
        s('Zed', 'markup.bold'),
        s(' — ', 'fg.muted'),
        s('v0.2.0.json', 'markup.raw'),
      ],
    },
    {
      num: 8,
      spans: [
        s('- ', 'markup.list'),
        s('Vim 9', 'markup.bold'),
        s(' — ', 'fg.muted'),
        s('termguicolors + xterm-256', 'markup.raw'),
      ],
    },
    {
      num: 9,
      spans: [],
    },
    {
      num: 10,
      spans: [s('> Intentional contrast beats neon defaults.', 'markup.quote')],
    },
    {
      num: 11,
      spans: [],
    },
    {
      num: 12,
      spans: [
        s('Docs: ', 'fg.primary'),
        s('[Helix Themes]', 'markup.linkText'),
        s('(', 'syntax.punctuation'),
        s('https://docs.helix-editor.com/themes.html', 'markup.linkUrl'),
        s(')', 'syntax.punctuation'),
      ],
    },
  ],
};

export const SAMPLES: CodeSample[] = [
  RUST_SAMPLE,
  TS_SAMPLE,
  PYTHON_SAMPLE,
  MARKDOWN_SAMPLE,
];
