import type { CodeSample, SampleId, SampleLine, Span } from './codeSamples';

export interface CursorPosition {
  line: number;
  column: number;
}

type CodeLang = Exclude<SampleId, 'markdown'>;

interface ScanState {
  blockComment: { doc: boolean } | null;
  tripleQuote: string | null;
  markdownFence: string | null;
}

const pushSpan = (spans: Span[], text: string, token: string, flags?: Span['flags']) => {
  if (!text) return;
  const last = spans[spans.length - 1];
  if (last && !flags && !last.flags && last.token === token) {
    last.text += text;
    return;
  }
  spans.push(flags ? { text, token, flags } : { text, token });
};

export function sampleSource(sample: CodeSample): string {
  return sample.lines
    .map((line) =>
      line.spans
        .filter((span) => !span.flags?.includes('inlayHint') && !span.flags?.includes('ghost'))
        .map((span) => span.text)
        .join(''),
    )
    .join('\n');
}

export function defaultCursorOffset(sample: CodeSample): number {
  let offset = 0;
  for (const line of sample.lines) {
    const visible = line.spans.filter(
      (span) => !span.flags?.includes('inlayHint') && !span.flags?.includes('ghost'),
    );
    const cursorIndex = visible.findIndex((span) => span.flags?.includes('cursor'));
    if (cursorIndex !== -1) {
      let column = 0;
      for (let i = 0; i < cursorIndex; i += 1) column += visible[i].text.length;
      return offset + column;
    }
    offset += visible.reduce((sum, span) => sum + span.text.length, 0) + 1;
  }
  return 0;
}

export function cursorFromOffset(source: string, offset: number): CursorPosition {
  const clamped = Math.max(0, Math.min(offset, source.length));
  const before = source.slice(0, clamped);
  const parts = before.split('\n');
  return { line: parts.length, column: parts[parts.length - 1].length };
}

function indentFor(text: string, sampleId: SampleId): number {
  const leading = /^[ \t]*/.exec(text)?.[0] ?? '';
  if (!leading) return 0;
  const step = sampleId === 'rust' || sampleId === 'python' ? 4 : 2;
  let columns = 0;
  for (const ch of leading) columns += ch === '\t' ? step : 1;
  return Math.max(1, Math.round(columns / step));
}

export function tokenizeSource(sampleId: SampleId, source: string): SampleLine[] {
  const normalized = source.replace(/\r\n?/g, '\n');
  const state: ScanState = { blockComment: null, tripleQuote: null, markdownFence: null };
  return normalized.split('\n').map((text, index) => {
    const spans =
      sampleId === 'markdown'
        ? tokenizeMarkdownLine(text, state)
        : tokenizeCodeLine(text, sampleId, state);
    const line: SampleLine = { num: index + 1, spans };
    const indent = indentFor(text, sampleId);
    if (indent > 0) line.indent = indent;
    return line;
  });
}

export function applyCursor(lines: SampleLine[], position: CursorPosition | null): SampleLine[] {
  if (!position) return lines;
  const targetIndex = Math.max(0, Math.min(position.line - 1, lines.length - 1));
  return lines.map((line, index) => {
    if (index !== targetIndex) {
      return line.active ? { ...line, active: undefined } : line;
    }

    const plainSpans = line.spans.map((span) => {
      if (!span.flags?.some((flag) => flag === 'cursor' || flag === 'selection')) return span;
      const flags = span.flags.filter((flag) => flag !== 'cursor' && flag !== 'selection');
      return flags.length > 0 ? { ...span, flags } : { text: span.text, token: span.token };
    });
    const lineLength = plainSpans.reduce((sum, span) => sum + span.text.length, 0);
    const column = Math.max(0, Math.min(position.column, lineLength));
    const nextSpans: Span[] = [];
    let cursorPlaced = false;
    let offset = 0;

    for (const span of plainSpans) {
      const spanStart = offset;
      const spanEnd = offset + span.text.length;
      offset = spanEnd;
      if (cursorPlaced) {
        nextSpans.push(span);
        continue;
      }
      if (column < spanStart || column >= spanEnd) {
        if (column === spanStart && column === spanEnd) {
          // Empty spans don't exist, but keep the guard for safety.
          nextSpans.push(span);
          continue;
        }
        nextSpans.push(span);
        continue;
      }

      const local = column - spanStart;
      if (local > 0) {
        nextSpans.push({ text: span.text.slice(0, local), token: span.token });
      }
      const restFlags = span.flags ? [...span.flags] : [];
      if (!restFlags.includes('cursor')) restFlags.push('cursor');
      nextSpans.push({ text: span.text.slice(local), token: span.token, flags: restFlags });
      cursorPlaced = true;
    }

    if (!cursorPlaced) {
      const eolFlags: Span['flags'] = ['cursor'];
      nextSpans.push({ text: ' ', token: 'fg.primary', flags: eolFlags });
    }

    return { ...line, active: true, spans: nextSpans };
  });
}

/* ── Code lexers ───────────────────────────────────────────────────── */

