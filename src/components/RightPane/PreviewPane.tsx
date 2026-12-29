import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import { TOKEN_MAP } from '../../core/catalog';
import { contrastRatio, getAlpha, toHex6, toHex8 } from '../../core/color';
import { triggerDownload } from '../../core/generators/bundle';
import { generateHelixToml } from '../../core/generators/helix';
import { generateVimColorscheme } from '../../core/generators/vim';
import { generateZedJson } from '../../core/generators/zed';
import {
  resolveToken,
  slugify,
  type CanonicalTheme,
  type EditorId,
} from '../../core/schema';
import { SAMPLES, type SampleId } from '../../samples/codeSamples';
import {
  applyCursor,
  cursorFromOffset,
  defaultCursorOffset,
  sampleSource,
  tokenizeSource,
} from '../../samples/tokenize';
import { HelixPreview } from './HelixPreview';
import { VimPreview } from './VimPreview';
import { ZedPreview } from './ZedPreview';

export type PreviewMode = 'helix' | 'zed' | 'vim' | 'split' | 'output';

interface PreviewPaneProps {
  theme: CanonicalTheme;
  paired: CanonicalTheme | null;
  mode: PreviewMode;
  sampleId: SampleId;
  sampleVersion?: number;
  customSource: string | null;
  onCustomSourceChange: (source: string) => void;
  selectedId: string;
  inspectMode: boolean;
  showPopups: boolean;
  showDiagnostics: boolean;
  showWhitespace: boolean;
  onInspect: (tokenId: string) => void;
  onNotify: (msg: string) => void;
}

interface InspectCardState {
  tokenId: string;
  tokens: string[];
  editor: EditorId;
  rect: { left: number; top: number; right: number; bottom: number };
  outline: string;
}

function resolveInspectColors(theme: CanonicalTheme, editor: EditorId) {
  const base = toHex6(resolveToken(theme, 'bg.base', editor).color);
  const isLightPreview = contrastRatio('#111318', base) > contrastRatio('#ffffff', base);
  if (isLightPreview) {
    return {
      outline: 'rgba(17, 17, 17, 0.62)',
      tagBg: 'rgba(255, 255, 255, 0.96)',
      tagBorder: 'rgba(17, 17, 17, 0.16)',
      foreground: '#181818',
      hexColor: '#6b6b6b',
    };
  }
  return {
    outline: 'rgba(255, 255, 255, 0.68)',
    tagBg: 'rgba(22, 22, 22, 0.94)',
    tagBorder: 'rgba(255, 255, 255, 0.18)',
    foreground: '#f0f0f0',
    hexColor: '#a3a3a3',
  };
}

interface InspectHoverState {
  key: string;
  tokenId: string;
  editor: EditorId;
  rect: { left: number; top: number; right: number; bottom: number };
  outline: string;
  tagBg: string;
  tagBorder: string;
  foreground: string;
  hexColor: string;
}

function resolveInspectTarget(
  el: HTMLElement,
  stage: HTMLElement,
  mode: PreviewMode,
): { tokenId: string; tokens: string[]; editor: EditorId } | null {
  const tokenId = el.getAttribute('data-inspect');
  if (!tokenId) return null;

  const chain: string[] = [];
  let cursor: HTMLElement | null = el;
  while (cursor && cursor !== stage) {
    const id = cursor.getAttribute('data-inspect');
    if (id && !chain.includes(id)) chain.push(id);
    cursor = cursor.parentElement;
  }

  let editor: EditorId;
  const editorHost = el.closest('[data-editor]')?.getAttribute('data-editor');
  if (editorHost === 'helix' || editorHost === 'zed' || editorHost === 'vim') {
    editor = editorHost;
  } else if (mode === 'zed' || mode === 'helix' || mode === 'vim') {
    editor = mode;
  } else {
    editor = 'zed';
  }

  return { tokenId, tokens: chain.slice(0, 5), editor };
}

