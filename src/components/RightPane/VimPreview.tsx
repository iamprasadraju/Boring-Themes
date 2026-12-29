import { useState } from 'react';
import { mixColors } from '../../core/color';
import { slugify, type CanonicalTheme } from '../../core/schema';
import type { CodeSample } from '../../samples/codeSamples';
import type { CursorPosition } from '../../samples/tokenize';
import { getEditorColor, renderSpan } from './CodeTokens';
import { InPlaceEditor } from './InPlaceEditor';
import { TerminalWindow } from './TerminalWindow';

interface VimPreviewProps {
  theme: CanonicalTheme;
  sample: CodeSample;
  source: string;
  cursor: CursorPosition;
  cursorOffset: number;
  onSourceChange: (source: string, cursorOffset: number) => void;
  onCursorChange: (cursorOffset: number) => void;
  selectedId: string;
  showPopups: boolean;
  showDiagnostics: boolean;
  showWhitespace: boolean;
  inspectMode?: boolean;
  compact?: boolean;
  onInspect: (tokenId: string) => void;
}

type VimMode = 'insert' | 'normal' | 'visual';

export function VimPreview({
  theme,
  sample,
  source,
  cursor,
  cursorOffset,
  onSourceChange,
  onCursorChange,
  selectedId,
  showPopups,
  showDiagnostics,
  showWhitespace,
  inspectMode = false,
  compact = false,
  onInspect,
}: VimPreviewProps) {
  const [vimMode, setVimMode] = useState<VimMode>('insert');

  const c = (id: string) => getEditorColor(theme, 'vim', id, 'color');
  const bg = (id: string) => getEditorColor(theme, 'vim', id, 'bg');
  const sel = (id: string) => (selectedId === id ? 'is-selected' : '');
  const pick = (id: string) => (e: React.MouseEvent) => {
    e.stopPropagation();
    onInspect(id);
  };

  const baseBg = c('bg.base');
  const diffAmt = theme.appearance === 'dark' ? 0.2 : 0.16;
  const slug = slugify(theme.name);
  const cursorLine = sample.lines.find((line) =>
    line.spans.some((span) => span.flags?.includes('cursor')),
  )?.num;
  const diagnostics = sample.lines.flatMap((line) =>
    line.eolDiag
      ? [{ line: line.num, severity: line.eolDiag.severity, message: line.eolDiag.message }]
      : [],
  );
  const lineDigits = Math.max(2, String(sample.lines.length).length);
  const gutterWidth = compact ? 44 : 34 + lineDigits * 9;
  const fileBase = sample.filename.split('/').pop() ?? sample.filename;
  const activeModeToken =
    vimMode === 'insert' ? 'mode.insert' : vimMode === 'visual' ? 'mode.select' : 'mode.normal';

  return (
    <TerminalWindow
      theme={theme}
      editor="vim"
      title={`vim ${sample.filename}`}
      compact={compact}
    >
      {/* Authentic Vim TabLine */}
      <div
        data-inspect="bg.surface"
        onClick={pick('bg.surface')}
        style={{
          display: 'flex',
          alignItems: 'center',
          height: compact ? 19 : 21,
          background: c('bg.surface'),
          color: c('fg.secondary'),
          fontSize: '0.92em',
          lineHeight: 1,
          flexShrink: 0,
          whiteSpace: 'pre',
        }}
      >
        <div
          data-inspect="bg.active"
          onClick={pick('bg.active')}
          className={sel('bg.active')}
          style={{
            display: 'flex',
            alignItems: 'center',
            height: '100%',
            padding: '0 1ch',
            background: c('bg.active'),
            color: c('fg.primary'),
            fontWeight: 700,
          }}
        >
          <span style={{ color: c('diff.modified'), marginRight: '0.6ch' }}>+</span>
          <span>1 {sample.filename}</span>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            height: '100%',
            padding: '0 1ch',
            background: c('bg.surface'),
            color: c('fg.secondary'),
          }}
        >
          2 colors/{slug}.vim
        </div>
        <div style={{ flex: 1, background: c('bg.surface'), height: '100%' }} />
        <span style={{ padding: '0 1ch', color: c('fg.secondary') }}>X</span>
      </div>

      {/* Main Split Window */}
      <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        {/* Left Active Buffer */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            flex: compact ? 1 : 1.6,
            minWidth: 0,
            minHeight: 0,
          }}
        >
          <InPlaceEditor
            variant="vim"
            compact={compact}
            source={source}
            cursorOffset={cursorOffset}
            sampleId={sample.id}
            ariaLabel={`${sample.label} code editor`}
            inspectMode={inspectMode}
            inspectId="bg.base"
            onChange={onSourceChange}
            onCursorChange={onCursorChange}
            highlightPadding="2px 0 0 0"
            inputPadding={`2px 1ch 0 ${gutterWidth}px`}
            fontSize={compact ? 11 : 12.2}
            lineHeight={compact ? 16.06 : 17.812}
            selectionColor={bg('bg.selection')}
            style={{ background: baseBg }}
          >
            {/* ColorColumn at column 80 */}
            <div
              data-inspect="border.activeGuide"
              onClick={pick('border.activeGuide')}
              title={inspectMode ? undefined : 'ColorColumn'}
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: compact ? '84%' : '80ch',
                width: 1,
                background: c('border.activeGuide'),
                opacity: 0.7,
              }}
            />

            {sample.lines.map((line) => {
              const isActive = cursorLine !== undefined ? line.num === cursorLine : Boolean(line.active);
              const rowBg = isActive
                ? c('bg.cursorLine')
                : line.diff === 'add'
                  ? mixColors(baseBg, c('diff.added'), diffAmt)
                  : line.diff === 'del'
                    ? mixColors(baseBg, c('diff.deleted'), diffAmt)
                    : 'transparent';

              return (
                <div
                  key={line.num}
                  className="inplace-code-row"
                  data-inspect={
                    isActive
                      ? 'bg.cursorLine'
                      : line.diff === 'add'
                        ? 'diff.added'
                        : line.diff === 'del'
                          ? 'diff.deleted'
                          : undefined
                  }
                  onClick={
                    isActive
                      ? pick('bg.cursorLine')
                      : line.diff === 'add'
                        ? pick('diff.added')
                        : line.diff === 'del'
                          ? pick('diff.deleted')
                          : undefined
                  }
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    minHeight: '1.46em',
                    background: rowBg,
                    whiteSpace: 'pre',
                    paddingRight: '1ch',
                  }}
                >
                  {/* SignColumn + LineNr */}
                  <div
                    data-inspect="bg.gutter"
                    onClick={pick('bg.gutter')}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      width: gutterWidth,
                      paddingRight: '1ch',
                      flexShrink: 0,
                      background: isActive ? c('bg.cursorLine') : c('bg.gutter'),
                      userSelect: 'none',
                    }}
                  >
                    <span
                      style={{
                        width: '2.2ch',
                        textAlign: 'left',
                        fontSize: '0.88em',
                        fontWeight: 700,
                        color:
                          showDiagnostics && line.diagSign === 'error'
                            ? c('status.error')
                            : showDiagnostics && line.diagSign === 'warning'
                              ? c('status.warning')
                              : line.diff === 'add'
                                ? c('diff.added')
                                : line.diff === 'del'
                                  ? c('diff.deleted')
                                  : 'transparent',
                      }}
                    >
                      {showDiagnostics && line.diagSign === 'error'
                        ? 'E>'
                        : showDiagnostics && line.diagSign === 'warning'
                          ? 'W>'
                          : line.diff === 'add'
                            ? '+'
                            : line.diff === 'del'
                              ? '-'
                              : ' '}
                    </span>
                    <span
                      data-inspect={isActive ? 'fg.lineNrActive' : 'fg.lineNr'}
                      onClick={pick(isActive ? 'fg.lineNrActive' : 'fg.lineNr')}
                      style={{
                        minWidth: `${lineDigits}ch`,
                        textAlign: 'right',
                        color: isActive ? c('fg.lineNrActive') : c('fg.lineNr'),
                        fontWeight: isActive ? 700 : 400,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {line.num}
                    </span>
                  </div>

                  <div style={{ flex: 1 }}>
                    {line.spans.map((sp, i) =>
                      renderSpan(sp, i, {
                        editor: 'vim',
                        theme,
                        selectedId,
                        onInspect,
                        showWhitespace,
                        showDiagnostics,
                        showInlayHints: false,
                        suppressTitle: inspectMode,
                        cursorBg: bg(activeModeToken),
                        cursorFg: c(activeModeToken),
                      }),
                    )}
                  </div>
                </div>
              );
            })}

            {/* Authentic Folded Line */}
            <div
              data-inspect="border.muted"
              onClick={pick('border.muted')}
              style={{
                background: c('border.muted'),
                color: c('fg.secondary'),
                whiteSpace: 'pre',
                overflow: 'hidden',
                lineHeight: '1.46em',
              }}
            >
              +-- 12 lines: impl Display for Palette --------------------------------------------------
            </div>

            {/* Authentic column-0 EndOfBuffer (~) lines */}
            {[1, 2, 3, 4].map((n) => (
              <div
                key={`eob-${n}`}
                data-inspect="fg.muted"
                onClick={pick('fg.muted')}
                style={{
                  color: c('fg.muted'),
                  background: baseBg,
                  lineHeight: '1.46em',
                }}
              >
                ~
              </div>
            ))}

            {/* Sharp terminal Pmenu completion popup (0px radius, no drop shadow) */}
            {showPopups && !compact && (
              <div
                data-inspect="bg.elevated"
                onClick={pick('bg.elevated')}
                style={{
                  position: 'absolute',
                  right: '2ch',
                  bottom: '1.6em',
                  display: 'flex',
                  width: '25ch',
                  background: c('bg.elevated'),
                  fontSize: '0.94em',
                  lineHeight: 1.45,
                  borderRadius: 0,
                }}
              >
                <div style={{ flex: 1 }}>
                  <div
                    data-inspect="bg.selected"
                    onClick={pick('bg.selected')}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '0 1ch',
                      background: c('bg.selected'),
                      color: c('fg.primary'),
                      fontWeight: 700,
                    }}
                  >
                    <span>
                      <span style={{ color: c('search.current') }}>com</span>pile_v2
                    </span>
                    <span style={{ color: c('syntax.function'), fontWeight: 400 }}>f</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 1ch', color: c('fg.primary') }}>
                    <span>
                      <span style={{ color: c('search.match') }}>com</span>posite
                    </span>
                    <span style={{ color: c('syntax.function') }}>f</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 1ch', color: c('fg.secondary') }}>
                    <span>contrast_ratio</span>
                    <span style={{ color: c('syntax.function') }}>f</span>
                  </div>
                </div>
                <div
                  data-inspect="scrollbar.track"
                  onClick={pick('scrollbar.track')}
                  style={{ width: '0.8ch', background: c('scrollbar.track'), position: 'relative' }}
                >
                  <div
                    data-inspect="scrollbar.thumb"
                    onClick={pick('scrollbar.thumb')}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      height: '58%',
                      background: c('scrollbar.thumb'),
                    }}
                  />
                </div>
              </div>
            )}
          </InPlaceEditor>

          {/* Active StatusLine */}
          <div
            data-inspect="bg.surface"
            onClick={pick('bg.surface')}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              height: compact ? 19 : 21,
              padding: '0 1ch',
              background: c('bg.surface'),
              color: c('fg.primary'),
              fontWeight: 700,
              fontSize: '0.92em',
              lineHeight: 1,
              flexShrink: 0,
              whiteSpace: 'pre',
            }}
          >
            <span>{sample.filename} [+]</span>
            <span style={{ fontVariantNumeric: 'tabular-nums' }}>
              {cursor.line},{cursor.column + 1}          Top
            </span>
          </div>
        </div>

        {/* Authentic box-drawing │ VertSplit column + Right Quickfix Split */}
        {!compact && (
          <>
            <div
              data-inspect="border.default"
              onClick={pick('border.default')}
              title={inspectMode ? undefined : 'VertSplit'}
              style={{
                width: '1ch',
                overflow: 'hidden',
                background: baseBg,
                color: c('border.default'),
                lineHeight: '1.46em',
                textAlign: 'center',
                whiteSpace: 'pre',
                userSelect: 'none',
                flexShrink: 0,
              }}
            >
              {Array.from({ length: 60 }, () => '│').join('\n')}
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                flex: 0.85,
                minWidth: 180,
                background: baseBg,
              }}
            >
              <div
                style={{
                  flex: 1,
                  padding: '2px 0 0',
                  fontSize: '0.92em',
                  lineHeight: '1.46em',
                  overflow: 'hidden',
                  whiteSpace: 'pre',
                }}
              >
                {diagnostics.length > 0 ? (
                  diagnostics.map((diag) => (
                    <div
                      key={`${diag.line}-${diag.severity}`}
                      data-inspect={`status.${diag.severity}`}
                      onClick={pick(`status.${diag.severity}`)}
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        paddingRight: '1ch',
                      }}
                    >
                      <span style={{ color: c('syntax.namespace') }}>{fileBase}</span>
                      <span style={{ color: c('fg.muted') }}>|{diag.line} col 5 </span>
                      <span style={{ color: c(`status.${diag.severity}`) }}>{diag.severity}</span>
                      <span style={{ color: c('fg.muted') }}>| </span>
                      <span style={{ color: c('fg.primary') }}>{diag.message}</span>
                    </div>
                  ))
                ) : (
                  <div style={{ color: c('fg.muted'), fontStyle: 'italic' }}>No diagnostics</div>
                )}
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <div key={`qf-eob-${n}`} data-inspect="fg.muted" onClick={pick('fg.muted')} style={{ color: c('fg.muted') }}>
                    ~
                  </div>
                ))}
              </div>
              <div
                data-inspect="bg.chromeDeep"
                onClick={pick('bg.chromeDeep')}
                className={sel('bg.chromeDeep')}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  height: 21,
                  padding: '0 1ch',
                  background: c('bg.chromeDeep'),
                  color: c('fg.muted'),
                  fontSize: '0.92em',
                  lineHeight: 1,
                  whiteSpace: 'pre',
                }}
              >
                <span>[Quickfix List]</span>
                <span>1,1            All</span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Authentic Vim MsgArea / ModeMsg (flat bg.base row, no CSS borderTop) */}
      <div
        data-inspect="bg.base"
        onClick={pick('bg.base')}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: compact ? 18 : 20,
          padding: '0 1ch',
          background: baseBg,
          fontSize: '0.92em',
          lineHeight: 1,
          flexShrink: 0,
          whiteSpace: 'pre',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5ch' }}>
          <button
            type="button"
            title="Cycle Vim mode"
            data-inspect={activeModeToken}
            onClick={(e) => {
              e.stopPropagation();
              setVimMode((m) => (m === 'insert' ? 'normal' : m === 'normal' ? 'visual' : 'insert'));
            }}
            style={{
              color: vimMode === 'normal' ? c('fg.secondary') : c(activeModeToken),
              background: vimMode === 'normal' ? 'transparent' : bg(activeModeToken),
              padding: vimMode === 'normal' ? 0 : '0 0.5ch',
              fontWeight: vimMode === 'normal' ? 400 : 700,
              borderRadius: 0,
            }}
          >
            {vimMode === 'insert'
              ? '-- INSERT --'
              : vimMode === 'visual'
                ? '-- VISUAL --'
                : `:colorscheme ${slug}`}
          </button>
          {vimMode !== 'normal' && (
            <span style={{ color: c('fg.muted') }}>:colorscheme {slug}</span>
          )}
        </div>
        <span style={{ color: c('status.success') }}>&quot;{slug}.vim&quot; written</span>
      </div>
    </TerminalWindow>
  );
}