const RUST_CONTROL = new Set([
  'if',
  'else',
  'match',
  'loop',
  'while',
  'for',
  'return',
  'break',
  'continue',
  'await',
  'yield',
]);
const RUST_IMPORT = new Set(['use', 'mod']);
const RUST_KEYWORDS = new Set([
  'as',
  'async',
  'const',
  'dyn',
  'enum',
  'extern',
  'fn',
  'impl',
  'let',
  'mut',
  'pub',
  'ref',
  'static',
  'struct',
  'trait',
  'type',
  'union',
  'unsafe',
  'where',
  'move',
  'crate',
  'super',
  'box',
  'macro',
  'try',
]);
const RUST_TYPES = new Set([
  'bool',
  'char',
  'str',
  'i8',
  'i16',
  'i32',
  'i64',
  'i128',
  'isize',
  'u8',
  'u16',
  'u32',
  'u64',
  'u128',
  'usize',
  'f32',
  'f64',
  'String',
  'Vec',
  'Option',
  'Result',
  'Box',
  'Rc',
  'Arc',
  'HashMap',
  'BTreeMap',
  'BTreeSet',
  'HashSet',
  'Cow',
  'Cell',
  'RefCell',
  'Mutex',
  'RwLock',
  'Pin',
  'Duration',
  'Path',
  'PathBuf',
  'OsStr',
  'OsString',
  'Ordering',
]);
const RUST_BUILTINS = new Set([
  'len',
  'is_empty',
  'iter',
  'into_iter',
  'next',
  'push',
  'pop',
  'insert',
  'remove',
  'get',
  'get_mut',
  'unwrap',
  'unwrap_or',
  'unwrap_or_default',
  'expect',
  'clone',
  'to_string',
  'as_str',
  'as_ref',
  'map',
  'and_then',
  'collect',
  'filter',
  'fold',
  'format',
  'println',
  'eprintln',
  'print',
  'eprint',
  'vec',
  'panic',
  'assert',
  'assert_eq',
  'assert_ne',
  'dbg',
  'write',
  'writeln',
  'matches',
  'Some',
  'None',
  'Ok',
  'Err',
]);

const TS_CONTROL = new Set([
  'if',
  'else',
  'for',
  'while',
  'do',
  'switch',
  'case',
  'break',
  'continue',
  'return',
  'throw',
  'try',
  'catch',
  'finally',
  'await',
  'yield',
]);
const TS_IMPORT = new Set(['import', 'from']);
const TS_KEYWORDS = new Set([
  'as',
  'async',
  'abstract',
  'class',
  'const',
  'declare',
  'default',
  'delete',
  'enum',
  'export',
  'extends',
  'function',
  'get',
  'implements',
  'in',
  'infer',
  'instanceof',
  'interface',
  'is',
  'keyof',
  'let',
  'module',
  'namespace',
  'new',
  'of',
  'private',
  'protected',
  'public',
  'readonly',
  'satisfies',
  'set',
  'static',
  'super',
  'this',
  'type',
  'typeof',
  'var',
  'void',
]);
const TS_TYPES = new Set([
  'any',
  'bigint',
  'boolean',
  'never',
  'null',
  'number',
  'object',
  'string',
  'symbol',
  'undefined',
  'unknown',
  'Array',
  'Record',
  'Partial',
  'Required',
  'Readonly',
  'Pick',
  'Omit',
  'Promise',
  'Map',
  'Set',
  'Date',
  'RegExp',
  'Error',
  'React',
]);
const TS_BUILTINS = new Set([
  'log',
  'warn',
  'error',
  'test',
  'match',
  'replace',
  'split',
  'join',
  'trim',
  'slice',
  'splice',
  'map',
  'filter',
  'reduce',
  'forEach',
  'find',
  'some',
  'every',
  'push',
  'pop',
  'shift',
  'unshift',
  'includes',
  'indexOf',
  'keys',
  'values',
  'entries',
  'assign',
  'stringify',
  'parse',
  'length',
  'toString',
  'toFixed',
  'requestAnimationFrame',
  'setTimeout',
  'setInterval',
  'clearTimeout',
  'fetch',
]);

const PY_CONTROL = new Set([
  'if',
  'elif',
  'else',
  'for',
  'while',
  'break',
  'continue',
  'return',
  'raise',
  'try',
  'except',
  'finally',
  'with',
  'assert',
  'yield',
  'await',
  'pass',
  'match',
  'case',
]);
const PY_IMPORT = new Set(['import', 'from']);
const PY_KEYWORDS = new Set([
  'and',
  'as',
  'async',
  'class',
  'def',
  'del',
  'global',
  'in',
  'is',
  'lambda',
  'nonlocal',
  'not',
  'or',
]);
const PY_TYPES = new Set([
  'bool',
  'bytes',
  'complex',
  'dict',
  'float',
  'frozenset',
  'int',
  'list',
  'object',
  'set',
  'str',
  'tuple',
  'type',
  'Any',
  'Callable',
  'Dict',
  'Iterable',
  'List',
  'Literal',
  'Optional',
  'Sequence',
  'Set',
  'Tuple',
  'Union',
]);
const PY_BUILTINS = new Set([
  'abs',
  'all',
  'any',
  'ascii',
  'bin',
  'bool',
  'callable',
  'chr',
  'dict',
  'dir',
  'divmod',
  'enumerate',
  'eval',
  'exec',
  'filter',
  'format',
  'frozenset',
  'getattr',
  'hasattr',
  'hash',
  'hex',
  'id',
  'input',
  'int',
  'isinstance',
  'issubclass',
  'iter',
  'len',
  'list',
  'map',
  'max',
  'min',
  'next',
  'object',
  'oct',
  'open',
  'ord',
  'pow',
  'print',
  'range',
  'repr',
  'reversed',
  'round',
  'set',
  'setattr',
  'sorted',
  'str',
  'sum',
  'super',
  'tuple',
  'type',
  'vars',
  'zip',
]);

