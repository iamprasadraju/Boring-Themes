import { describe, expect, it } from 'vitest';
import { TOKEN_MAP } from '../../core/catalog';
import { MARKDOWN_SAMPLE, RUST_SAMPLE, SAMPLES, type SampleLine } from '../codeSamples';
import { applyCursor, cursorFromOffset, sampleSource, tokenizeSource } from '../tokenize';

const lineText = (line: SampleLine) => line.spans.map((span) => span.text).join('');
const sourceText = (lines: SampleLine[]) => lines.map(lineText).join('\n');
const tokens = (lines: SampleLine[]) => lines.flatMap((line) => line.spans.map((span) => span.token));

describe('sampleSource', () => {
  it('reconstructs code without virtual inlay hints or ghost text', () => {
    const rust = sampleSource(RUST_SAMPLE);
    const lines = rust.split('\n');
    expect(lines).toContain('    let unused_flag = true;');
    expect(lines.some((line) => line.trim() === 'let unused_flag = true;  : bool')).toBe(false);
  });
});

describe('tokenizeSource', () => {
  it.each(SAMPLES.map((sample) => [sample.id, sample] as const))(
    'preserves every character of the %s sample',
    (_id, sample) => {
      const source = sampleSource(sample);
      const lines = tokenizeSource(sample.id, source);
      expect(sourceText(lines)).toBe(source);
      expect(lines.map((line) => line.num)).toEqual(source.split('\n').map((_, i) => i + 1));
    },
  );

  it('only emits canonical token ids from the catalog', () => {
    const source = [
      'pub fn main() {',
      '  let value: u32 = 42; // note',
      '  println!("value = {}", value);',
      '}',
      '#[derive(Debug)]',
    ].join('\n');
    for (const token of tokens(tokenizeSource('rust', source))) {
      expect(TOKEN_MAP[token], `unknown token ${token}`).toBeDefined();
    }
    const ts = 'const msg: string = "hi"; // note\nfunction add(a: number, b = 1) { return /ab+c/gi.test(msg); }';
    for (const token of tokens(tokenizeSource('typescript', ts))) {
      expect(TOKEN_MAP[token], `unknown token ${token}`).toBeDefined();
    }
    const py = '@dataclass\nclass Spot:\n    """Doc"""\n    def run(self, x: int = 1):\n        return f"x={x}"\n';
    for (const token of tokens(tokenizeSource('python', py))) {
      expect(TOKEN_MAP[token], `unknown token ${token}`).toBeDefined();
    }
    for (const token of tokens(tokenizeSource('markdown', sampleSource(MARKDOWN_SAMPLE)))) {
      expect(TOKEN_MAP[token], `unknown token ${token}`).toBeDefined();
    }
  });

  it('highlights Rust keywords, functions, types, numbers, comments and macros', () => {
    const lines = tokenizeSource(
      'rust',
      'pub fn main() {\n  let value: u32 = 42; // note\n  println!("value = {}", value);\n}',
    );
    const first = lines[0].spans;
    expect(first.some((span) => span.text === 'pub' && span.token === 'syntax.keyword')).toBe(true);
    expect(first.some((span) => span.text === 'main' && span.token === 'syntax.function')).toBe(true);
    const second = lines[1].spans;
    expect(second.some((span) => span.text === 'u32' && span.token === 'syntax.type')).toBe(true);
    expect(second.some((span) => span.text === '42' && span.token === 'syntax.number')).toBe(true);
    expect(second.some((span) => span.token === 'syntax.comment' && span.text.includes('note'))).toBe(true);
    const third = lines[2].spans;
    expect(third.some((span) => span.text === 'println!' && span.token === 'syntax.functionMacro')).toBe(true);
    expect(third.some((span) => span.text === 'value' && span.token === 'syntax.variable')).toBe(true);
  });

  it('highlights TypeScript parameters, regex literals, strings and JSX-style tags', () => {
    const lines = tokenizeSource(
      'typescript',
      'export function add(a: number, b = 1) { return /ab+c/gi.test(a); }\nconst div = <div className="box">hi</div>;',
    );
    const first = lines[0].spans;
    expect(first.some((span) => span.text === 'add' && span.token === 'syntax.function')).toBe(true);
    expect(first.some((span) => span.text === 'a' && span.token === 'syntax.parameter')).toBe(true);
    expect(first.some((span) => span.text === 'number' && span.token === 'syntax.type')).toBe(true);
    expect(first.some((span) => span.text === '/ab+c/gi' && span.token === 'syntax.stringRegex')).toBe(true);
    const second = lines[1].spans;
    expect(second.some((span) => span.text === 'div' && span.token === 'syntax.tag')).toBe(true);
    expect(second.some((span) => span.text === 'className' && span.token === 'syntax.attribute')).toBe(true);
    expect(second.some((span) => span.text === '"box"' && span.token === 'syntax.string')).toBe(true);
  });

  it('highlights Python decorators, docstrings, functions, parameters and f-strings', () => {
    const lines = tokenizeSource(
      'python',
      '@dataclass\nclass Spot:\n    """A spot."""\n    def run(self, count: int = 1):\n        # real comment\n        return f"count={count}"',
    );
    expect(lines[0].spans[0]).toMatchObject({ text: '@dataclass', token: 'syntax.attribute' });
    expect(lines[1].spans.some((span) => span.text === 'Spot' && span.token === 'syntax.type')).toBe(true);
    expect(lines[2].spans.some((span) => span.token === 'syntax.commentDoc' && span.text === '"""A spot."""')).toBe(true);
    expect(lines[3].spans.some((span) => span.text === 'run' && span.token === 'syntax.function')).toBe(true);
    expect(lines[3].spans.some((span) => span.text === 'count' && span.token === 'syntax.parameter')).toBe(true);
    expect(lines[4].spans.some((span) => span.token === 'syntax.comment')).toBe(true);
    expect(lines[5].spans.some((span) => span.text === '{' && span.token === 'syntax.punctuationSpecial')).toBe(true);
    expect(lines[5].spans.some((span) => span.text === 'count' && span.token === 'syntax.variable')).toBe(true);
    expect(lines[5].spans.some((span) => span.token === 'syntax.comment')).toBe(false);
  });

  it('highlights Markdown headings, emphasis, code, links and lists', () => {
    const lines = tokenizeSource(
      'markdown',
      '# Title\n\n- **bold** and *italic* with `code`\n[docs](https://example.com)\n> quote',
    );
    expect(lines[0].spans[0]).toMatchObject({ text: '# Title', token: 'markup.heading' });
    expect(tokens([lines[2]])).toEqual(expect.arrayContaining(['markup.list', 'markup.bold', 'markup.italic', 'markup.raw']));
    const links = lines[3].spans;
    expect(links.some((span) => span.text === '[docs]' && span.token === 'markup.linkText')).toBe(true);
    expect(links.some((span) => span.text === 'https://example.com' && span.token === 'markup.linkUrl')).toBe(true);
    expect(lines[4].spans[0]).toMatchObject({ token: 'markup.quote' });
  });

  it('handles CRLF input and keeps empty trailing lines', () => {
    const lines = tokenizeSource('typescript', 'const a = 1;\r\n\r\n');
    expect(lines).toHaveLength(3);
    expect(lineText(lines[0])).toBe('const a = 1;');
    expect(lineText(lines[1])).toBe('');
    expect(lineText(lines[2])).toBe('');
  });
});