function InspectHoverOverlay({ hover, theme }: { hover: InspectHoverState; theme: CanonicalTheme }) {
  const def = TOKEN_MAP[hover.tokenId];
  const label = def?.label ?? hover.tokenId;
  const value = resolveToken(theme, hover.tokenId, hover.editor);
  const baseBg = toHex6(resolveToken(theme, 'bg.base', hover.editor).color);
  const swatch = toHex6(value.color, baseBg);
  const hex = swatch.toUpperCase();
  const width = hover.rect.right - hover.rect.left;
  const height = hover.rect.bottom - hover.rect.top;
  const pad = 1;
  const tagHeight = 18;
  const topbarClearance = 86;
  const estimate = Math.min(280, 38 + label.length * 5.6 + hex.length * 5.2);
  const left = Math.max(8, Math.min(hover.rect.left - pad, window.innerWidth - estimate - 8));
  const fitsAbove = hover.rect.top - pad >= topbarClearance + tagHeight + 4;
  const fitsBelow = hover.rect.bottom + pad + tagHeight + 6 <= window.innerHeight;
  const top = fitsAbove
    ? hover.rect.top - pad - tagHeight - 4
    : fitsBelow
      ? hover.rect.bottom + pad + 4
      : Math.max(topbarClearance + 4, hover.rect.top + 3);

  return (
    <>
      <div
        className="inspect-hover-outline"
        style={
          {
            left: hover.rect.left - pad,
            top: hover.rect.top - pad,
            width: width + pad * 2,
            height: height + pad * 2,
            '--inspect-hover': hover.outline,
          } as React.CSSProperties
        }
      />
      <div
        className="inspect-hover-tag"
        style={
          {
            left,
            top,
            '--inspect-tag-bg': hover.tagBg,
            '--inspect-tag-border': hover.tagBorder,
            '--inspect-hover-fg': hover.foreground,
            '--inspect-hex': hover.hexColor,
          } as React.CSSProperties
        }
      >
        <i className="inspect-hover-swatch" style={{ background: swatch }} aria-hidden="true" />
        <strong>{label}</strong>
        <span>{hex}</span>
      </div>
    </>
  );
}

function ScaledZedFrame({
  children,
}: {
  children: React.ReactNode;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const width = el.clientWidth;
      if (width > 0) setScale(width / 1120);
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="zed-scaled" ref={wrapRef}>
      <div className="zed-scaled-inner" style={{ transform: `scale(${scale})` }}>
        {children}
      </div>
    </div>
  );
}

function OutputView({
  theme,
  paired,
  onNotify,
}: {
  theme: CanonicalTheme;
  paired: CanonicalTheme | null;
  onNotify: (msg: string) => void;
}) {
  const [outputEditor, setOutputEditor] = useState<EditorId>('helix');
  const [copied, setCopied] = useState(false);
  const slug = slugify(theme.name);

  const generated = useMemo(() => {
    if (outputEditor === 'helix') return generateHelixToml(theme);
    if (outputEditor === 'zed') return generateZedJson(theme, paired);
    return generateVimColorscheme(theme);
  }, [outputEditor, theme, paired]);

  const meta: Record<EditorId, { label: string; ext: string; mime: string; path: string }> = {
    helix: {
      label: 'Helix .toml',
      ext: 'toml',
      mime: 'text/plain',
      path: `~/.config/helix/themes/${slug}.toml`,
    },
    zed: {
      label: 'Zed .json',
      ext: 'json',
      mime: 'application/json',
      path: `~/.config/zed/themes/${slug}.json`,
    },
    vim: {
      label: 'Vim .vim',
      ext: 'vim',
      mime: 'text/plain',
      path: `~/.vim/colors/${slug}.vim`,
    },
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generated);
      setCopied(true);
      onNotify(`Copied ${meta[outputEditor].ext.toUpperCase()} output`);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      onNotify('Clipboard unavailable');
    }
  };

  return (
    <div className="output-preview">
      <div className="output-bar">
        <div className="output-bar-left">
          <div className="segmented" role="group" aria-label="Output format">
            {(['helix', 'zed', 'vim'] as const).map((ed) => (
              <button
                type="button"
                key={ed}
                className={outputEditor === ed ? 'is-active' : ''}
                aria-pressed={outputEditor === ed}
                onClick={() => setOutputEditor(ed)}
              >
                {meta[ed].label}
              </button>
            ))}
          </div>
          <span className="output-path" title={meta[outputEditor].path}>
            {meta[outputEditor].path}
          </span>
        </div>
        <div className="output-bar-actions">
          <button type="button" className="btn btn-outline btn-small" onClick={() => void handleCopy()}>
            {copied ? <Check size={12} /> : <Copy size={12} />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            type="button"
            className="btn btn-primary btn-small"
            onClick={() => {
              triggerDownload(
                generated,
                `${slug}.${meta[outputEditor].ext}`,
                meta[outputEditor].mime,
              );
              onNotify(`Downloaded ${slug}.${meta[outputEditor].ext}`);
            }}
          >
            <Download size={12} />
            <span>Download</span>
          </button>
        </div>
      </div>
      <pre className="output-pre" tabIndex={0}>{generated}</pre>
    </div>
  );
}