const MULTI_OPS = [
  '>>>=',
  '<<=',
  '>>=',
  '**=',
  '//=',
  '...',
  '..=',
  '===',
  '!==',
  '>>>',
  '<<',
  '>>',
  '::',
  '->',
  '=>',
  '==',
  '!=',
  '<=',
  '>=',
  '&&',
  '||',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
  '&=',
  '|=',
  '^=',
  '??',
  '?.',
  '**',
  '//',
  '..',
  ':=',
  '++',
  '--',
];
const MULTI_PUNCT = new Set(['::', '..', '...', '?.']);
const OPERATOR_CHARS = new Set(['=', '+', '-', '*', '/', '%', '!', '&', '|', '^', '~', '<', '>', '?']);
const PUNCT_CHARS = new Set(['(', ')', '{', '}', '[', ']', ',', ';', '.', ':', '@', '\\']);

const isDigit = (ch: string | undefined) => !!ch && ch >= '0' && ch <= '9';
const isIdentStart = (ch: string | undefined, lang: CodeLang) =>
  !!ch && (/[A-Za-z_]/.test(ch) || (lang !== 'python' && ch === '$'));
const isIdentPart = (ch: string | undefined, lang: CodeLang) =>
  !!ch && (/[A-Za-z0-9_]/.test(ch) || (lang !== 'python' && ch === '$'));

function nextNonSpace(text: string, from: number): string | null {
  for (let i = from; i < text.length; i += 1) {
    if (!/\s/.test(text[i])) return text[i];
  }
  return null;
}

function readIdentifier(text: string, start: number, lang: CodeLang): number {
  let i = start + 1;
  while (i < text.length && isIdentPart(text[i], lang)) i += 1;
  return i;
}

function numberRegex(lang: CodeLang): RegExp {
  const suffix =
    lang === 'rust'
      ? '(?:[fF](?:32|64)|[iu](?:8|16|32|64|128|size))?'
      : lang === 'python'
        ? '[jJ]?'
        : 'n?';
  const body =
    lang === 'python'
      ? '(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\\d[\\d_]*(?:\\.\\d[\\d_]*)?|\\.\\d[\\d_]*)(?:[eE][+-]?\\d[\\d_]*)?)'
      : '(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\\d[\\d_]*(?:\\.\\d[\\d_]*)?|\\.\\d[\\d_]*)(?:[eE][+-]?\\d[\\d_]*)?)';
  return new RegExp(`^${body}${suffix}`);
}

const NUM_RES: Record<CodeLang, RegExp> = {
  rust: numberRegex('rust'),
  typescript: numberRegex('typescript'),
  python: numberRegex('python'),
};

