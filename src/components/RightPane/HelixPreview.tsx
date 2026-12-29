import { useState } from 'react';
import { resolveToken, slugify, type CanonicalTheme } from '../../core/schema';
import type { CodeSample } from '../../samples/codeSamples';
import type { CursorPosition } from '../../samples/tokenize';
import { getEditorColor, renderSpan } from './CodeTokens';
import { InPlaceEditor } from './InPlaceEditor';
import { TerminalWindow } from './TerminalWindow';

interface HelixPreviewProps {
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

type HxMode = 'normal' | 'insert' | 'select';

export function HelixPreview({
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
}: HelixPreviewProps) {
  const [mode, setMode] = useState<HxMode>('normal');

  const c = (id: string) => getEditorColor(theme, 'helix', id, 'color');
  const bg = (id: string) => getEditorColor(theme, 'helix', id, 'bg');
  const sel = (id: string) => (selectedId === id ? 'is-selected' : '');

  const modeToken = mode === 'normal' ? 'mode.normal' : mode === 'insert' ? 'mode.insert' : 'mode.select';
  const modeVal = resolveToken(theme, modeToken, 'helix');
  const modeLabel = mode === 'normal' ? 'NOR' : mode === 'insert' ? 'INS' : 'SEL';

  const pick = (id: string) => (e: React.MouseEvent) => {
    e.stopPropagation();
    onInspect(id);
  };

  const slug = slugify(theme.name);
  const cursorLine = sample.lines.find((line) =>
    line.spans.some((span) => span.flags?.includes('cursor')),
  )?.num;
  const errorCount = sample.lines.filter(
    (l) => l.diagSign === 'error' || l.eolDiag?.severity === 'error',
  ).length;
  const warningCount = sample.lines.filter(
    (l) => l.diagSign === 'warning' || l.eolDiag?.severity === 'warning',
  ).length;

  const lineDigits = Math.max(2, String(sample.lines.length).length);
  const gutterWidth = compact ? 40 : 28 + lineDigits * 9;

  return (
    <TerminalWindow
      theme={theme}
      editor="helix"
      title={`hx ${sample.filename}`}
      compact={compact}
    >
      {/* Helix bufferline (flat terminal cell row, no CSS borders) */}
      <div
        data-inspect="bg.chromeDeep"
        onClick={pick('bg.chromeDeep')}
        className={sel('bg.chromeDeep')}
        style={{
          display: 'flex',
          alignItems: 'center',
          height: compact ? 19 : 21,
          background: c('bg.chromeDeep'),
          fontSize: '0.94em',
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
            padding: compact ? '0 0.7ch' : '0 1.2ch',
            background: c('bg.active'),
            color: c('fg.primary'),
            fontWeight: 700,
          }}
        >
          <span>{sample.filename}</span>
          <span style={{ color: c('diff.modified'), marginLeft: '0.7ch' }}>●</span>
        </div>
        <div
          data-inspect="bg.chromeDeep"
          onClick={pick('bg.chromeDeep')}
          className={sel('bg.chromeDeep')}
          style={{
            display: 'flex',
            alignItems: 'center',
            height: '100%',
            padding: compact ? '0 0.7ch' : '0 1.2ch',
            background: c('bg.chromeDeep'),
            color: c('fg.secondary'),
          }}
        >
          Cargo.toml
        </div>
        {!compact && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              height: '100%',
              padding: '0 1.2ch',
              background: c('bg.chromeDeep'),
              color: c('fg.muted'),
            }}
          >
            src/lib.rs
          </div>
        )}
      </div>

      {/* Main Editor Canvas */}
      <InPlaceEditor
        variant="helix"
        compact={compact}
        source={source}
        cursorOffset={cursorOffset}
        sampleId={sample.id}
        ariaLabel={`${sample.label} code editor`}
        inspectMode={inspectMode}
        inspectId="bg.base"
        onChange={onSourceChange}
        onCursorChange={onCursorChange}
        highlightPadding="2px 0"
        inputPadding={`2px 16px 2px ${gutterWidth}px`}
        fontSize={compact ? 11 : 12.2}
        lineHeight={compact ? 16.06 : 17.812}
        selectionColor={bg('bg.selection')}
        style={{ background: c('bg.base') }}
      >
        {/* ui.virtual.ruler at column 80 */}
        <div
          data-inspect="border.activeGuide"
          onClick={pick('border.activeGuide')}
          title={inspectMode ? undefined : 'ui.virtual.ruler'}
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: compact ? '84%' : '80ch',
            width: 1,
            background: c('border.activeGuide'),
            opacity: 0.7,
            zIndex: 0,
          }}
        />

        {sample.lines.map((line) => {
          const isActive = cursorLine !== undefined ? line.num === cursorLine : Boolean(line.active);
          const diffToken =
            line.diff === 'add'
              ? 'diff.added'
              : line.diff === 'mod'
                ? 'diff.modified'
                : line.diff === 'del'
                  ? 'diff.deleted'
                  : undefined;

          return (
            <div
              key={line.num}
              className="inplace-code-row"
              data-inspect={isActive ? 'bg.cursorLine' : undefined}
              onClick={isActive ? pick('bg.cursorLine') : undefined}
              style={{
                display: 'flex',
                alignItems: 'baseline',
                minHeight: '1.46em',
                paddingRight: 16,
                background: isActive ? c('bg.cursorLine') : 'transparent',
                position: 'relative',
                zIndex: 1,
                whiteSpace: 'pre',
              }}
            >
              {/* Helix gutter: [diagnostic dot] [sharp diff bar] [line number] */}
              <div
                data-inspect="bg.gutter"
                onClick={pick('bg.gutter')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  width: gutterWidth,
                  paddingRight: '1ch',
                  gap: 2,
                  flexShrink: 0,
                  background: isActive ? c('bg.cursorLine') : c('bg.gutter'),
                  position: 'relative',
                  userSelect: 'none',
                }}
              >
                <span
                  style={{
                    width: '1ch',
                    textAlign: 'center',
                    fontSize: '0.78em',
                    color:
                      showDiagnostics && line.diagSign
                        ? c(`status.${line.diagSign}`)
                        : 'transparent',
                  }}
                  data-inspect={showDiagnostics && line.diagSign ? `status.${line.diagSign}` : undefined}
                  onClick={showDiagnostics && line.diagSign ? pick(`status.${line.diagSign}`) : undefined}
                >
                  ●
                </span>
                <span
                  data-inspect={diffToken}
                  onClick={diffToken ? pick(diffToken) : undefined}
                  style={{
                    width: 2,
                    alignSelf: 'stretch',
                    marginRight: 2,
                    background: diffToken ? c(diffToken) : 'transparent',
                  }}
                />
                <span
                  data-inspect={isActive ? 'fg.lineNrActive' : 'fg.lineNr'}
                  onClick={pick(isActive ? 'fg.lineNrActive' : 'fg.lineNr')}
                  style={{
                    minWidth: `${lineDigits}ch`,
                    textAlign: 'right',
                    color: isActive ? c('fg.lineNrActive') : c('fg.lineNr'),
                    fontWeight: isActive && resolveToken(theme, 'fg.lineNrActive', 'helix').bold ? 700 : 400,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {line.num}
                </span>
              </div>

              {/* Code line + subtle indent guides */}
              <div style={{ flex: 1, position: 'relative' }}>
                {line.indent && line.indent >= 1 && (
                  <span
                    data-inspect="border.muted"
                    onClick={pick('border.muted')}
                    style={{
                      position: 'absolute',
                      left: '0ch',
                      top: 0,
                      bottom: 0,
                      width: 1,
                      background: c('border.muted'),
                    }}
                  />
                )}
                {line.indent && line.indent >= 2 && (
                  <span
                    data-inspect="border.muted"
                    onClick={pick('border.muted')}
                    style={{
                      position: 'absolute',
                      left: '4ch',
                      top: 0,
                      bottom: 0,
                      width: 1,
                      background: c('border.muted'),
                    }}
                  />
                )}
                {line.spans.map((sp, i) =>
                  renderSpan(sp, i, {
                    editor: 'helix',
                    theme,
                    selectedId,
                    onInspect,
                    showWhitespace,
                    showDiagnostics,
                    showJumpLabels: false,
                    suppressTitle: inspectMode,
                    cursorBg: bg(modeToken),
                    cursorFg: c(modeToken),
                  }),
                )}
                {showDiagnostics && line.eolDiag && !compact && (
                  <span
                    data-inspect={`status.${line.eolDiag.severity}`}
                    onClick={pick(`status.${line.eolDiag.severity}`)}
                    style={{
                      marginLeft: '3ch',
                      color: c(`status.${line.eolDiag.severity}`),
                      fontSize: '0.92em',
                    }}
                  >
                    ● {line.eolDiag.message}
                  </span>
                )}
              </div>
            </div>
          );
        })}

        {/* Flat terminal completion + docs popups (sharp 0px corners, no CSS shadow) */}
        {showPopups && !compact && (
          <div
            style={{
              position: 'absolute',
              right: '2ch',
              bottom: '1.2em',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '1ch',
              zIndex: 4,
              maxWidth: 'calc(100% - 7ch)',
            }}
          >
            <div
              data-inspect="bg.elevated"
              onClick={pick('bg.elevated')}
              className={sel('bg.elevated')}
              style={{
                width: '26ch',
                background: c('bg.elevated'),
                border: `1px solid ${c('border.default')}`,
                borderRadius: 0,
                fontSize: '0.92em',
                lineHeight: 1.45,
              }}
            >
              {[
                { label: 'compile_v2', kind: 'fn', active: true },
                { label: 'composite', kind: 'fn', active: false },
                { label: 'contrast_ratio', kind: 'fn', active: false },
                { label: 'fg_primary', kind: 'const', active: false },
              ].map((item) => (
                <div
                  key={item.label}
                  data-inspect={item.active ? 'bg.selected' : 'fg.primary'}
                  onClick={pick(item.active ? 'bg.selected' : 'fg.primary')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '0 1ch',
                    background: item.active ? c('bg.selected') : 'transparent',
                    color: item.active ? c('fg.primary') : c('fg.secondary'),
                    fontWeight: item.active ? 700 : 400,
                    whiteSpace: 'pre',
                  }}
                >
                  <span style={{ flex: 1 }}>{item.label}</span>
                  <span style={{ color: c('syntax.type') }}>{item.kind}</span>
                </div>
              ))}
            </div>

            <div
              data-inspect="bg.elevated"
              onClick={pick('bg.elevated')}
              style={{
                width: '30ch',
                padding: '0.35em 1ch',
                background: c('bg.elevated'),
                border: `1px solid ${c('border.default')}`,
                borderRadius: 0,
                fontSize: '0.9em',
                lineHeight: 1.42,
                color: c('fg.secondary'),
              }}
            >
              <div style={{ paddingBottom: '0.25em', borderBottom: `1px solid ${c('border.muted')}`, marginBottom: '0.3em' }}>
                <span style={{ color: c('syntax.keyword') }}>pub fn</span>{' '}
                <span style={{ color: c('syntax.function'), fontWeight: 700 }}>compile_v2</span>
                <span style={{ color: c('fg.primary') }}>(&amp;self)</span>
              </div>
              <div>
                Emits the active palette with{' '}
                <span style={{ color: c('syntax.string') }}>&quot;underline.style&quot;</span> and{' '}
                <span style={{ color: c('syntax.keyword') }}>modifiers</span>.
              </div>
            </div>
          </div>
        )}
      </InPlaceEditor>

      {/* Authentic Helix statusline (flat terminal row, no CSS border) */}
      <div
        data-inspect="bg.surface"
        onClick={pick('bg.surface')}
        className={sel('bg.surface')}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: compact ? 19 : 21,
          background: c('bg.surface'),
          color: c('fg.secondary'),
          fontSize: '0.92em',
          lineHeight: 1,
          flexShrink: 0,
          whiteSpace: 'pre',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', height: '100%' }}>
          <button
            type="button"
            title="Cycle Helix mode"
            data-inspect={modeToken}
            onClick={(e) => {
              e.stopPropagation();
              setMode((m) => (m === 'normal' ? 'insert' : m === 'insert' ? 'select' : 'normal'));
            }}
            className={sel(modeToken)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              height: '100%',
              padding: '0 1ch',
              background: bg(modeToken),
              color: c(modeToken),
              fontWeight: modeVal.bold ? 700 : 600,
              borderRadius: 0,
            }}
          >
            {modeLabel}
          </button>
          <span style={{ padding: '0 0.8ch 0 1ch', color: c('fg.primary') }}>
            {sample.filename}
          </span>
          <span style={{ color: c('fg.muted') }}>[+]</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1.2ch', paddingRight: '1ch' }}>
          <span
            data-inspect="status.error"
            onClick={pick('status.error')}
            style={{ color: c('status.error') }}
          >
            ● {errorCount}
          </span>
          <span
            data-inspect="status.warning"
            onClick={pick('status.warning')}
            style={{ color: c('status.warning') }}
          >
            ● {warningCount}
          </span>
          {!compact && <span style={{ color: c('fg.secondary') }}>1 sel</span>}
          <span style={{ color: c('fg.secondary'), fontVariantNumeric: 'tabular-nums' }}>
            {cursor.line}:{cursor.column + 1}
          </span>
          {!compact && (
            <>
              <span style={{ color: c('fg.muted') }}>utf-8</span>
              <span style={{ color: c('fg.muted') }}>lf</span>
              <span style={{ color: c('fg.muted') }}>{sample.language}</span>
            </>
          )}
        </div>
      </div>

      {/* Helix echo / command line (flat bg.base row, no CSS borderTop) */}
      <div
        data-inspect="bg.base"
        onClick={pick('bg.base')}
        style={{
          height: compact ? 18 : 20,
          padding: '0 1ch',
          display: 'flex',
          alignItems: 'center',
          background: c('bg.base'),
          color: c('fg.secondary'),
          fontSize: '0.9em',
          lineHeight: 1,
          flexShrink: 0,
          whiteSpace: 'pre',
        }}
      >
        <span style={{ color: c('fg.accent') }}>:theme</span>
        <span> {slug}</span>
      </div>
    </TerminalWindow>
  );
}