export function PreviewPane({
  theme,
  paired,
  mode,
  sampleId,
  sampleVersion = 0,
  customSource,
  onCustomSourceChange,
  selectedId,
  inspectMode,
  showPopups,
  showDiagnostics,
  showWhitespace,
  onInspect,
  onNotify,
}: PreviewPaneProps) {
  const [inspectCard, setInspectCard] = useState<InspectCardState | null>(null);
  const [inspectHover, setInspectHover] = useState<InspectHoverState | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const baseSample = SAMPLES.find((s) => s.id === sampleId) ?? SAMPLES[0];
  const initialCursorOffset = useMemo(() => defaultCursorOffset(baseSample), [baseSample]);
  const [cursorOffset, setCursorOffset] = useState(initialCursorOffset);
  const defaultSource = useMemo(() => sampleSource(baseSample), [baseSample]);
  const source = customSource ?? defaultSource;
  const cursor = useMemo(
    () => cursorFromOffset(source, cursorOffset),
    [source, cursorOffset],
  );
  const tokenizedLines = useMemo(() => {
    const lines = tokenizeSource(baseSample.id, source);
    if (customSource !== null) return lines;
    return lines.map((line, index) => {
      const base = baseSample.lines[index];
      if (!base) return line;
      return {
        ...line,
        ...(base.diff ? { diff: base.diff } : {}),
        ...(base.diagSign ? { diagSign: base.diagSign } : {}),
      };
    });
  }, [baseSample, customSource, source]);
  const sample = useMemo(
    () => ({ ...baseSample, lines: applyCursor(tokenizedLines, cursor) }),
    [baseSample, tokenizedLines, cursor],
  );
  const prevCustomRef = useRef(customSource);

  const handleSourceChange = (nextSource: string, nextCursor: number) => {
    setCursorOffset(nextCursor);
    onCustomSourceChange(nextSource);
  };

  const childInspect = inspectMode ? onInspect : () => {};

  useEffect(() => {
    setCursorOffset(initialCursorOffset);
  }, [sampleId, initialCursorOffset]);

  useEffect(() => {
    if (prevCustomRef.current !== null && customSource === null) {
      setCursorOffset(initialCursorOffset);
    }
    prevCustomRef.current = customSource;
  }, [customSource, initialCursorOffset]);

  useEffect(() => {
    if (!inspectMode || mode === 'output') {
      setInspectCard(null);
      setInspectHover(null);
    }
  }, [inspectMode, mode]);

  useEffect(() => {
    if (!inspectHover) return;
    const clear = () => setInspectHover(null);
    window.addEventListener('scroll', clear, true);
    window.addEventListener('resize', clear);
    return () => {
      window.removeEventListener('scroll', clear, true);
      window.removeEventListener('resize', clear);
    };
  }, [inspectHover]);

  useEffect(() => {
    if (!inspectCard) return;
    const close = () => setInspectCard(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('.inspect-card') || stageRef.current?.contains(target)) return;
      close();
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onMouseDown);
    };
  }, [inspectCard]);

  const handleInspectHover = (e: React.MouseEvent) => {
    if (!inspectMode || mode === 'output' || inspectCard) return;
    const stage = stageRef.current;
    if (!stage) return;
    const target = e.target as HTMLElement;
    const el = target.closest('[data-inspect]') as HTMLElement | null;
    if (!el || !stage.contains(el)) {
      setInspectHover(null);
      return;
    }
    const info = resolveInspectTarget(el, stage, mode);
    if (!info) return;

    const rect = el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const key = `${info.tokenId}|${info.editor}|${Math.round(rect.left)}|${Math.round(rect.top)}|${Math.round(rect.right)}|${Math.round(rect.bottom)}`;
    if (inspectHover?.key === key) return;

    const { outline, tagBg, tagBorder, foreground, hexColor } = resolveInspectColors(theme, info.editor);
    setInspectHover({
      key,
      tokenId: info.tokenId,
      editor: info.editor,
      rect: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom },
      outline,
      tagBg,
      tagBorder,
      foreground,
      hexColor,
    });
  };

  const handleCapture = (e: React.MouseEvent) => {
    if (!inspectMode || mode === 'output') return;
    const stage = stageRef.current;
    if (!stage) return;
    const target = e.target as HTMLElement;
    const el = target.closest('[data-inspect]') as HTMLElement | null;
    if (!el || !stage.contains(el)) return;
    const info = resolveInspectTarget(el, stage, mode);
    if (!info) return;

    e.preventDefault();
    e.stopPropagation();

    const rect = el.getBoundingClientRect();
    const { outline } = resolveInspectColors(theme, info.editor);
    setInspectHover(null);
    onInspect(info.tokenId);
    setInspectCard({
      tokenId: info.tokenId,
      tokens: info.tokens,
      editor: info.editor,
      rect: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom },
      outline,
    });
  };

  if (mode === 'output') {
    return (
      <section className="preview-stage preview-stage-output" aria-label="Generated output">
        <OutputView theme={theme} paired={paired} onNotify={onNotify} />
      </section>
    );
  }

  return (
    <section
      ref={stageRef}
      className={`preview-stage preview-stage-${mode} ${inspectMode ? 'inspect-active' : ''}`}
      aria-label="Theme preview"
      onClickCapture={handleCapture}
      onMouseOver={handleInspectHover}
      onMouseLeave={() => setInspectHover(null)}
    >
      {mode === 'zed' && (
        <div data-editor="zed">
          <ScaledZedFrame>
            <ZedPreview
              theme={theme}
              sample={sample}
              sampleVersion={sampleVersion}
              customSource={customSource}
              source={source}
              cursor={cursor}
              cursorOffset={cursorOffset}
              onSourceChange={handleSourceChange}
              onCursorChange={setCursorOffset}
              selectedId={selectedId}
              showPopups={showPopups}
              showDiagnostics={showDiagnostics}
              showWhitespace={showWhitespace}
              inspectMode={inspectMode}
              onInspect={childInspect}
            />
          </ScaledZedFrame>
        </div>
      )}

      {mode === 'helix' && (
        <div className="alt-preview" data-editor="helix">
          <HelixPreview
            theme={theme}
            sample={sample}
            source={source}
            cursor={cursor}
            cursorOffset={cursorOffset}
            onSourceChange={handleSourceChange}
            onCursorChange={setCursorOffset}
            selectedId={selectedId}
            showPopups={showPopups}
            showDiagnostics={showDiagnostics}
            showWhitespace={showWhitespace}
            inspectMode={inspectMode}
            onInspect={childInspect}
          />
        </div>
      )}

      {mode === 'vim' && (
        <div className="alt-preview" data-editor="vim">
          <VimPreview
            theme={theme}
            sample={sample}
            source={source}
            cursor={cursor}
            cursorOffset={cursorOffset}
            onSourceChange={handleSourceChange}
            onCursorChange={setCursorOffset}
            selectedId={selectedId}
            showPopups={showPopups}
            showDiagnostics={showDiagnostics}
            showWhitespace={showWhitespace}
            inspectMode={inspectMode}
            onInspect={childInspect}
          />
        </div>
      )}

      {mode === 'split' && (
        <div className="split-preview">
          <div className="split-cell" data-editor="helix">
            <HelixPreview
              theme={theme}
              sample={sample}
              source={source}
              cursor={cursor}
              cursorOffset={cursorOffset}
              onSourceChange={handleSourceChange}
              onCursorChange={setCursorOffset}
              selectedId={selectedId}
              showPopups={showPopups}
              showDiagnostics={showDiagnostics}
              showWhitespace={showWhitespace}
              inspectMode={inspectMode}
              compact
              onInspect={childInspect}
            />
          </div>
          <div className="split-cell" data-editor="zed">
            <ZedPreview
              theme={theme}
              sample={sample}
              sampleVersion={sampleVersion}
              customSource={customSource}
              source={source}
              cursor={cursor}
              cursorOffset={cursorOffset}
              onSourceChange={handleSourceChange}
              onCursorChange={setCursorOffset}
              selectedId={selectedId}
              showPopups={showPopups}
              showDiagnostics={showDiagnostics}
              showWhitespace={showWhitespace}
              inspectMode={inspectMode}
              compact
              onInspect={childInspect}
            />
          </div>
          <div className="split-cell" data-editor="vim">
            <VimPreview
              theme={theme}
              sample={sample}
              source={source}
              cursor={cursor}
              cursorOffset={cursorOffset}
              onSourceChange={handleSourceChange}
              onCursorChange={setCursorOffset}
              selectedId={selectedId}
              showPopups={showPopups}
              showDiagnostics={showDiagnostics}
              showWhitespace={showWhitespace}
              inspectMode={inspectMode}
              compact
              onInspect={childInspect}
            />
          </div>
        </div>
      )}

      {inspectMode && !inspectCard && inspectHover && (
        <InspectHoverOverlay hover={inspectHover} theme={theme} />
      )}

      {inspectCard && (
        <>
          <div
            className="inspect-outline"
            style={
              {
                left: inspectCard.rect.left - 1,
                top: inspectCard.rect.top - 1,
                width: inspectCard.rect.right - inspectCard.rect.left + 2,
                height: inspectCard.rect.bottom - inspectCard.rect.top + 2,
                '--inspect-hover': inspectCard.outline,
              } as React.CSSProperties
            }
          />
          <InspectPopover
            card={inspectCard}
            theme={theme}
            onInspect={onInspect}
            onClose={() => setInspectCard(null)}
          />
        </>
      )}
    </section>
  );
}