function pushStringChunk(spans: Span[], text: string, lang: CodeLang) {
  if (!text) return;
  if (lang === 'rust') {
    const parts = text.split(/(\\[nrt0"'\\]|\\x[0-9a-fA-F]{2}|\\u\{[0-9a-fA-F]+\}|\{[^{}]*\})/g);
    for (const part of parts) {
      if (!part) continue;
      if (part.startsWith('\\')) pushSpan(spans, part, 'syntax.stringEscape');
      else if (part.startsWith('{') && part.endsWith('}')) {
        pushSpan(spans, part, 'syntax.punctuationSpecial');
      } else pushSpan(spans, part, 'syntax.string');
    }
    return;
  }
  pushSpan(spans, text, 'syntax.string');
}

function tokenizeInterpolation(spans: Span[], content: string) {
  if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(content)) {
    pushSpan(spans, content, 'syntax.variable');
  } else if (/^\d[\d_]*(?:\.\d[\d_]*)?$/.test(content)) {
    pushSpan(spans, content, 'syntax.number');
  } else {
    pushSpan(spans, content, 'fg.primary');
  }
}

function scanQuoted(
  text: string,
  start: number,
  prefixEnd: number,
  quote: string,
  lang: CodeLang,
  interpolate: boolean,
  spans: Span[],
): number {
  pushSpan(spans, text.slice(start, prefixEnd + 1), 'syntax.string');
  let i = prefixEnd + 1;
  let chunkStart = i;
  while (i < text.length) {
    const ch = text[i];
    const isRaw = lang === 'python' && /[rR]/.test(text.slice(start, prefixEnd));
    if (ch === '\\' && !isRaw) {
      pushSpan(spans, text.slice(chunkStart, i), 'syntax.string');
      let escapeLength = 2;
      if (text[i + 1] === 'u' && text[i + 2] === '{') {
        const closeBrace = text.indexOf('}', i + 3);
        if (closeBrace !== -1) escapeLength = closeBrace + 1 - i;
      }
      const end = Math.min(text.length, i + escapeLength);
      pushSpan(spans, text.slice(i, end), 'syntax.stringEscape');
      i = end;
      chunkStart = i;
      continue;
    }
    if (ch === quote) {
      pushStringChunk(spans, text.slice(chunkStart, i + 1), lang);
      return i + 1;
    }
    if (interpolate && ch === '{') {
      if (lang === 'python' && text[i + 1] === '{') {
        i += 2;
        continue;
      }
      pushStringChunk(spans, text.slice(chunkStart, i), lang);
      const close = text.indexOf('}', i + 1);
      if (close === -1) {
        pushSpan(spans, text.slice(i), 'syntax.string');
        return text.length;
      }
      pushSpan(spans, '{', 'syntax.punctuationSpecial');
      tokenizeInterpolation(spans, text.slice(i + 1, close));
      pushSpan(spans, '}', 'syntax.punctuationSpecial');
      i = close + 1;
      chunkStart = i;
      continue;
    }
    if (lang === 'typescript' && ch === '$' && text[i + 1] === '{') {
      pushSpan(spans, text.slice(chunkStart, i + 2), 'syntax.string');
      const close = text.indexOf('}', i + 2);
      if (close === -1) {
        pushSpan(spans, text.slice(i + 2), 'syntax.string');
        return text.length;
      }
      pushSpan(spans, text.slice(i + 2, close), 'syntax.punctuationSpecial');
      i = close + 1;
      pushSpan(spans, '}', 'syntax.string');
      chunkStart = i;
      continue;
    }
    i += 1;
  }
  pushStringChunk(spans, text.slice(chunkStart), lang);
  return text.length;
}

function scanBlockComment(text: string, start: number, doc: boolean, spans: Span[]): number | null {
  const close = text.indexOf('*/', start + 2);
  if (close === -1) {
    pushSpan(spans, text.slice(start), doc ? 'syntax.commentDoc' : 'syntax.comment');
    return null;
  }
  pushSpan(spans, text.slice(start, close + 2), doc ? 'syntax.commentDoc' : 'syntax.comment');
  return close + 2;
}

function scanRustAttribute(text: string, start: number, spans: Span[]): number {
  let i = start + 1;
  if (text[i] === '!') i += 1;
  let depth = 0;
  let inString = false;
  for (; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (ch === '\\') i += 1;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '[') depth += 1;
    else if (ch === ']') {
      depth -= 1;
      if (depth <= 0) {
        i += 1;
        break;
      }
    }
  }
  pushSpan(spans, text.slice(start, i), 'syntax.attribute');
  return i;
}

function scanJsxTagLine(text: string, start: number, spans: Span[]): number {
  let i = start;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '<' || ch === '/' || ch === '>') {
      pushSpan(spans, ch, 'syntax.punctuation');
      i += 1;
      if (ch === '>') break;
      continue;
    }
    if (/\s/.test(ch)) {
      let j = i + 1;
      while (j < text.length && /\s/.test(text[j])) j += 1;
      pushSpan(spans, text.slice(i, j), 'fg.primary');
      i = j;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const end = scanQuoted(text, i, i, ch, 'typescript', false, spans);
      i = end;
      continue;
    }
    if (ch === '{') {
      pushSpan(spans, '{', 'syntax.punctuation');
      let depth = 1;
      let j = i + 1;
      let quote: string | null = null;
      while (j < text.length && depth > 0) {
        const c = text[j];
        if (quote) {
          if (c === '\\') j += 2;
          else {
            if (c === quote) quote = null;
            j += 1;
          }
          continue;
        }
        if (c === '"' || c === "'" || c === '`') {
          quote = c;
          j += 1;
        } else if (c === '{') {
          depth += 1;
          j += 1;
        } else if (c === '}') {
          depth -= 1;
          if (depth === 0) break;
          j += 1;
        } else j += 1;
      }
      const inner = text.slice(i + 1, j);
      if (/^[A-Za-z_$][\w$]*$/.test(inner)) pushSpan(spans, inner, 'syntax.variable');
      else pushSpan(spans, inner, 'fg.primary');
      if (j < text.length && text[j] === '}') {
        pushSpan(spans, '}', 'syntax.punctuation');
        i = j + 1;
      } else {
        i = j;
      }
      continue;
    }
    if (isIdentStart(ch, 'typescript')) {
      let j = readIdentifier(text, i, 'typescript');
      while (j < text.length && /[-:.]/.test(text[j]) && isIdentStart(text[j + 1], 'typescript')) {
        j = readIdentifier(text, j + 1, 'typescript');
      }
      if (j < text.length && text[j] === '-') {
        while (j < text.length && /[-:\w]/.test(text[j])) j += 1;
      }
      const word = text.slice(i, j);
      const next = nextNonSpace(text, j);
      const isTagName = spans.every((span) => span.token !== 'syntax.tag') && !spans.some((span) => span.token === 'syntax.attribute');
      if (isTagName) pushSpan(spans, word, 'syntax.tag');
      else if (next === '=') pushSpan(spans, word, 'syntax.attribute');
      else pushSpan(spans, word, 'syntax.attribute');
      i = j;
      continue;
    }
    pushSpan(spans, ch, 'syntax.punctuation');
    i += 1;
  }
  return i;
}

