import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Columns2,
  Ellipsis,
  FileCode2,
  FileJson2,
  FilePlus2,
  FileText,
  Folder,
  FolderOpen,
  FolderTree,
  GitBranch,
  Info,
  Maximize2,
  Plus,
  Search,
  Share2,
  Sparkles,
  Terminal,
  TriangleAlert,
  Volume2,
  X,
} from 'lucide-react';
import { resolveToken, type CanonicalTheme } from '../../core/schema';
import { RUST_SAMPLE, type CodeSample } from '../../samples/codeSamples';
import { ZED_TS_LINES } from '../../samples/zedShowcase';
import type { CursorPosition } from '../../samples/tokenize';
import { renderSpan } from './CodeTokens';
import { InPlaceEditor } from './InPlaceEditor';

interface ZedPreviewProps {
  theme: CanonicalTheme;
  sample: CodeSample;
  sampleVersion?: number;
  source: string;
  cursor: CursorPosition;
  cursorOffset: number;
  customSource?: string | null;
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

type ZedTab = 'scheduler' | 'catware' | 'diff';
type ZedVimMode = 'normal' | 'insert' | 'visual';

interface ProjectNode {
  id: string;
  name: string;
  depth: number;
  folder?: boolean;
  expanded?: boolean;
  kind?: 'ts' | 'rs' | 'json' | 'md' | 'toml';
  status?: 'modified' | 'added' | 'untracked';
  tab?: ZedTab;
}

const PROJECT_TREE: ProjectNode[] = [
  { id: 'root', name: 'more-coffee', depth: 0, folder: true, expanded: true },
  { id: 'src', name: 'src', depth: 1, folder: true, expanded: true },
  { id: 'components', name: 'components', depth: 2, folder: true, expanded: true },
  { id: 'scheduler.tsx', name: 'scheduler.tsx', depth: 3, kind: 'ts', tab: 'scheduler' },
  { id: 'services', name: 'services', depth: 2, folder: true, expanded: true },
  { id: 'coffee.ts', name: 'coffee.ts', depth: 3, kind: 'ts', status: 'modified' },
  { id: 'utils', name: 'utils', depth: 2, folder: true, expanded: true },
  { id: 'excuses.ts', name: 'excuses.ts', depth: 3, kind: 'ts', status: 'untracked' },
  { id: 'monday.ts', name: 'monday.ts', depth: 3, kind: 'ts', status: 'added' },
  { id: 'sleep.ts', name: 'sleep.ts', depth: 3, kind: 'ts', status: 'modified' },
  { id: 'theme.rs', name: 'theme.rs', depth: 2, kind: 'rs', tab: 'catware' },
  { id: 'cargo', name: 'Cargo.toml', depth: 1, kind: 'toml' },
  { id: 'pkg', name: 'package.json', depth: 1, kind: 'json' },
  { id: 'readme', name: 'README.md', depth: 1, kind: 'md' },
];

interface GitFile {
  path: string;
  depth: number;
  folder?: boolean;
  group: 'tracked' | 'untracked';
  status?: 'modified' | 'added' | 'deleted' | 'untracked';
}

const GIT_FILES: GitFile[] = [
  { path: 'src', depth: 0, folder: true, group: 'tracked' },
  { path: 'services', depth: 1, folder: true, group: 'tracked' },
  { path: 'coffee.ts', depth: 2, group: 'tracked', status: 'modified' },
  { path: 'utils', depth: 1, folder: true, group: 'tracked' },
  { path: 'monday.ts', depth: 2, group: 'tracked', status: 'added' },
  { path: 'sleep.ts', depth: 2, group: 'tracked', status: 'modified' },
  { path: 'src/utils', depth: 0, folder: true, group: 'untracked' },
  { path: 'excuses.ts', depth: 1, group: 'untracked', status: 'untracked' },
  { path: 'meeting-survival.ts', depth: 1, group: 'untracked', status: 'untracked' },
];

const AVATARS = [
  ['MJ', 'linear-gradient(135deg,#e8794a,#a83d2d)'],
  ['AK', 'linear-gradient(135deg,#6aa9ff,#3656b8)'],
  ['RS', 'linear-gradient(135deg,#f2c14e,#b1742a)'],
] as const;

const DIFF_LINES: Array<{
  num: number;
  sign?: '+' | '-';
  tokens: Array<[string, string]>;
}> = [
  { num: 18, tokens: [['  ', 'punctuation'], ['export', 'keyword'], [' function ', 'plain'], ['summarizePlan', 'function'], ['(', 'punctuation'], ['plan', 'parameter'], [': StandupPlan', 'type'], [') {', 'punctuation']] },
  { num: 19, sign: '-', tokens: [['  const', 'keyword'], [' timing', 'variable'], [' = ', 'operator'], ['plan', 'variable'], ['.minutes', 'property'], [' + ', 'operator'], ['5', 'number']] },
  { num: 19, sign: '+', tokens: [['  const', 'keyword'], [' timing', 'variable'], [' = ', 'operator'], ['plan', 'variable'], ['.attendees', 'property'], ['.length', 'property'], [' * ', 'operator'], ['2', 'number']] },
  { num: 20, tokens: [['  ', 'punctuation'], ['return', 'keywordControl'], [' {', 'punctuation']] },
  { num: 21, tokens: [['    title', 'property'], [': ', 'punctuation'], ['plan', 'variable'], ['.owner', 'property'], [' + ', 'operator'], ['"\'s standup"', 'string'], [',', 'punctuation']] },
  { num: 22, tokens: [['    when', 'property'], [': ', 'punctuation'], ['plan', 'variable'], ['.minutes', 'property'], [' > ', 'operator'], ['15', 'number'], [' ? ', 'operator'], ['"long"', 'string'], [' : ', 'operator'], ['"short"', 'string'], [',', 'punctuation']] },
  { num: 23, tokens: [['    roster', 'property'], [',', 'punctuation']] },
  { num: 24, tokens: [['    timing', 'property'], [',', 'punctuation']] },
  { num: 25, tokens: [['  }', 'punctuation']] },
  { num: 26, tokens: [['}', 'punctuation']] },
  { num: 28, tokens: [['/** Formats a meeting status for the status bar. */', 'commentDoc']] },
  { num: 29, tokens: [['export', 'keyword'], [' function ', 'plain'], ['statusLabel', 'function'], ['(', 'punctuation'], ['status', 'parameter'], [': MeetingStatus', 'type'], ['): string {', 'punctuation']] },
  { num: 30, sign: '+', tokens: [['  if', 'keywordControl'], [' (', 'punctuation'], ['status', 'variable'], [' === ', 'operator'], ['"queued"', 'string'], [') ', 'punctuation'], ['return', 'keywordControl'], [' "Soon"', 'string']] },
];

const DIFF_TOKEN: Record<string, string> = {
  keyword: 'syntax.keyword',
  keywordImport: 'syntax.keywordImport',
  keywordControl: 'syntax.keywordControl',
  function: 'syntax.function',
  parameter: 'syntax.parameter',
  variable: 'syntax.variable',
  property: 'syntax.property',
  punctuation: 'syntax.punctuation',
  string: 'syntax.string',
  stringSpecial: 'syntax.stringSpecial',
  number: 'syntax.number',
  operator: 'syntax.operator',
  commentDoc: 'syntax.commentDoc',
  type: 'syntax.type',
  plain: 'fg.primary',
};

export function ZedPreview({
  theme,
  sample,
  sampleVersion = 0,
  source,
  cursor,
  cursorOffset,
  customSource = null,
  onSourceChange,
  onCursorChange,
  selectedId,
  showPopups,
  showDiagnostics,
  showWhitespace,
  inspectMode = false,
  compact = false,
  onInspect,
}: ZedPreviewProps) {
  const sampleDefaultLine =
    sample.lines.find((line) => line.active || line.spans.some((s) => s.flags?.includes('cursor')))
      ?.num ?? sample.lines[0]?.num ?? 1;
  const [tab, setTab] = useState<ZedTab>('catware');
  const [activeLine, setActiveLine] = useState(sampleDefaultLine);
  const [activeProjectId, setActiveProjectId] = useState('theme.rs');
  const didMountRef = useRef(false);

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const nextLine =
      sample.lines.find((line) => line.active || line.spans.some((s) => s.flags?.includes('cursor')))
        ?.num ?? sample.lines[0]?.num ?? 1;
    setTab('catware');
    setActiveLine(nextLine);
    setActiveProjectId('theme.rs');
    setCommitted(false);
  }, [sample.id, sampleVersion]);

  const cursorLine = sample.lines.find((line) =>
    line.spans.some((span) => span.flags?.includes('cursor')),
  )?.num;

  useEffect(() => {
    if (cursorLine !== undefined) setActiveLine(cursorLine);
  }, [cursorLine]);

  const isCustomSource = customSource !== null;
  useEffect(() => {
    if (!isCustomSource) return;
    setTab('catware');
    setActiveProjectId('theme.rs');
    setCommitted(false);
  }, [isCustomSource, customSource, sample.id]);
  const [activeFile, setActiveFile] = useState('coffee.ts');
  const [showProjectPanel, setShowProjectPanel] = useState(true);
  const [showGitPanel, setShowGitPanel] = useState(true);
  const [showFindBar, setShowFindBar] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const [vimMode, setVimMode] = useState<ZedVimMode>('normal');
  const [staged, setStaged] = useState<Record<string, boolean>>({
    'coffee.ts': true,
    'monday.ts': true,
    'excuses.ts': true,
    'meeting-survival.ts': true,
  });
  const [commitMessage, setCommitMessage] = useState('');
  const [committed, setCommitted] = useState(false);
  const [sharing, setSharing] = useState(false);

  const tok = (id: string) => resolveToken(theme, id, 'zed');
  const c = (id: string) => tok(id).color;

  const vars = useMemo(() => {
    const zc = (id: string) => resolveToken(theme, id, 'zed').color;
    return {
      '--zv-bg': zc('bg.base'),
      '--zv-gutter': zc('bg.gutter'),
      '--zv-surface': zc('bg.surface'),
      '--zv-chrome': zc('bg.chromeDeep'),
      '--zv-elevated': zc('bg.elevated'),
      '--zv-active': zc('bg.active'),
      '--zv-hover': zc('bg.hover'),
      '--zv-selected': zc('bg.selected'),
      '--zv-cursor-line': zc('bg.cursorLine'),
      '--zv-border': zc('border.default'),
      '--zv-border-muted': zc('border.muted'),
      '--zv-border-focus': zc('border.focused'),
      '--zv-fg': zc('fg.primary'),
      '--zv-fg2': zc('fg.secondary'),
      '--zv-fg3': zc('fg.muted'),
      '--zv-accent': zc('fg.accent'),
      '--zv-added': zc('diff.added'),
      '--zv-modified': zc('diff.modified'),
      '--zv-deleted': zc('diff.deleted'),
      '--zv-error': zc('status.error'),
      '--zv-warning': zc('status.warning'),
      '--zv-info': zc('status.info'),
      '--zv-hint': zc('status.hint'),
      '--zv-success': zc('status.success'),
      '--zv-unnecessary': zc('status.unnecessary'),
      '--zv-inlay': zc('virtual.inlayHint'),
      '--zv-inlay-bg': resolveToken(theme, 'virtual.inlayHint', 'zed').bg ?? zc('bg.surface'),
      '--zv-scroll-thumb': zc('scrollbar.thumb'),
      '--zv-scroll-track': zc('scrollbar.track'),
    } as React.CSSProperties;
  }, [theme]);

  const sampleSymbol: Record<CodeSample['id'], string> = {
    rust: 'compile',
    typescript: 'TokenBadge',
    python: 'contrast',
    markdown: 'Included Targets',
  };
  const lines = tab === 'scheduler' ? ZED_TS_LINES : sample.lines.length > 0 ? sample.lines : RUST_SAMPLE.lines;
  const indentStep = tab === 'scheduler' || sample.language === 'tsx' || sample.language === 'markdown' ? 2 : 4;
  const errorCount = lines.filter(
    (l) => l.diagSign === 'error' || l.eolDiag?.severity === 'error',
  ).length;
  const warningCount = lines.filter(
    (l) => l.diagSign === 'warning' || l.eolDiag?.severity === 'warning',
  ).length;
  const infoCount = lines.filter(
    (l) => l.diagSign === 'info' || l.eolDiag?.severity === 'info',
  ).length;
  const activeCrumbSegments =
    tab === 'scheduler'
      ? ['src', 'components', 'scheduler.tsx', 'summarizePlan']
      : tab === 'catware'
        ? [...sample.filename.split('/'), sampleSymbol[sample.id]]
        : ['git', 'Uncommitted Changes'];
  const language =
    tab === 'catware'
      ? sample.language === 'tsx'
        ? 'TSX'
        : sample.language.charAt(0).toUpperCase() + sample.language.slice(1)
      : 'TypeScript';
  const stagedCount = Object.values(staged).filter(Boolean).length;
  const modeToken =
    vimMode === 'normal' ? 'mode.normal' : vimMode === 'insert' ? 'mode.insert' : 'mode.select';
  const modeTok = tok(modeToken);
  const modeLabel = vimMode === 'normal' ? 'NORMAL' : vimMode === 'insert' ? 'INSERT' : 'VISUAL';

  const selectTab = (next: ZedTab) => {
    setTab(next);
    setActiveLine(next === 'scheduler' ? 16 : next === 'catware' ? sampleDefaultLine : 19);
    setActiveProjectId(next === 'scheduler' ? 'scheduler.tsx' : next === 'catware' ? 'theme.rs' : 'scheduler.tsx');
    setCommitted(false);
  };

  const inspect = (id: string) => onInspect(id);
  const stop = (e: React.MouseEvent) => e.stopPropagation();

  const renderFileGlyph = (kind?: ProjectNode['kind'], color?: string) => {
    if (kind === 'json') return <FileJson2 size={12} style={{ color: color ?? 'var(--zv-warning)' }} />;
    if (kind === 'md') return <FileText size={12} style={{ color: color ?? 'var(--zv-info)' }} />;
    if (kind === 'toml') return <FileText size={12} style={{ color: color ?? 'var(--zv-fg3)' }} />;
    if (kind === 'rs') return <FileCode2 size={12} style={{ color: color ?? 'var(--zv-modified)' }} />;
    return <FileCode2 size={12} style={{ color: color ?? 'var(--zv-accent)' }} />;
  };

  const renderCodeLines = () => {
    const editable = tab === 'catware';

    const findBar = showFindBar && !compact && (
      <div className="zv-find-bar" data-inspect="bg.elevated" onClick={stop}>
        <Search size={11} style={{ color: 'var(--zv-fg3)' }} />
        <input
          aria-label="Find in file"
          placeholder="Search buffer..."
          value={searchValue}
          onChange={(e) => setSearchValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setShowFindBar(false);
          }}
        />
        {searchValue.trim() && <span className="zv-find-count">1 / 3</span>}
        <button type="button" className="zv-find-close" aria-label="Close find" onClick={() => setShowFindBar(false)}>
          <X size={11} />
        </button>
      </div>
    );

    const codeLines = (
      <div className="zv-lines">
        {lines.map((line, rowIndex) => {
          const isActive = tab === 'catware' ? cursor.line === line.num : activeLine === line.num;
          const displayNum = rowIndex + 1;
          const hasGitBar = line.diff === 'add' || line.diff === 'mod' || line.diff === 'del';
          const gitBarToken =
            line.diff === 'add' ? 'diff.added' : line.diff === 'mod' ? 'diff.modified' : 'diff.deleted';
          const caretColor = tok('cursor.primary').bg ?? c('cursor.primary');

          return (
            <div
              key={`${displayNum}-${line.num}`}
              data-inspect={isActive ? 'bg.cursorLine' : undefined}
              className={`zv-line ${isActive ? 'is-active' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                if (inspectMode && isActive) inspect('bg.cursorLine');
                setActiveLine(line.num);
              }}
            >
              <div className="zv-gutter" data-inspect="bg.gutter">
                {hasGitBar && (
                  <span
                    className={`zv-git-bar ${line.diff === 'del' ? 'is-deleted' : ''}`}
                    data-inspect={gitBarToken}
                    style={{
                      background: line.diff === 'del' ? 'transparent' : `var(--zv-${line.diff === 'add' ? 'added' : 'modified'})`,
                      borderTopColor: line.diff === 'del' ? 'var(--zv-deleted)' : undefined,
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      inspect(gitBarToken);
                    }}
                  />
                )}
                <span className="zv-diag-slot">
                  {showDiagnostics && line.diagSign && (
                    <span
                      className="zv-diag-dot"
                      data-inspect={`status.${line.diagSign}`}
                      style={{ background: c(`status.${line.diagSign}`) }}
                      onClick={(e) => {
                        e.stopPropagation();
                        inspect(`status.${line.diagSign}`);
                      }}
                    />
                  )}
                </span>
                <span
                  className="zv-linenum"
                  data-inspect={isActive ? 'fg.lineNrActive' : 'fg.lineNr'}
                  style={{
                    color: c(isActive ? 'fg.lineNrActive' : 'fg.lineNr'),
                    fontWeight: isActive && tok('fg.lineNrActive').bold ? 600 : undefined,
                  }}
                >
                  {displayNum}
                </span>
              </div>
              <div className="zv-code">
                {line.indent && line.indent >= 1 && (
                  <span className="zv-indent-guide" style={{ left: '0ch', background: c('border.muted') }} />
                )}
                {line.indent && line.indent >= 2 && (
                  <span className="zv-indent-guide" style={{ left: `${indentStep}ch`, background: c('border.muted') }} />
                )}
                {line.spans.map((span, i) =>
                  renderSpan(span, i, {
                    editor: 'zed',
                    theme,
                    selectedId,
                    onInspect: inspect,
                    showWhitespace,
                    showInlayHints: true,
                    showJumpLabels: false,
                    showDiagnostics,
                    suppressTitle: inspectMode,
                  }),
                )}
                {isActive && !line.spans.some((sp) => sp.flags?.includes('cursor')) && (
                  <span
                    className="zv-caret"
                    data-inspect="cursor.primary"
                    style={{ background: caretColor }}
                    aria-hidden="true"
                  />
                )}
                {showDiagnostics && line.eolDiag && (
                  <span
                    className="zv-inline-diag"
                    data-inspect={`status.${line.eolDiag.severity}`}
                    style={{ color: c(`status.${line.eolDiag.severity}`) }}
                    onClick={(e) => {
                      e.stopPropagation();
                      inspect(`status.${line.eolDiag?.severity}`);
                    }}
                  >
                    {line.eolDiag.message}
                  </span>
                )}
                {showWhitespace && (
                  <span className="zv-eol-dot" style={{ color: c('fg.muted') }}>
                    ↵
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );

    const scrollbar = (
      <div className="zv-scrollbar inplace-passthrough" data-inspect="scrollbar.track" aria-hidden="true">
        <span className="zv-scroll-mark" style={{ top: '22%', background: 'var(--zv-added)' }} />
        <span className="zv-scroll-mark" style={{ top: '44%', background: 'var(--zv-warning)' }} />
        <span className="zv-scroll-mark" style={{ top: '68%', background: 'var(--zv-modified)' }} />
        <span className="zv-scroll-thumb" data-inspect="scrollbar.thumb" />
      </div>
    );

    const hoverPopup = showPopups && (
      <div
        className="zv-hover-popup inplace-passthrough"
        data-inspect="bg.elevated"
        onClick={(e) => {
          e.stopPropagation();
          inspect('bg.elevated');
        }}
      >
        <div className="zv-popup-sig">
          <span style={{ color: c('syntax.keyword') }}>interface</span>{' '}
          <span style={{ color: c('syntax.type') }}>StandupPlan</span>
        </div>
        <div className="zv-popup-body">
          <div className="zv-popup-row">
            <span style={{ color: c('syntax.property') }}>owner</span>
            <span style={{ color: c('syntax.type') }}>string</span>
          </div>
          <div className="zv-popup-row">
            <span style={{ color: c('syntax.property') }}>attendees</span>
            <span style={{ color: c('syntax.type') }}>string[]</span>
          </div>
          <div className="zv-popup-row">
            <span style={{ color: c('syntax.property') }}>minutes</span>
            <span style={{ color: c('syntax.type') }}>number</span>
          </div>
        </div>
      </div>
    );

    if (editable) {
      return (
        <InPlaceEditor
          variant="zed"
          compact={compact}
          className="zv-editor"
          source={source}
          cursorOffset={cursorOffset}
          sampleId={sample.id}
          ariaLabel={`${sample.label} code editor`}
          inspectMode={inspectMode}
          inspectId="bg.base"
          onChange={onSourceChange}
          onCursorChange={onCursorChange}
          highlightPadding="6px 10px 8px 0"
          inputPadding={`6px 20px 8px ${compact ? 38 : 54}px`}
          fontSize={compact ? 9.5 : 12}
          lineHeight={compact ? 15.8 : 20.4}
          selectionColor={tok('bg.selection').bg ?? tok('bg.selection').color}
          overlay={
            <>
              {findBar}
              {scrollbar}
              {hoverPopup}
            </>
          }
        >
          {codeLines}
        </InPlaceEditor>
      );
    }

    return (
      <div className="zv-editor zv-editor-readonly" data-inspect="bg.base" onClick={() => inspect('bg.base')}>
        {findBar}
        {codeLines}
        {scrollbar}
        {hoverPopup}
      </div>
    );
  };

  const renderDiff = () => (
    <div className="zv-editor zv-diff" data-inspect="bg.base">
      <div className="zv-diff-head">
        <span style={{ color: 'var(--zv-fg)' }}>src/components/scheduler.tsx</span>
        <span className="zv-diff-stat" style={{ color: 'var(--zv-added)' }}>+24</span>
        <span className="zv-diff-stat" style={{ color: 'var(--zv-deleted)' }}>−5</span>
      </div>
      <div className="zv-lines">
        {DIFF_LINES.map((line, idx) => {
          const isActive = activeLine === line.num;
          return (
            <div
              key={idx}
              className={`zv-line ${isActive ? 'is-active' : ''} ${line.sign === '+' ? 'is-added' : line.sign === '-' ? 'is-deleted' : ''}`}
              onClick={() => setActiveLine(line.num)}
            >
              <div className="zv-gutter" data-inspect="bg.gutter">
                <span className="zv-diff-sign">{line.sign ?? ''}</span>
                <span className="zv-linenum" data-inspect="fg.lineNr" style={{ color: c('fg.lineNr') }}>
                  {line.num}
                </span>
              </div>
              <div className="zv-code">
                {line.tokens.map(([text, kind], i) => {
                  const tokenId = DIFF_TOKEN[kind] ?? 'fg.primary';
                  const val = tok(tokenId);
                  return (
                    <span
                      key={i}
                      data-inspect={tokenId}
                      className={selectedId === tokenId ? 'is-selected' : ''}
                      style={{
                        color: val.color,
                        fontWeight: val.bold ? 700 : undefined,
                        fontStyle: val.italic ? 'italic' : undefined,
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        inspect(tokenId);
                      }}
                    >
                      {text}
                    </span>
                  );
                })}
                {showWhitespace && <span className="zv-eol-dot" style={{ color: c('fg.muted') }}>↵</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className={`zed-window ${compact ? 'is-compact' : ''}`} style={vars}>
      {/* Title bar */}
      <div className="zv-titlebar" data-inspect="bg.chromeDeep" onClick={() => inspect('bg.chromeDeep')}>
        <div className="zv-title-left">
          <div className="zv-traffic" aria-hidden="true">
            <span style={{ background: '#ff5f57' }} />
            <span style={{ background: '#febc2e' }} />
            <span style={{ background: '#28c840' }} />
          </div>
          <div className="zv-project-pill">
            <span className="zv-brand-mark">more-coffee</span>
            <span className="zv-branch-sep">/</span>
            <span className="zv-branch">
              <GitBranch size={11} />
              <span>main</span>
            </span>
          </div>
        </div>
        <div className="zv-title-right">
          <div className="zv-avatars" aria-label="Collaborators">
            {AVATARS.map(([initials, bg]) => (
              <span key={initials} className="zv-avatar" style={{ background: bg }}>
                {initials}
              </span>
            ))}
          </div>
          <button
            type="button"
            className={`zv-icon-btn ${sharing ? 'is-active' : ''}`}
            title="Share workspace"
            onClick={(e) => {
              e.stopPropagation();
              setSharing((v) => !v);
            }}
          >
            <Share2 size={11} />
            <span className="zv-hide-compact">Share</span>
          </button>
          <Volume2 size={12} style={{ color: 'var(--zv-fg3)' }} />
          <Bell size={12} style={{ color: 'var(--zv-fg3)' }} />
          <span className="zv-avatar zv-avatar-me" style={{ background: 'var(--zv-success)' }}>LM</span>
        </div>
      </div>

      {/* Main 3-pane workspace */}
      <div className="zv-body">
        {/* Left Project Panel */}
        {!compact && showProjectPanel && (
          <aside className="zv-project" data-inspect="bg.surface" onClick={() => inspect('bg.surface')}>
            <div className="zv-project-head">
              <span>Project</span>
              <Ellipsis size={12} style={{ color: 'var(--zv-fg3)' }} />
            </div>
            <div className="zv-project-scroll">
              {PROJECT_TREE.map((node) => {
                const isActive = activeProjectId === node.id;
                const statusColor =
                  node.status === 'modified'
                    ? 'var(--zv-modified)'
                    : node.status === 'added' || node.status === 'untracked'
                      ? 'var(--zv-added)'
                      : undefined;
                return (
                  <button
                    type="button"
                    key={node.id}
                    data-inspect={isActive ? 'bg.selected' : undefined}
                    className={`zv-tree-row ${isActive ? 'is-active' : ''}`}
                    style={{ paddingLeft: 8 + node.depth * 11 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveProjectId(node.id);
                      if (node.tab) selectTab(node.tab);
                    }}
                  >
                    {node.folder ? (
                      <>
                        {node.expanded ? (
                          <ChevronDown size={10} style={{ color: 'var(--zv-fg3)' }} />
                        ) : (
                          <ChevronRight size={10} style={{ color: 'var(--zv-fg3)' }} />
                        )}
                        {node.expanded ? (
                          <FolderOpen size={12} style={{ color: 'var(--zv-fg2)' }} />
                        ) : (
                          <Folder size={12} style={{ color: 'var(--zv-fg2)' }} />
                        )}
                      </>
                    ) : (
                      <>
                        <span className="zv-tree-spacer" aria-hidden="true" />
                        {renderFileGlyph(node.kind, statusColor)}
                      </>
                    )}
                    <span
                      className="zv-tree-label"
                      style={{
                        color: statusColor ?? (isActive || node.folder ? 'var(--zv-fg)' : 'var(--zv-fg2)'),
                        fontWeight: isActive ? 500 : undefined,
                      }}
                    >
                      {node.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>
        )}

        {/* Center Editor Column */}
        <div className="zv-center">
          {/* Tab bar */}
          <div className="zv-tabbar" data-inspect="bg.chromeDeep">
            <div className="zv-nav-icons">
              <ArrowLeft size={12} style={{ color: 'var(--zv-fg2)' }} />
              <ArrowRight size={12} style={{ color: 'var(--zv-fg3)' }} />
            </div>
            <div className="zv-tabs" role="tablist" aria-label="Editor tabs">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'scheduler'}
                data-inspect={tab === 'scheduler' ? 'bg.active' : undefined}
                className={`zv-tab zv-tab-extra ${tab === 'scheduler' ? 'is-active' : ''}`}
                onClick={() => selectTab('scheduler')}
              >
                <FileCode2 size={11} style={{ color: 'var(--zv-accent)' }} />
                <span>scheduler.tsx</span>
                {tab === 'scheduler' && <X size={10} className="zv-tab-close" />}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'catware'}
                data-inspect={tab === 'catware' ? 'bg.active' : undefined}
                className={`zv-tab ${tab === 'catware' ? 'is-active' : ''}`}
                onClick={() => selectTab('catware')}
              >
                <FileCode2 size={11} style={{ color: 'var(--zv-modified)' }} />
                <span>{sample.filename.split('/').pop()}</span>
                {tab === 'catware' ? (
                  <X size={10} className="zv-tab-close" />
                ) : (
                  <span className="zv-tab-dirty" style={{ background: 'var(--zv-accent)' }} />
                )}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'diff'}
                data-inspect={tab === 'diff' ? 'bg.active' : undefined}
                className={`zv-tab ${tab === 'diff' ? 'is-active' : ''}`}
                onClick={() => selectTab('diff')}
              >
                <GitBranch size={11} style={{ color: 'var(--zv-added)' }} />
                <span>Uncommitted Changes</span>
              </button>
            </div>
            <div className="zv-tab-actions">
              <Plus size={12} />
              <Columns2 size={12} />
              <Maximize2 size={11} />
            </div>
          </div>

          {/* Breadcrumb toolbar */}
          <div className="zv-crumbs" data-inspect="bg.surface">
            <div className="zv-crumb-path">
              {activeCrumbSegments.map((seg, i) => (
                <span key={seg} className="zv-crumb-seg">
                  {i > 0 && <ChevronRight size={10} style={{ color: 'var(--zv-fg3)' }} />}
                  <span style={{ color: i === activeCrumbSegments.length - 1 ? 'var(--zv-fg)' : 'var(--zv-fg2)' }}>
                    {seg}
                  </span>
                </span>
              ))}
            </div>
            <div className="zv-crumb-icons">
              <button
                type="button"
                className={`zv-crumb-btn ${showFindBar ? 'is-active' : ''}`}
                title="Find in file"
                onClick={() => setShowFindBar((v) => !v)}
              >
                <Search size={11} />
              </button>
              <Ellipsis size={12} />
            </div>
          </div>

          <div className="zv-main">
            {tab === 'diff' ? renderDiff() : renderCodeLines()}
          </div>
        </div>

        {/* Right Git Panel */}
        {!compact && showGitPanel && (
          <aside className="zv-git" data-inspect="bg.surface">
            <div className="zv-git-head">
              <span className="zv-git-count">
                <strong>9</strong> Changes
              </span>
              <button
                type="button"
                className="zv-stage-all"
                onClick={() => {
                  const next: Record<string, boolean> = {};
                  for (const file of GIT_FILES) {
                    if (!file.folder) next[file.path] = true;
                  }
                  setStaged(next);
                }}
              >
                Stage All
              </button>
            </div>
            <div className="zv-git-scroll">
              <div className="zv-git-section">Tracked</div>
              {GIT_FILES.filter((f) => f.group === 'tracked').map((file) => {
                const isActive = activeFile === file.path;
                const statusColor =
                  file.status === 'modified'
                    ? 'var(--zv-modified)'
                    : file.status === 'added'
                      ? 'var(--zv-added)'
                      : 'var(--zv-deleted)';
                return (
                  <div
                    key={`${file.group}-${file.path}`}
                    data-inspect={isActive ? 'bg.selected' : undefined}
                    className={`zv-file-row ${isActive ? 'is-active' : ''}`}
                    style={{
                      paddingLeft: 10 + file.depth * 12,
                      background: isActive ? 'var(--zv-selected)' : undefined,
                    }}
                    onClick={() => setActiveFile(file.path)}
                  >
                    {file.folder ? (
                      file.path === 'src' || file.path === 'utils' ? (
                        <FolderOpen size={12} style={{ color: 'var(--zv-fg2)' }} />
                      ) : (
                        <Folder size={12} style={{ color: 'var(--zv-fg2)' }} />
                      )
                    ) : (
                      <FileCode2 size={12} style={{ color: statusColor }} />
                    )}
                    <span style={{ color: file.folder ? 'var(--zv-fg)' : 'var(--zv-fg2)' }}>{file.path}</span>
                    {file.status && (
                      <span className="zv-status-letter" style={{ color: statusColor }}>
                        {file.status === 'modified' ? 'M' : file.status === 'added' ? 'A' : 'D'}
                      </span>
                    )}
                    {!file.folder && (
                      <button
                        type="button"
                        className={`zv-check ${staged[file.path] ? 'is-checked' : ''}`}
                        aria-label={`Stage ${file.path}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setStaged((prev) => ({ ...prev, [file.path]: !prev[file.path] }));
                        }}
                      >
                        {staged[file.path] && <Check size={9} />}
                      </button>
                    )}
                  </div>
                );
              })}
              <div className="zv-git-section">Untracked</div>
              {GIT_FILES.filter((f) => f.group === 'untracked').map((file) => {
                const isActive = activeFile === file.path;
                return (
                  <div
                    key={`${file.group}-${file.path}`}
                    data-inspect={isActive ? 'bg.selected' : undefined}
                    className={`zv-file-row ${isActive ? 'is-active' : ''}`}
                    style={{
                      paddingLeft: 10 + file.depth * 12,
                      background: isActive ? 'var(--zv-selected)' : undefined,
                    }}
                    onClick={() => setActiveFile(file.path)}
                  >
                    {file.folder ? (
                      <Folder size={12} style={{ color: 'var(--zv-fg2)' }} />
                    ) : (
                      <FilePlus2 size={12} style={{ color: 'var(--zv-added)' }} />
                    )}
                    <span style={{ color: file.folder ? 'var(--zv-fg)' : 'var(--zv-fg2)' }}>{file.path}</span>
                    {!file.folder && (
                      <button
                        type="button"
                        className={`zv-check ${staged[file.path] ? 'is-checked' : ''}`}
                        aria-label={`Stage ${file.path}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setStaged((prev) => ({ ...prev, [file.path]: !prev[file.path] }));
                        }}
                      >
                        {staged[file.path] && <Check size={9} />}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="zv-git-bottom" onClick={stop}>
              <div className="zv-repo-row">
                <span style={{ color: 'var(--zv-fg3)' }}>⑂ more-coffee</span>
                <button type="button" className="zv-fetch">Fetch</button>
              </div>
              <textarea
                aria-label="Commit message"
                placeholder="Enter commit message"
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
              />
              <div className="zv-commit-row">
                <span className="zv-commit-icon">…</span>
                <button
                  type="button"
                  className="zv-commit-btn"
                  disabled={stagedCount === 0}
                  onClick={() => {
                    setCommitted(true);
                    setCommitMessage('');
                  }}
                >
                  Commit Tracked
                </button>
              </div>
              <div className="zv-git-status">
                <span>{committed ? 'Committed staged changes' : 'Fixed the thing that broke the thing'}</span>
                <span style={{ color: 'var(--zv-fg3)' }}>↺</span>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Status bar */}
      <div className="zv-statusbar" data-inspect="bg.chromeDeep">
        <div className="zv-status-left">
          {!compact && (
            <span className="zv-dock-icons">
              <button
                type="button"
                className={`zv-dock-btn ${showProjectPanel ? 'is-active' : ''}`}
                title="Toggle Project panel"
                onClick={() => setShowProjectPanel((v) => !v)}
              >
                <FolderTree size={11} />
              </button>
              <button
                type="button"
                className={`zv-dock-btn ${showGitPanel ? 'is-active' : ''}`}
                title="Toggle Git panel"
                onClick={() => setShowGitPanel((v) => !v)}
              >
                <GitBranch size={11} />
              </button>
              <span className="zv-dock-btn" aria-hidden="true">
                <Terminal size={11} />
              </span>
            </span>
          )}
          <button
            type="button"
            className="zv-mode"
            data-inspect={modeToken}
            title="Cycle Vim mode"
            style={{
              background: modeTok.bg ?? modeTok.color,
              color: modeTok.color,
            }}
            onClick={(e) => {
              e.stopPropagation();
              setVimMode((m) => (m === 'normal' ? 'insert' : m === 'insert' ? 'visual' : 'normal'));
            }}
          >
            {modeLabel}
          </button>
          <span className="zv-status-item" data-inspect="status.error" style={{ color: 'var(--zv-error)' }}>
            <CircleAlert size={11} /> {errorCount}
          </span>
          <span className="zv-status-item" data-inspect="status.warning" style={{ color: 'var(--zv-warning)' }}>
            <TriangleAlert size={11} /> {warningCount}
          </span>
          <span className="zv-status-item" data-inspect="status.info" style={{ color: 'var(--zv-info)' }}>
            <Info size={11} /> {infoCount}
          </span>
          {committed && (
            <span className="zv-status-item" style={{ color: 'var(--zv-success)' }}>
              <Check size={11} /> committed
            </span>
          )}
        </div>
        <div className="zv-status-right">
          <span className="zv-status-item">Ln {cursor.line}, Col {cursor.column + 1}</span>
          <span className="zv-status-item">Spaces: {indentStep}</span>
          <span className="zv-status-item">UTF-8</span>
          <span className="zv-status-item" data-inspect="fg.accent" style={{ color: 'var(--zv-accent)' }}>
            {language}
          </span>
          <Sparkles size={11} style={{ color: 'var(--zv-fg3)' }} />
          <Bell size={11} style={{ color: 'var(--zv-fg3)' }} />
        </div>
      </div>
    </div>
  );
}