function InspectPopover({
  card,
  theme,
  onInspect,
  onClose,
}: {
  card: InspectCardState;
  theme: CanonicalTheme;
  onInspect: (tokenId: string) => void;
  onClose: () => void;
}) {
  const width = 288;
  const estimatedHeight = 42 + card.tokens.length * 38 + 8;
  let top = card.rect.bottom + 6;
  if (top + estimatedHeight > window.innerHeight - 8) {
    top = Math.max(8, card.rect.top - estimatedHeight - 6);
  }
  const left = Math.max(8, Math.min(card.rect.left, window.innerWidth - width - 8));

  return (
    <div className="inspect-card" style={{ top, left, width }} role="dialog" aria-label="Theme tokens">
      <div className="inspect-card-head">
        <span className="inspect-card-title">Theme tokens</span>
        <span className="inspect-card-editor">{card.editor}</span>
        <button type="button" className="inspect-card-close" aria-label="Close inspector" onClick={onClose}>
          <X size={13} />
        </button>
      </div>
      <div className="inspect-card-list">
        {card.tokens.map((id) => {
          const def = TOKEN_MAP[id];
          const val = resolveToken(theme, id, card.editor);
          const hex = toHex8(val.color).toUpperCase();
          return (
            <button
              type="button"
              key={id}
              className={`inspect-token-row ${id === card.tokenId ? 'is-active' : ''}`}
              onClick={() => onInspect(id)}
            >
              <span
                className="inspect-token-swatch"
                style={{
                  '--swatch': val.color,
                  '--checker': getAlpha(val.color) < 0.998 ? 'true' : 'false',
                } as React.CSSProperties}
              />
              <span className="inspect-token-text">
                <span>{def?.label ?? id}</span>
                <code>{id}</code>
              </span>
              <code className="inspect-token-hex">{hex}</code>
            </button>
          );
        })}
      </div>
    </div>
  );
}