describe('cursor helpers', () => {
  it('maps offsets to 1-based lines and 0-based columns', () => {
    expect(cursorFromOffset('ab\ncd', 0)).toEqual({ line: 1, column: 0 });
    expect(cursorFromOffset('ab\ncd', 2)).toEqual({ line: 1, column: 2 });
    expect(cursorFromOffset('ab\ncd', 3)).toEqual({ line: 2, column: 0 });
    expect(cursorFromOffset('ab\ncd', 99)).toEqual({ line: 2, column: 2 });
  });

  it('splits a span to mark the cursor character without changing line text', () => {
    const lines = tokenizeSource('rust', 'let alpha = 1;');
    const [line] = applyCursor(lines, { line: 1, column: 5 });
    const cursorSpan = line.spans.find((span) => span.flags?.includes('cursor'));
    expect(cursorSpan).toBeDefined();
    expect(line.active).toBe(true);
    expect(lineText(line)).toBe('let alpha = 1;');
    expect(line.spans.filter((span) => span.flags?.includes('cursor'))).toHaveLength(1);
  });

  it('adds an end-of-line cursor when the caret is after the last character', () => {
    const lines = tokenizeSource('python', '');
    const [line] = applyCursor(lines, { line: 1, column: 0 });
    expect(line.spans.some((span) => span.flags?.includes('cursor'))).toBe(true);
    expect(line.active).toBe(true);
  });
});