function tokenizeCodeLine(text: string, lang: CodeLang, state: ScanState): Span[] {
  const spans: Span[] = [];
  const leading = /^[ \t]*/.exec(text)?.[0] ?? '';
  if (leading) pushSpan(spans, leading, 'fg.muted', ['whitespace']);
  let i = leading.length;

  let prevWord: string | null = null;
  let prevToken = '';
  let expectingName: 'function' | 'type' | null = null;
  let pendingParams = false;
  let paramDepth = 0;
  const inUseStmt = lang === 'rust' && /^(?:pub(?:\([^)]*\))?\s+)?use\b/.test(text.slice(leading.length));

  const classifyWord = (word: string): string => {
    const next = nextNonSpace(text, i);
    if (!word) return 'fg.primary';

    if (lang === 'rust') {
      if (expectingName === 'function') return 'syntax.function';
      if (expectingName === 'type') return 'syntax.type';
      if (word === 'true' || word === 'false') return 'syntax.boolean';
      if (word === 'self') return 'syntax.variableBuiltin';
      if (word === 'Self') return 'syntax.type';
      if (RUST_CONTROL.has(word)) return 'syntax.keywordControl';
      if (RUST_IMPORT.has(word)) return 'syntax.keywordImport';
      if (RUST_KEYWORDS.has(word)) return 'syntax.keyword';
      if (RUST_TYPES.has(word)) return 'syntax.type';
      if (/^[A-Z][A-Z0-9_]+$/.test(word) && word.length > 1) return 'syntax.constant';
      if (/^[A-Z]/.test(word)) return 'syntax.type';
      if (inUseStmt) return 'syntax.namespace';
      if (prevToken === '.' || prevToken === '::') return next === '(' ? 'syntax.functionBuiltin' : 'syntax.property';
      if (next === '(') return RUST_BUILTINS.has(word) ? 'syntax.functionBuiltin' : 'syntax.function';
      if (
        paramDepth > 0 &&
        (next === ':' || next === ',') &&
        (prevToken === '(' || prevToken === ',' || prevToken === '{' || prevToken === '...')
      ) {
        return 'syntax.parameter';
      }
      if (RUST_BUILTINS.has(word)) return 'syntax.functionBuiltin';
      return 'syntax.variable';
    }

    if (lang === 'typescript') {
      if (expectingName === 'function') return 'syntax.function';
      if (expectingName === 'type') return 'syntax.type';
      if (word === 'true' || word === 'false') return 'syntax.boolean';
      if (word === 'null' || word === 'undefined') return 'syntax.constant';
      if (TS_CONTROL.has(word)) return 'syntax.keywordControl';
      if (TS_IMPORT.has(word)) return 'syntax.keywordImport';
      if (TS_KEYWORDS.has(word)) return 'syntax.keyword';
      if (TS_TYPES.has(word)) return 'syntax.type';
      if (prevToken === '.' || prevToken === '?.') {
        return next === '(' ? (TS_BUILTINS.has(word) ? 'syntax.functionBuiltin' : 'syntax.function') : 'syntax.property';
      }
      if (next === '(') {
        if (/^[A-Z]/.test(word)) return 'syntax.constructor';
        if (TS_BUILTINS.has(word)) return 'syntax.functionBuiltin';
        return 'syntax.function';
      }
      if (
        paramDepth > 0 &&
        (next === ':' || next === ',' || next === '=' || next === ')' || next === '?') &&
        (prevToken === '(' || prevToken === ',' || prevToken === '{' || prevToken === '...')
      ) {
        return 'syntax.parameter';
      }
      if (/^[A-Z][A-Z0-9_]+$/.test(word) && word.length > 1) return 'syntax.constant';
      if (/^[A-Z]/.test(word)) return 'syntax.type';
      return 'syntax.variable';
    }

    if (expectingName === 'function') return 'syntax.function';
    if (expectingName === 'type') return 'syntax.type';
    if (word === 'True' || word === 'False') return 'syntax.boolean';
    if (word === 'None') return 'syntax.constant';
    if (PY_CONTROL.has(word)) return 'syntax.keywordControl';
    if (PY_IMPORT.has(word)) return 'syntax.keywordImport';
    if (PY_KEYWORDS.has(word)) return 'syntax.keyword';
    if (PY_TYPES.has(word)) return 'syntax.type';
    if (prevToken === '.') {
      return next === '(' ? (PY_BUILTINS.has(word) ? 'syntax.functionBuiltin' : 'syntax.function') : 'syntax.property';
    }
    if (next === '(') {
      if (/^[A-Z]/.test(word)) return 'syntax.constructor';
      if (PY_BUILTINS.has(word)) return 'syntax.functionBuiltin';
      return 'syntax.function';
    }
    if (
      paramDepth > 0 &&
      (next === ':' || next === ',' || next === '=' || next === ')') &&
      (prevToken === '(' || prevToken === ',' || prevToken === '{' || prevToken === '...')
    ) {
      return 'syntax.parameter';
    }
    if (next === ':' && !/^[0-9]/.test(word)) return 'syntax.property';
    if (/^[A-Z][A-Za-z0-9_]*$/.test(word)) return 'syntax.type';
    return 'syntax.variable';
  };

  while (i < text.length) {
    if (state.blockComment) {
      const next = scanBlockComment(text, i, state.blockComment.doc, spans);
      if (next === null) {
        i = text.length;
        break;
      }
      state.blockComment = null;
      i = next;
      continue;
    }

    const ch = text[i];
    const two = text.slice(i, i + 2);

    if (lang === 'python') {
      if (state.tripleQuote) {
        const close = text.indexOf(state.tripleQuote, i);
        if (close === -1) {
          pushSpan(spans, text.slice(i), 'syntax.commentDoc');
          i = text.length;
          break;
        }
        pushSpan(spans, text.slice(i, close + 3), 'syntax.commentDoc');
        state.tripleQuote = null;
        i = close + 3;
        continue;
      }
      const triple = /^(?:[rRbBuUfF]{0,2})("""|''')/.exec(text.slice(i));
      if (triple) {
        const quote = triple[1];
        const quoteStart = i + triple[0].length - 3;
        const close = text.indexOf(quote, quoteStart + 3);
        if (close === -1) {
          pushSpan(spans, text.slice(i), 'syntax.commentDoc');
          state.tripleQuote = quote;
          i = text.length;
          break;
        }
        pushSpan(spans, text.slice(i, close + 3), 'syntax.commentDoc');
        i = close + 3;
        continue;
      }
    }

    if (ch === '#' && lang !== 'python') {
      if (lang === 'rust' && (text[i + 1] === '[' || (text[i + 1] === '!' && text[i + 2] === '['))) {
        i = scanRustAttribute(text, i, spans);
        prevToken = ']';
        prevWord = null;
        continue;
      }
    }

    if (lang === 'python' && ch === '#') {
      const doc = text[i + 1] === '!' && i === 0;
      pushSpan(spans, text.slice(i), doc ? 'syntax.commentDoc' : 'syntax.comment');
      break;
    }
    if (lang !== 'python' && two === '//') {
      const doc = text[i + 2] === '/' || text[i + 2] === '!';
      pushSpan(spans, text.slice(i), doc ? 'syntax.commentDoc' : 'syntax.comment');
      break;
    }
    if (lang !== 'python' && two === '/*') {
      const doc = text[i + 2] === '*' || text[i + 2] === '!';
      const next = scanBlockComment(text, i, doc, spans);
      if (next === null) {
        state.blockComment = { doc };
        i = text.length;
        break;
      }
      i = next;
      prevToken = '/';
      prevWord = null;
      continue;
    }

    if (lang === 'typescript' && ch === '<') {
      const rest = text.slice(i);
      if (/^<\/?[A-Za-z][\w.-]*(?:\s|>|\/)/.test(rest)) {
        i = scanJsxTagLine(text, i, spans);
        prevToken = '>';
        prevWord = null;
        continue;
      }
    }

    if (/\s/.test(ch)) {
      let j = i + 1;
      while (j < text.length && /\s/.test(text[j])) j += 1;
      pushSpan(spans, text.slice(i, j), 'fg.primary');
      i = j;
      continue;
    }

    if (lang === 'python' && ch === '@') {
      let j = i + 1;
      while (j < text.length && /[A-Za-z0-9_.[\]]/.test(text[j])) j += 1;
      pushSpan(spans, text.slice(i, j), 'syntax.attribute');
      i = j;
      prevToken = '@';
      prevWord = null;
      continue;
    }

    if (lang === 'rust' && (ch === 'r' || ch === 'b')) {
      const raw = /^(?:br|rb|r)(#*)"/.exec(text.slice(i));
      if (raw) {
        const hashes = raw[1];
        const closeMarker = `"${hashes}`;
        const openEnd = i + raw[0].length;
        const close = text.indexOf(closeMarker, openEnd);
        const end = close === -1 ? text.length : close + closeMarker.length;
        pushSpan(spans, text.slice(i, end), 'syntax.string');
        i = end;
        prevToken = '"';
        prevWord = null;
        continue;
      }
      if (ch === 'b' && text[i + 1] === '"') {
        i = scanQuoted(text, i, i + 1, '"', 'rust', false, spans);
        prevToken = '"';
        prevWord = null;
        continue;
      }
    }

    if (lang === 'python') {
      const pystr = /^(?:[rRbBuUfF]{0,2})("|')/.exec(text.slice(i));
      if (pystr) {
        const prefixEnd = i + pystr[0].length - 1;
        const quote = pystr[1];
        const prefix = text.slice(i, prefixEnd);
        i = scanQuoted(text, i, prefixEnd, quote, 'python', /f/i.test(prefix), spans);
        prevToken = quote;
        prevWord = null;
        continue;
      }
    }

    if (ch === '"' || ch === "'" || (lang === 'typescript' && ch === '`')) {
      if (lang === 'rust' && ch === "'") {
        const charMatch = /^'(?:\\(?:x[0-9a-fA-F]{2}|u\{[0-9a-fA-F]+\}|.)|[^'\\\n])'/.exec(text.slice(i));
        if (charMatch) {
          pushSpan(spans, charMatch[0], 'syntax.string');
          i += charMatch[0].length;
          prevToken = "'";
          prevWord = null;
          continue;
        }
        const lifetime = /^'[A-Za-z_][A-Za-z0-9_]*/.exec(text.slice(i));
        if (lifetime) {
          pushSpan(spans, lifetime[0], 'syntax.label');
          i += lifetime[0].length;
          prevToken = "'";
          prevWord = null;
          continue;
        }
      }
      const quote = ch;
      const interpolate = lang === 'python' && /[fF]/.test(text.slice(Math.max(0, i - 2), i)) && /[fF]/.test(text[i - 1] ?? '');
      if (lang === 'typescript' && ch === '`') {
        pushSpan(spans, '`', 'syntax.string');
        let j = i + 1;
        let chunkStart = j;
        let closed = false;
        while (j < text.length) {
          const c = text[j];
          if (c === '\\') {
            pushSpan(spans, text.slice(chunkStart, j), 'syntax.string');
            pushSpan(spans, text.slice(j, j + 2), 'syntax.stringEscape');
            j += 2;
            chunkStart = j;
            continue;
          }
          if (c === '$' && text[j + 1] === '{') {
            pushSpan(spans, text.slice(chunkStart, j), 'syntax.string');
            pushSpan(spans, '${', 'syntax.punctuationSpecial');
            const close = text.indexOf('}', j + 2);
            if (close === -1) {
              pushSpan(spans, text.slice(j + 2), 'syntax.string');
              j = text.length;
              break;
            }
            tokenizeInterpolation(spans, text.slice(j + 2, close));
            pushSpan(spans, '}', 'syntax.punctuationSpecial');
            j = close + 1;
            chunkStart = j;
            continue;
          }
          if (c === '`') {
            pushSpan(spans, text.slice(chunkStart, j + 1), 'syntax.string');
            j += 1;
            closed = true;
            break;
          }
          j += 1;
        }
        if (!closed) pushSpan(spans, text.slice(chunkStart), 'syntax.string');
        i = j;
        prevToken = '`';
        prevWord = null;
        continue;
      }
      const end = scanQuoted(text, i, i, quote, lang, interpolate, spans);
      i = end;
      prevToken = quote;
      prevWord = null;
      continue;
    }

    if (lang === 'typescript' && ch === '/') {
      const prev = prevToken || (spans.length === 0 ? '' : ' ');
      const regexAllowed =
        prev === '' ||
        prev === '=' ||
        prev === '(' ||
        prev === '[' ||
        prev === '{' ||
        prev === ',' ||
        prev === ':' ||
        prev === ';' ||
        prev === '!' ||
        prev === '&&' ||
        prev === '||' ||
        prev === '?' ||
        prev === '=>' ||
        prevWord === 'return' ||
        prevWord === 'case' ||
        prevWord === 'throw';
      if (regexAllowed) {
        let j = i + 1;
        let inClass = false;
        let closed = false;
        while (j < text.length) {
          const c = text[j];
          if (c === '\\') {
            j += 2;
            continue;
          }
          if (c === '[') inClass = true;
          else if (c === ']') inClass = false;
          else if (c === '/' && !inClass) {
            j += 1;
            while (j < text.length && /[a-z]/i.test(text[j])) j += 1;
            closed = true;
            break;
          }
          j += 1;
        }
        if (closed && j - i > 2) {
          pushSpan(spans, text.slice(i, j), 'syntax.stringRegex');
          i = j;
          prevToken = '/';
          prevWord = null;
          continue;
        }
      }
    }

    if (isDigit(ch) || (ch === '.' && isDigit(text[i + 1]))) {
      const match = NUM_RES[lang].exec(text.slice(i));
      if (match) {
        pushSpan(spans, match[0], 'syntax.number');
        i += match[0].length;
        prevToken = '0';
        prevWord = null;
        continue;
      }
    }

    if (isIdentStart(ch, lang)) {
      const start = i;
      const j = readIdentifier(text, start, lang);
      const word = text.slice(start, j);
      let end = j;

      if (lang === 'rust' && text[j] === '!' && text[j + 1] !== '=') {
        end = j + 1;
        pushSpan(spans, text.slice(start, end), 'syntax.functionMacro');
        i = end;
        prevToken = '!';
        prevWord = word;
        continue;
      }

      i = j;
      const token = classifyWord(word);
      pushSpan(spans, word, token);
      if (expectingName) {
        if (expectingName === 'function') pendingParams = true;
        expectingName = null;
      }
      if (token === 'syntax.keyword' || token === 'syntax.keywordControl' || token === 'syntax.keywordImport' || token === 'syntax.keyword') {
        if (word === 'fn' || word === 'function' || word === 'def') expectingName = 'function';
        else if (
          word === 'struct' ||
          word === 'enum' ||
          word === 'trait' ||
          word === 'union' ||
          word === 'class' ||
          word === 'interface' ||
          word === 'type'
        ) {
          expectingName = 'type';
        }
      }
      if (word === 'return' || word === 'throw' || word === 'case') pendingParams = false;
      prevWord = word;
      prevToken = word;
      continue;
    }

    let matchedOp = '';
    for (const op of MULTI_OPS) {
      if (text.startsWith(op, i)) {
        matchedOp = op;
        break;
      }
    }
    if (matchedOp) {
      const token = MULTI_PUNCT.has(matchedOp)
        ? 'syntax.punctuation'
        : OPERATOR_CHARS.has(matchedOp[0])
          ? 'syntax.operator'
          : 'syntax.punctuation';
      pushSpan(spans, matchedOp, token);
      i += matchedOp.length;
      prevToken = matchedOp;
      if (matchedOp === '(') {
        if (pendingParams) {
          paramDepth = 1;
          pendingParams = false;
        } else if (paramDepth > 0) paramDepth += 1;
      } else if (matchedOp === ')') {
        if (paramDepth > 0) paramDepth -= 1;
      }
      continue;
    }

    if (ch === '(') {
      if (pendingParams) {
        paramDepth = 1;
        pendingParams = false;
      } else if (paramDepth > 0) paramDepth += 1;
    } else if (ch === ')') {
      if (paramDepth > 0) paramDepth -= 1;
    } else if (ch === '{' || ch === ';') {
      pendingParams = false;
    }

    if (PUNCT_CHARS.has(ch)) {
      pushSpan(spans, ch, 'syntax.punctuation');
      prevToken = ch;
      if (ch !== '.' && ch !== ':') prevWord = null;
      i += 1;
      continue;
    }
    if (OPERATOR_CHARS.has(ch)) {
      pushSpan(spans, ch, 'syntax.operator');
      prevToken = ch;
      prevWord = null;
      i += 1;
      continue;
    }

    pushSpan(spans, ch, 'fg.primary');
    prevToken = ch;
    prevWord = null;
    i += 1;
  }

  return spans;
}

/* ── Markdown ──────────────────────────────────────────────────────── */

function pushMarkdownInline(spans: Span[], text: string) {
  let i = 0;
  let plain = '';
  const flush = () => {
    pushSpan(spans, plain, 'fg.primary');
    plain = '';
  };

  const findClosing = (marker: string, from: number): number => {
    const idx = text.indexOf(marker, from);
    return idx === -1 ? -1 : idx;
  };

  while (i < text.length) {
    const ch = text[i];
    if (ch === '\\' && i + 1 < text.length) {
      plain += text.slice(i, i + 2);
      i += 2;
      continue;
    }
    if (ch === '`') {
      let tickCount = 1;
      while (text[i + tickCount] === '`') tickCount += 1;
      const marker = '`'.repeat(tickCount);
      const close = text.indexOf(marker, i + tickCount);
      if (close !== -1) {
        flush();
        pushSpan(spans, text.slice(i, close + tickCount), 'markup.raw');
        i = close + tickCount;
        continue;
      }
    }
    if (ch === '!' && text[i + 1] === '[') {
      const close = text.indexOf('](', i + 2);
      if (close !== -1) {
        const end = text.indexOf(')', close + 2);
        if (end !== -1) {
          flush();
          pushSpan(spans, text.slice(i, close + 1), 'markup.linkText');
          pushSpan(spans, '(', 'syntax.punctuation');
          pushSpan(spans, text.slice(close + 2, end), 'markup.linkUrl');
          pushSpan(spans, ')', 'syntax.punctuation');
          i = end + 1;
          continue;
        }
      }
    }
    if (ch === '[') {
      const close = text.indexOf('](', i + 1);
      if (close !== -1) {
        const end = text.indexOf(')', close + 2);
        if (end !== -1) {
          flush();
          pushSpan(spans, text.slice(i, close + 1), 'markup.linkText');
          pushSpan(spans, '(', 'syntax.punctuation');
          pushSpan(spans, text.slice(close + 2, end), 'markup.linkUrl');
          pushSpan(spans, ')', 'syntax.punctuation');
          i = end + 1;
          continue;
        }
      }
    }
    if ((ch === '*' || ch === '_') && text[i + 1] === ch) {
      const marker = ch + ch;
      const close = findClosing(marker, i + 2);
      if (close !== -1) {
        flush();
        pushSpan(spans, text.slice(i, close + 2), 'markup.bold');
        i = close + 2;
        continue;
      }
    }
    if (ch === '~' && text[i + 1] === '~') {
      const close = findClosing('~~', i + 2);
      if (close !== -1) {
        flush();
        pushSpan(spans, text.slice(i, close + 2), 'fg.muted');
        i = close + 2;
        continue;
      }
    }
    if (ch === '*' || (ch === '_' && !/[A-Za-z0-9]/.test(text[i - 1] ?? ''))) {
      const close = findClosing(ch, i + 1);
      if (close !== -1 && close > i + 1) {
        flush();
        pushSpan(spans, text.slice(i, close + 1), 'markup.italic');
        i = close + 1;
        continue;
      }
    }
    if (ch === '<' && /^<https?:\/\/[^>]+>/.test(text.slice(i))) {
      const close = text.indexOf('>', i);
      flush();
      pushSpan(spans, text.slice(i, close + 1), 'markup.linkUrl');
      i = close + 1;
      continue;
    }
    plain += ch;
    i += 1;
  }
  flush();
}

function tokenizeMarkdownLine(text: string, state: ScanState): Span[] {
  const spans: Span[] = [];
  if (text.length === 0) return spans;

  const fence = /^\s*(```+|~~~+)/.exec(text);
  if (state.markdownFence) {
    pushSpan(spans, text, 'markup.raw');
    if (fence && fence[1][0] === state.markdownFence) state.markdownFence = null;
    return spans;
  }
  if (fence) {
    state.markdownFence = fence[1][0];
    pushSpan(spans, text, 'markup.raw');
    return spans;
  }

  const leading = /^[ \t]*/.exec(text)?.[0] ?? '';
  if (leading) pushSpan(spans, leading, 'fg.primary', ['whitespace']);
  let content = text.slice(leading.length);
  if (!content) return spans;

  if (/^#{1,6}(?:\s|$)/.test(content)) {
    pushSpan(spans, text.slice(leading.length), 'markup.heading');
    return spans;
  }
  if (/^>/.test(content)) {
    pushSpan(spans, text.slice(leading.length), 'markup.quote');
    return spans;
  }
  if (/^(?:-{3,}|\*{3,}|_{3,})\s*$/.test(content)) {
    pushSpan(spans, text.slice(leading.length), 'fg.muted');
    return spans;
  }

  const listMatch = /^(?:[-*+]|\d+\.)\s/.exec(content);
  if (listMatch) {
    pushSpan(spans, listMatch[0], 'markup.list');
    content = content.slice(listMatch[0].length);
  }

  pushMarkdownInline(spans, content);
  return spans;
}
