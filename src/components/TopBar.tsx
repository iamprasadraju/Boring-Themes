import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Dices,
  Link2,
  Moon,
  Redo2,
  RotateCcw,
  Search,
  SquareDashedMousePointer,
  Sun,
  Undo2,
  Upload,
} from 'lucide-react';
import { PRESETS } from '../core/presets';
import type { LibraryItem } from '../core/library';
import type { SidebarPanel } from '../core/groups';
import type { CanonicalTheme } from '../core/schema';
import { SAMPLES, type SampleId } from '../samples/codeSamples';
import type { PreviewMode } from './RightPane/PreviewPane';
import type { ImportTab } from './Dialogs';

interface TopBarProps {
  theme: CanonicalTheme;
  family: string;
  library: LibraryItem[];
  isDirty: boolean;
  canExport: boolean;
  canUndo: boolean;
  canRedo: boolean;
  shellMode: 'dark' | 'light';
  inspectMode: boolean;
  activePanel: SidebarPanel;
  onPanelChange: (panel: SidebarPanel) => void;
  previewMode: PreviewMode;
  onPreviewModeChange: (mode: PreviewMode) => void;
  sampleId: SampleId;
  onSampleChange: (id: SampleId) => void;
  hasCustomCode: boolean;
  onResetCustomCode: () => void;
  showPopups: boolean;
  showDiagnostics: boolean;
  showWhitespace: boolean;
  onTogglePopups: () => void;
  onToggleDiagnostics: () => void;
  onToggleWhitespace: () => void;
  onToggleShell: () => void;
  onToggleInspect: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onLoadPreset: (preset: CanonicalTheme) => void;
  onLoadLibraryItem: (item: LibraryItem) => void;
  onRandomTheme: () => void;
  onResetChanges: () => void;
  onOpenSave: () => void;
  onOpenExport: () => void;
  onOpenImport: (tab: ImportTab) => void;
  onNotify: (msg: string) => void;
}

const PREVIEW_OPTIONS: Array<{ id: PreviewMode; label: string; title: string }> = [
  { id: 'zed', label: 'Zed', title: 'Zed (2)' },
  { id: 'helix', label: 'Helix', title: 'Helix (1)' },
  { id: 'vim', label: 'Vim', title: 'Vim (3)' },
  { id: 'split', label: 'Split', title: 'Split 3-up (4)' },
  { id: 'output', label: 'Output', title: 'Output (5)' },
];

const SAMPLE_SHORT: Record<SampleId, string> = {
  rust: 'Rust',
  typescript: 'TS',
  python: 'Py',
  markdown: 'MD',
};

interface ThemeGroup {
  family: string;
  items: LibraryItem[];
}

