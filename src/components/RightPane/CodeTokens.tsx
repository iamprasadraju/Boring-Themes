import { toHex6 } from '../../core/color';
import { resolveToken, type CanonicalTheme, type EditorId } from '../../core/schema';
import type { Span } from '../../samples/codeSamples';

export interface PreviewRenderOpts {
  editor: EditorId;
  theme: CanonicalTheme;
  selectedId: string;
  onInspect: (tokenId: string) => void;
  showWhitespace?: boolean;
  showInlayHints?: boolean;
  showJumpLabels?: boolean;
  showDiagnostics?: boolean;
  suppressTitle?: boolean;
  cursorBg?: string;
  cursorFg?: string;
}

export function getEditorColor(
  theme: CanonicalTheme,
  editor: EditorId,
  tokenId: string,
  field: 'color' | 'bg' = 'color',
): string {
  const val = resolveToken(theme, tokenId, editor);
  const raw = field === 'bg' ? (val.bg ?? val.color) : val.color;
  if (editor === 'zed') return raw;
  const baseBg = toHex6(resolveToken(theme, 'bg.base', editor).color);
  return toHex6(raw, baseBg);
}

export function renderSpan(span: Span, key: number, opts: PreviewRenderOpts) {
  const {
    editor,
    theme,
    selectedId,
    onInspect,
    showWhitespace = false,
    showInlayHints = true,
    showJumpLabels = false,
    showDiagnostics = true,
    suppressTitle = false,
    cursorBg,
    cursorFg,
  } = opts;

  const flags = span.flags ?? [];
  if (flags.includes('inlayHint') && !showInlayHints) return null;

  const isWhitespace = flags.includes('whitespace');
  const displayText = isWhitespace
    ? showWhitespace
      ? span.text.replace(/ /g, '·')
      : span.text
    : span.text;

  const resolved = resolveToken(theme, span.token, editor);
  const baseBg = toHex6(resolveToken(theme, 'bg.base', editor).color);
  const col = (raw: string) => (editor === 'zed' ? raw : toHex6(raw, baseBg));

  const style: React.CSSProperties = {
    color: col(resolved.color),
    fontWeight: resolved.bold ? 700 : undefined,
    fontStyle: resolved.italic ? 'italic' : undefined,
    opacity: resolved.dim ? 0.55 : undefined,
  };

  const classes: string[] = [];
  if (selectedId === span.token) classes.push('is-selected');

  const decorations: string[] = [];
  if (resolved.strikethrough || flags.includes('deprecated')) decorations.push('line-through');
  if (resolved.underline === 'line') classes.push('ul-line');
  if (resolved.underline === 'curl') classes.push('ul-curl');
  if (resolved.underline === 'dashed') classes.push('ul-dashed');
  if (resolved.underline === 'dotted') classes.push('ul-dotted');
  if (resolved.underline === 'double_line') classes.push('ul-double_line');

  if (flags.includes('unnecessary')) style.opacity = 0.5;
  if (flags.includes('deprecated')) style.textDecoration = 'line-through';

  if (flags.includes('inlayHint')) {
    const ih = resolveToken(theme, 'virtual.inlayHint', editor);
    style.color = col(ih.color);
    style.background = ih.bg ? col(ih.bg) : undefined;
    style.borderRadius = 2;
    style.padding = '0 3px';
    style.fontSize = '0.9em';
  }

  if (flags.includes('matchParen')) {
    const mp = resolveToken(theme, 'cursor.match', editor);
    style.color = col(mp.color);
    style.background = mp.bg ? col(mp.bg) : 'rgba(229,181,103,0.18)';
    style.fontWeight = mp.bold ? 700 : undefined;
    style.borderRadius = editor === 'zed' ? 2 : 0;
  }

  if (flags.includes('selection')) {
    const sel = resolveToken(theme, 'bg.selection', editor);
    style.background = col(sel.color);
  }

  if (flags.includes('search')) {
    const sr = resolveToken(theme, 'search.match', editor);
    style.background = sr.bg ? col(sr.bg) : col(sr.color);
    style.color = col(sr.color);
    style.borderRadius = editor === 'zed' ? 2 : 0;
  }

  if (flags.includes('searchCurrent')) {
    const sr = resolveToken(theme, 'search.current', editor);
    style.background = sr.bg ? col(sr.bg) : col(sr.color);
    style.color = col(sr.color);
    style.fontWeight = 600;
    style.borderRadius = editor === 'zed' ? 2 : 0;
  }

  if (showDiagnostics && flags.includes('diagError')) {
    style.textDecoration = 'underline wavy';
    style.textDecorationColor = col(resolveToken(theme, 'status.error', editor).color);
    style.textUnderlineOffset = '2px';
  }

  if (showDiagnostics && flags.includes('diagWarning')) {
    style.textDecoration = 'underline wavy';
    style.textDecorationColor = col(resolveToken(theme, 'status.warning', editor).color);
    style.textUnderlineOffset = '2px';
  }

  if (showDiagnostics && flags.includes('spellBad') && editor === 'vim') {
    style.textDecoration = 'underline wavy';
    style.textDecorationColor = col(resolveToken(theme, 'status.error', editor).color);
    style.textUnderlineOffset = '2px';
  }

  if (decorations.length > 0 && !style.textDecoration) {
    style.textDecoration = decorations.join(' ');
  }

  const jumpToken = resolveToken(theme, 'virtual.jumpLabel', editor);
  const isCursor = flags.includes('cursor');

  const inspectToken = isCursor
    ? 'cursor.primary'
    : flags.includes('selection')
      ? 'bg.selection'
      : flags.includes('search')
        ? 'search.match'
        : flags.includes('matchParen')
          ? 'cursor.match'
          : flags.includes('inlayHint')
            ? 'virtual.inlayHint'
            : flags.includes('diagError') || flags.includes('spellBad')
              ? 'status.error'
              : flags.includes('diagWarning')
                ? 'status.warning'
                : span.token;

  if (isCursor) {
    const cp = resolveToken(theme, 'cursor.primary', editor);
    if (editor === 'zed') {
      style.position = 'relative';
      style.boxShadow = `inset 1.5px 0 0 ${cursorBg ?? cp.bg ?? cp.color}`;
    } else if (displayText.length > 1) {
      // Real terminal editors (Helix & Vim) render a single-cell block cursor.
      const head = displayText[0];
      const tail = displayText.slice(1);
      const blockStyle: React.CSSProperties = {
        background: cursorBg ?? col(cp.bg ?? '#d8dce3'),
        color: cursorFg ?? col(cp.color),
        borderRadius: 0,
      };
      return (
        <span
          key={key}
          data-inspect={span.token}
          className={classes.join(' ')}
          style={style}
          onClick={(e) => {
            e.stopPropagation();
            onInspect(span.token);
          }}
          title={suppressTitle ? undefined : span.token}
        >
          <span
            data-inspect="cursor.primary"
            className={selectedId === 'cursor.primary' ? 'is-selected' : undefined}
            style={blockStyle}
            onClick={(e) => {
              e.stopPropagation();
              onInspect('cursor.primary');
            }}
            title={suppressTitle ? undefined : 'cursor.primary'}
          >
            {head}
          </span>
          {tail}
        </span>
      );
    } else {
      style.background = cursorBg ?? col(cp.bg ?? '#d8dce3');
      style.color = cursorFg ?? col(cp.color);
      style.borderRadius = 0;
    }
  }

  return (
    <span
      key={key}
      data-inspect={inspectToken}
      className={classes.join(' ')}
      style={style}
      onClick={(e) => {
        e.stopPropagation();
        onInspect(inspectToken);
      }}
      title={suppressTitle ? undefined : inspectToken}
    >
      {showJumpLabels && editor === 'helix' && span.token === 'syntax.function' && (
        <span
          data-inspect="virtual.jumpLabel"
          onClick={(e) => {
            e.stopPropagation();
            onInspect('virtual.jumpLabel');
          }}
          style={{
            background: col(jumpToken.bg ?? jumpToken.color),
            color: col(jumpToken.color),
            fontWeight: 700,
            padding: '0 2px',
            marginRight: 1,
            fontSize: '0.88em',
          }}
        >
          fj
        </span>
      )}
      {displayText}
    </span>
  );
}