export function TopBar({
  theme,
  family,
  library,
  isDirty,
  canExport,
  canUndo,
  canRedo,
  shellMode,
  inspectMode,
  activePanel,
  onPanelChange,
  previewMode,
  onPreviewModeChange,
  sampleId,
  onSampleChange,
  hasCustomCode,
  onResetCustomCode,
  showPopups,
  showDiagnostics,
  showWhitespace,
  onTogglePopups,
  onToggleDiagnostics,
  onToggleWhitespace,
  onToggleShell,
  onToggleInspect,
  onUndo,
  onRedo,
  onLoadPreset,
  onLoadLibraryItem,
  onRandomTheme,
  onResetChanges,
  onOpenSave,
  onOpenExport,
  onOpenImport,
  onNotify,
}: TopBarProps) {
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [themeQuery, setThemeQuery] = useState('');
  const [submenu, setSubmenu] = useState<{ family: string; top: number } | null>(null);
  const [themeMenuTop, setThemeMenuTop] = useState(82);
  const [importMenuOpen, setImportMenuOpen] = useState(false);
  const [importPos, setImportPos] = useState({ top: 82, right: 68 });

  const themeBtnRef = useRef<HTMLButtonElement>(null);
  const importBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isDirty) {
      setThemeMenuOpen(false);
      setSubmenu(null);
    }
  }, [isDirty]);

  useEffect(() => {
    if (!themeMenuOpen && !importMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setThemeMenuOpen(false);
        setSubmenu(null);
        setImportMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [themeMenuOpen, importMenuOpen]);

  const closeAllMenus = () => {
    setThemeMenuOpen(false);
    setSubmenu(null);
    setImportMenuOpen(false);
  };

  const filteredPresets = useMemo(() => {
    const q = themeQuery.trim().toLowerCase();
    if (!q) return PRESETS;
    return PRESETS.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.appearance.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q),
    );
  }, [themeQuery]);

  const customGroups = useMemo<ThemeGroup[]>(() => {
    const q = themeQuery.trim().toLowerCase();
    const map = new Map<string, LibraryItem[]>();
    for (const item of library) {
      const matches =
        !q || item.family.toLowerCase().includes(q) || item.name.toLowerCase().includes(q);
      if (!matches) continue;
      const list = map.get(item.family) ?? [];
      list.push(item);
      map.set(item.family, list);
    }
    return [...map.entries()]
      .map(([groupFamily, items]) => ({ family: groupFamily, items }))
      .sort((a, b) => a.family.localeCompare(b.family));
  }, [library, themeQuery]);

  const activeSubmenu = submenu
    ? customGroups.find((g) => g.family === submenu.family) ?? null
    : null;

  const openThemeMenu = () => {
    const rect = themeBtnRef.current?.getBoundingClientRect();
    if (rect) setThemeMenuTop(Math.round(rect.bottom + 5));
    setImportMenuOpen(false);
    setSubmenu(null);
    if (!themeMenuOpen) setThemeQuery('');
    setThemeMenuOpen(!themeMenuOpen);
  };

  const toggleImportMenu = () => {
    if (!importMenuOpen) {
      const rect = importBtnRef.current?.getBoundingClientRect();
      if (rect) {
        setImportPos({
          top: rect.bottom + 2,
          right: Math.max(8, window.innerWidth - rect.right),
        });
      }
      setThemeMenuOpen(false);
      setSubmenu(null);
    }
    setImportMenuOpen((v) => !v);
  };

  const presetActive = (preset: CanonicalTheme) =>
    !isDirty &&
    theme.id === preset.id &&
    theme.name === preset.name &&
    theme.appearance === preset.appearance;

  const itemActive = (item: LibraryItem) =>
    !isDirty &&
    theme.id === item.doc.active.id &&
    theme.name === item.name &&
    theme.appearance === item.appearance;

  const handlePreset = (preset: CanonicalTheme) => {
    onLoadPreset(preset);
    closeAllMenus();
    onNotify(`Loaded ${preset.name} (${preset.appearance})`);
  };

  const handleLibraryItem = (item: LibraryItem) => {
    onLoadLibraryItem(item);
    closeAllMenus();
    onNotify(`Loaded ${item.family} / ${item.name}`);
  };

  const openSubmenu = (groupFamily: string, rect: DOMRect) => {
    setSubmenu({
      family: groupFamily,
      top: Math.max(88, Math.min(rect.top - 6, window.innerHeight - 250)),
    });
  };

  const hasMenusOpen = themeMenuOpen || importMenuOpen;

  return (
    <header className="topbar">
      <div className="header-left">
        <div className="header-tabs" role="tablist" aria-label="Token panel">
          {(
            [
              ['interface', 'Interface'],
              ['syntax', 'Syntax'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activePanel === id}
              className={`header-tab ${activePanel === id ? 'is-active' : ''}`}
              onClick={() => onPanelChange(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="header-main">
        {isDirty ? (
          <div className="dirty-actions">
            <button type="button" className="reset-btn" onClick={onResetChanges}>
              Reset
            </button>
            <button type="button" className="save-changes-btn" onClick={onOpenSave}>
              Save Changes
            </button>
          </div>
        ) : (
          <button
            ref={themeBtnRef}
            type="button"
            className={`theme-trigger ${themeMenuOpen ? 'is-open' : ''}`}
            aria-haspopup="dialog"
            aria-expanded={themeMenuOpen}
            onClick={openThemeMenu}
          >
            <span className="theme-family">{family}</span>
            <span className="theme-slash">/</span>
            <span className="theme-name">{theme.name}</span>
            <ChevronDown size={14} className="theme-chevron" />
          </button>
        )}
        <button
          type="button"
          className="random-theme-btn"
          title="Generate a random theme"
          aria-label="Generate a random theme"
          onClick={() => {
            closeAllMenus();
            onRandomTheme();
          }}
        >
          <Dices size={14} aria-hidden="true" />
          <span>Random</span>
        </button>
      </div>

      <div className="header-right">
        <div className="topbar-controls" aria-label="Preview controls">
          <div className="bar-group" role="group" aria-label="Preview mode">
            {PREVIEW_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`bar-pill ${previewMode === option.id ? 'is-active' : ''}`}
                aria-pressed={previewMode === option.id}
                title={option.title}
                onClick={() => onPreviewModeChange(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>

          <span className="bar-divider" aria-hidden="true" />

          <div className="bar-group" role="group" aria-label="Code sample">
            {SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                className={`bar-pill ${sampleId === sample.id ? 'is-active' : ''}`}
                aria-pressed={sampleId === sample.id}
                title={`${sample.label} (${sample.filename})`}
                onClick={() => onSampleChange(sample.id)}
              >
                {SAMPLE_SHORT[sample.id]}
              </button>
            ))}
            {hasCustomCode && (
              <>
                <span className="bar-group-sep" aria-hidden="true" />
                <button
                  type="button"
                  className="bar-pill bar-reset-code"
                  title="Restore default sample code"
                  aria-label="Reset sample code"
                  onClick={onResetCustomCode}
                >
                  <RotateCcw size={11} aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </>
            )}
          </div>

          <span className="bar-divider" aria-hidden="true" />

          <div className="bar-toggles" role="group" aria-label="Overlays">
            {(
              [
                ['Popups', 'Popups', showPopups, onTogglePopups],
                ['Diag', 'Diagnostics', showDiagnostics, onToggleDiagnostics],
                ['Spaces', 'Whitespace', showWhitespace, onToggleWhitespace],
              ] as const
            ).map(([shortLabel, fullLabel, active, toggle]) => (
              <button
                key={fullLabel}
                type="button"
                role="switch"
                aria-checked={active}
                aria-label={fullLabel}
                title={fullLabel}
                className={`bar-toggle ${active ? 'is-on' : ''}`}
                onClick={toggle}
              >
                <span className="bar-toggle-dot" aria-hidden="true" />
                <span>{shortLabel}</span>
              </button>
            ))}
          </div>
        </div>

        <span className="header-divider" aria-hidden="true" />

        <button
          type="button"
          className="icon-btn"
          title={shellMode === 'dark' ? 'Switch to light shell' : 'Switch to dark shell'}
          aria-label={shellMode === 'dark' ? 'Switch to light shell' : 'Switch to dark shell'}
          onClick={onToggleShell}
        >
          {shellMode === 'dark' ? <Moon size={15} /> : <Sun size={15} />}
        </button>
        <button
          type="button"
          className={`icon-btn icon-btn-inspect ${inspectMode ? 'is-active' : ''}`}
          title={inspectMode ? 'Exit inspect mode' : 'Inspect tokens in the preview'}
          aria-label="Toggle inspect mode"
          aria-pressed={inspectMode}
          onClick={onToggleInspect}
        >
          <SquareDashedMousePointer size={16} />
        </button>
        <span className="header-divider" aria-hidden="true" />
        <button
          type="button"
          className="icon-btn"
          title="Undo (⌘Z)"
          aria-label="Undo"
          disabled={!canUndo}
          onClick={onUndo}
        >
          <Undo2 size={15} />
        </button>
        <button
          type="button"
          className="icon-btn"
          title="Redo (⇧⌘Z)"
          aria-label="Redo"
          disabled={!canRedo}
          onClick={onRedo}
        >
          <Redo2 size={15} />
        </button>
        <span className="header-divider" aria-hidden="true" />
        <button
          ref={importBtnRef}
          type="button"
          className={`header-text-btn ${importMenuOpen ? 'is-open' : ''}`}
          aria-haspopup="menu"
          aria-expanded={importMenuOpen}
          onClick={toggleImportMenu}
        >
          Import
        </button>
        <button
          type="button"
          className="header-text-btn"
          disabled={!canExport}
          title={canExport ? 'Export theme' : 'Modify the theme to enable exporting'}
          onClick={() => {
            closeAllMenus();
            onOpenExport();
          }}
        >
          Export
        </button>
      </div>

      {hasMenusOpen && <div className="menu-dismiss menu-dismiss-top" onMouseDown={closeAllMenus} />}

      {themeMenuOpen && (
        <>
          <div
            className="theme-menu"
            style={{ left: 408, top: themeMenuTop }}
            role="dialog"
            aria-label="Theme selector"
          >
            <div className="menu-search">
              <Search size={14} />
              <input
                autoFocus
                placeholder="Filter themes..."
                aria-label="Filter themes"
                value={themeQuery}
                onChange={(e) => setThemeQuery(e.target.value)}
              />
            </div>
            <div className="menu-scroll">
              {filteredPresets.length > 0 && (
                <>
                  <div className="menu-section-label">Built-In</div>
                  {filteredPresets.map((preset) => {
                    const swatches = [
                      preset.tokens['bg.base']?.color,
                      preset.tokens['fg.primary']?.color,
                      preset.tokens['syntax.keyword']?.color,
                      preset.tokens['fg.accent']?.color,
                    ];
                    return (
                      <button
                        type="button"
                        key={preset.id}
                        className={`theme-menu-row ${presetActive(preset) ? 'is-active' : ''}`}
                        onClick={() => handlePreset(preset)}
                      >
                        <span className="preset-swatches" aria-hidden="true">
                          {swatches.map((color, i) => (
                            <span key={i} style={{ background: color ?? '#888' }} />
                          ))}
                        </span>
                        <span className="theme-menu-row-text">
                          <span className="theme-menu-name">{preset.name}</span>
                          <span className="theme-menu-meta">
                            {preset.appearance === 'dark' ? 'Dark' : 'Light'} · Boring
                          </span>
                        </span>
                        {presetActive(preset) && <Check size={14} className="menu-check" />}
                      </button>
                    );
                  })}
                </>
              )}

              {customGroups.length > 0 && (
                <>
                  <div className="menu-section-label">Your Themes</div>
                  {customGroups.map((group) => {
                    const first = group.items[0];
                    const swatches = [
                      first.doc.active.tokens['bg.base']?.color,
                      first.doc.active.tokens['fg.primary']?.color,
                      first.doc.active.tokens['syntax.keyword']?.color,
                      first.doc.active.tokens['fg.accent']?.color,
                    ];
                    const isOpen = submenu?.family === group.family;
                    return (
                      <button
                        type="button"
                        key={group.family}
                        className={`theme-menu-row family-row ${isOpen ? 'is-active' : ''}`}
                        onMouseEnter={(e) => openSubmenu(group.family, e.currentTarget.getBoundingClientRect())}
                        onClick={(e) => openSubmenu(group.family, e.currentTarget.getBoundingClientRect())}
                      >
                        <span className="preset-swatches" aria-hidden="true">
                          {swatches.map((color, i) => (
                            <span key={i} style={{ background: color ?? '#888' }} />
                          ))}
                        </span>
                        <span className="theme-menu-row-text">
                          <span className="theme-menu-name">{group.family}</span>
                          <span className="theme-menu-meta">
                            {group.items.length} {group.items.length === 1 ? 'theme' : 'themes'}
                          </span>
                        </span>
                        <ChevronRight size={14} className="menu-chevron" />
                      </button>
                    );
                  })}
                </>
              )}

              {filteredPresets.length === 0 && customGroups.length === 0 && (
                <div className="menu-empty">No themes match “{themeQuery.trim()}”.</div>
              )}
              {themeQuery.trim() === '' && library.length === 0 && (
                <div className="menu-empty menu-empty-hint">
                  Saved themes appear here after you use Save Changes.
                </div>
              )}
            </div>
          </div>

          {activeSubmenu && submenu && (
            <div
              className="theme-submenu"
              style={{
                left: Math.max(8, Math.min(728, window.innerWidth - 212)),
                top: submenu.top,
              }}
              role="menu"
              aria-label={`${activeSubmenu.family} themes`}
            >
              <div className="submenu-title">{activeSubmenu.family}</div>
              {activeSubmenu.items.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  role="menuitem"
                  className={`theme-submenu-row ${itemActive(item) ? 'is-active' : ''}`}
                  onClick={() => handleLibraryItem(item)}
                >
                  <span className="theme-menu-row-text">
                    <span className="theme-menu-name">{item.name}</span>
                    <span className="theme-menu-meta">
                      {item.appearance === 'dark' ? 'Dark' : 'Light'}
                    </span>
                  </span>
                  {itemActive(item) && <Check size={13} className="menu-check" />}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {importMenuOpen && (
        <div
          className="import-menu"
          style={{ top: importPos.top, right: importPos.right }}
          role="menu"
          aria-label="Import theme"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              closeAllMenus();
              onOpenImport('url');
            }}
          >
            <Link2 size={13} />
            <span>From URL</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              closeAllMenus();
              onOpenImport('file');
            }}
          >
            <Upload size={13} />
            <span>From File</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              closeAllMenus();
              onOpenImport('code');
            }}
          >
            <Code2 size={13} />
            <span>From Code</span>
          </button>
        </div>
      )}
    </header>
  );
}
