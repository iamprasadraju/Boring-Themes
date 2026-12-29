import { useCallback, useEffect, useRef, useState } from 'react';
import { MonitorSmartphone, Share2 } from 'lucide-react';
import { groupForToken, type SidebarPanel } from '../core/groups';
import type { LibraryItem } from '../core/library';
import {
  resolveToken,
  type CanonicalTheme,
  type EditorId,
  type ThemeDocument,
  type TokenValue,
} from '../core/schema';
import { encodeThemeToHash } from '../core/urlState';
import { SAMPLES, type SampleId } from '../samples/codeSamples';
import { sampleSource } from '../samples/tokenize';
import { useThemeStore } from '../state/themeStore';
import { ColorPopover } from './ColorPopover';
import { ImportDialog, MappingDialog, SaveDialog, type ImportTab } from './Dialogs';
import { ExportModal } from './ExportModal';
import { InstallPage } from './InstallPage';
import { PreviewPane, type PreviewMode } from './RightPane/PreviewPane';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

const SHELL_STORAGE_KEY = 'boring-themes:v2:shell';
type AppPage = 'builder' | 'install';

function readInitialPage(): AppPage {
  try {
    return new URLSearchParams(window.location.search).get('page') === 'install'
      ? 'install'
      : 'builder';
  } catch {
    return 'builder';
  }
}

interface PickerState {
  tokenId: string;
  field: 'color' | 'bg';
  top: number;
}

export function App() {
  const store = useThemeStore();

  const [selectedId, setSelectedId] = useState('bg.base');
  const [activePanel, setActivePanel] = useState<SidebarPanel>('interface');
  const [query, setQuery] = useState('');
  const [activeScope, setActiveScope] = useState<'all' | EditorId>('all');
  const [onlyOverrides, setOnlyOverrides] = useState(false);
  const [revealNonce, setRevealNonce] = useState(0);

  const [previewMode, setPreviewMode] = useState<PreviewMode>('zed');
  const [sampleId, setSampleId] = useState<SampleId>('rust');
  const [sampleVersion, setSampleVersion] = useState(0);
  const [customSources, setCustomSources] = useState<Partial<Record<SampleId, string>>>({});
  const customSource = customSources[sampleId] ?? null;
  const [showPopups, setShowPopups] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(true);
  const [showWhitespace, setShowWhitespace] = useState(false);
  const [inspectMode, setInspectMode] = useState(false);

  const [picker, setPicker] = useState<PickerState | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [importTab, setImportTab] = useState<ImportTab | null>(null);
  const [mappingOpen, setMappingOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [shellMode, setShellMode] = useState<'dark' | 'light'>(() => {
    try {
      const saved = window.localStorage.getItem(SHELL_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore unavailable storage
    }
    return 'dark';
  });

  const [page, setPage] = useState<AppPage>(readInitialPage);

  const navigate = useCallback((next: AppPage) => {
    setPage(next);
    setPicker(null);
    try {
      const url = new URL(window.location.href);
      if (next === 'install') url.searchParams.set('page', 'install');
      else url.searchParams.delete('page');
      window.history.pushState(null, '', `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // ignore history errors
    }
  }, []);

  useEffect(() => {
    const onPopState = () => setPage(readInitialPage());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const searchRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2300);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-shell', shellMode);
    try {
      window.localStorage.setItem(SHELL_STORAGE_KEY, shellMode);
    } catch {
      // ignore unavailable storage
    }
  }, [shellMode]);

  const anyDialog = exportOpen || saveOpen || importTab !== null || mappingOpen;

  const handleInspect = useCallback((tokenId: string) => {
    setSelectedId(tokenId);
    const group = groupForToken(tokenId);
    if (group) setActivePanel(group.panel);
    setQuery('');
    setOnlyOverrides(false);
    setPicker(null);
    setRevealNonce((n) => n + 1);
  }, []);

  const handleOpenPicker = useCallback(
    (tokenId: string, field: 'color' | 'bg', rect: DOMRect) => {
      setSelectedId(tokenId);
      const popoverHeight = 368;
      const top = Math.max(88, Math.min(rect.top - 4, window.innerHeight - popoverHeight - 8));
      setPicker({ tokenId, field, top });
    },
    [],
  );

  const handleResetToken = useCallback(
    (tokenId: string) => {
      if (activeScope !== 'all') {
        store.resetOverride(tokenId, activeScope);
        notify(`Reset ${activeScope} override for ${tokenId}`);
      } else {
        const baseVal = store.baseTheme.tokens[tokenId] ?? { color: '#888888' };
        store.setToken(tokenId, baseVal);
        notify('Reset to saved color');
      }
    },
    [activeScope, store, notify],
  );

  const handleResetAllOverrides = useCallback(
    (editor?: EditorId) => {
      store.resetAllOverrides(editor);
      notify(editor ? `Reset all ${editor} overrides` : 'Reset all editor overrides');
    },
    [store, notify],
  );

  const handleLoadPreset = useCallback(
    (preset: CanonicalTheme) => {
      store.loadPreset(preset);
      setPicker(null);
      setActiveScope('all');
      setOnlyOverrides(false);
    },
    [store],
  );

  const handleLoadLibraryItem = useCallback(
    (item: LibraryItem) => {
      store.loadTheme(item.doc, 'custom');
      setPicker(null);
      setActiveScope('all');
      setOnlyOverrides(false);
    },
    [store],
  );

  const handleImport = useCallback(
    (doc: ThemeDocument) => {
      store.importTheme(doc);
      setPicker(null);
      setActiveScope('all');
      setOnlyOverrides(false);
      setQuery('');
      notify(`Imported ${doc.active.name}`);
    },
    [store, notify],
  );

  const handleSave = useCallback(
    (family: string, name: string, appearance: 'dark' | 'light') => {
      store.saveTheme(family, name, appearance);
      setSaveOpen(false);
      setPicker(null);
      notify(`Saved ${family} / ${name}`);
    },
    [store, notify],
  );

  const handleResetChanges = useCallback(() => {
    store.resetChanges();
    setPicker(null);
    notify('Changes reset to saved theme');
  }, [store, notify]);

  const handlePickerChange = useCallback(
    (hex: string) => {
      if (!picker) return;
      const editor = activeScope === 'all' ? undefined : activeScope;
      const patch: Partial<TokenValue> = picker.field === 'bg' ? { bg: hex } : { color: hex };
      store.setToken(picker.tokenId, patch, editor);
    },
    [picker, activeScope, store],
  );

  const handlePickerReset = useCallback(
    (field: 'color' | 'bg') => {
      if (!picker) return;
      const editor = activeScope === 'all' ? undefined : activeScope;
      const baseResolved = resolveToken(store.baseTheme, picker.tokenId, editor);
      if (editor) {
        if (field === 'color') {
          const override = store.theme.overrides[editor]?.[picker.tokenId];
          const keys = override ? Object.keys(override) : [];
          if (keys.length <= 1) store.resetOverride(picker.tokenId, editor);
          else store.setToken(picker.tokenId, { color: baseResolved.color }, editor);
        } else {
          store.setToken(picker.tokenId, { bg: baseResolved.bg }, editor);
        }
      } else {
        if (field === 'color') {
          store.setToken(picker.tokenId, { color: baseResolved.color });
        } else {
          store.setToken(picker.tokenId, { bg: baseResolved.bg });
        }
      }
      notify('Reset to saved color');
    },
    [picker, activeScope, store, notify],
  );

  const handleShare = useCallback(async () => {
    const hash = encodeThemeToHash(store.doc);
    const url = `${window.location.origin}${window.location.pathname}${hash}`;
    window.history.replaceState(null, '', hash);
    try {
      await navigator.clipboard.writeText(url);
      notify('Shareable URL copied to clipboard');
    } catch {
      notify('URL updated in the address bar');
    }
  }, [store.doc, notify]);

  const handleScopeChange = useCallback((scope: 'all' | EditorId) => {
    setActiveScope(scope);
    if (scope === 'all') setOnlyOverrides(false);
  }, []);

  const handlePreviewModeChange = useCallback((mode: PreviewMode) => {
    setPreviewMode(mode);
  }, []);

  const handleCustomSourceChange = useCallback((id: SampleId, source: string) => {
    const base = SAMPLES.find((sample) => sample.id === id) ?? SAMPLES[0];
    const helper = sampleSource(base);
    setCustomSources((prev) => {
      const next = { ...prev };
      if (source === helper) delete next[id];
      else next[id] = source;
      return next;
    });
  }, []);

  const handleResetCustomSource = useCallback(
    (id: SampleId) => {
      setCustomSources((prev) => {
        if (prev[id] === undefined) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
      notify('Restored default sample code');
    },
    [notify],
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (anyDialog || page !== 'builder') return;
        e.preventDefault();
        window.setTimeout(() => {
          searchRef.current?.focus();
          searchRef.current?.select();
        }, 0);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        if (anyDialog || page !== 'builder') return;
        e.preventDefault();
        setSaveOpen(true);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !inInput) {
        if (anyDialog || page !== 'builder') return;
        e.preventDefault();
        if (e.shiftKey) store.redo();
        else store.undo();
        return;
      }

      if (!inInput && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (anyDialog || page !== 'builder') return;
        if (e.key === '1') setPreviewMode('helix');
        else if (e.key === '2') setPreviewMode('zed');
        else if (e.key === '3') setPreviewMode('vim');
        else if (e.key === '4') setPreviewMode('split');
        else if (e.key === '5') setPreviewMode('output');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [anyDialog, page, store.undo, store.redo]);

  return (
    <>
      <div className="mobile-notice">
        <div className="mobile-notice-card">
          <div className="mobile-notice-icon">
            <MonitorSmartphone size={26} />
          </div>
          <h1>Theme Builder is Desktop-only</h1>
          <p>
            Open boring-themes on a larger screen (768px or wider) to customize and preview your
            theme across Helix, Zed, and Vim.
          </p>
        </div>
      </div>

      <div className="builder">
        <nav className="site-nav" aria-label="Site header">
          <button
            type="button"
            className="site-nav-brand"
            onClick={() => navigate('builder')}
            title="Go to Theme Builder"
          >
            <div className="site-nav-logo" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect className="site-logo-frame" x="1.5" y="1.5" width="25" height="25" rx="6.5" strokeWidth="1.2" />
                <rect className="site-logo-kw" x="6" y="8" width="4.5" height="2.4" rx="1.2" />
                <rect className="site-logo-fn" x="12" y="8" width="8.5" height="2.4" rx="1.2" />
                <rect className="site-logo-str" x="8.5" y="12.8" width="7" height="2.4" rx="1.2" />
                <rect className="site-logo-num" x="17" y="12.8" width="5" height="2.4" rx="1.2" />
                <rect className="site-logo-mut" x="6" y="17.6" width="5" height="2.4" rx="1.2" />
                <rect className="site-logo-ret" x="12.5" y="17.6" width="6.5" height="2.4" rx="1.2" />
              </svg>
            </div>
            <span className="site-nav-title">
              <span className="site-nav-title-boring">Boring</span>
              <span className="site-nav-title-themes">Themes</span>
            </span>
          </button>

          <div className="site-nav-links">
            <button
              type="button"
              className={`site-nav-link ${page === 'install' ? 'is-active' : ''}`}
              aria-current={page === 'install' ? 'page' : undefined}
              onClick={() => navigate(page === 'install' ? 'builder' : 'install')}
            >
              How to install themes?
            </button>
          </div>
        </nav>

        {page === 'install' ? (
          <InstallPage
            theme={store.theme}
            onBack={() => navigate('builder')}
            onNotify={notify}
          />
        ) : (
          <>
            <TopBar
          theme={store.theme}
          family={store.family}
          library={store.library}
          isDirty={store.isDirty}
          canExport={store.canExport}
          canUndo={store.canUndo}
          canRedo={store.canRedo}
          shellMode={shellMode}
          inspectMode={inspectMode}
          activePanel={activePanel}
          onPanelChange={setActivePanel}
          previewMode={previewMode}
          onPreviewModeChange={handlePreviewModeChange}
          sampleId={sampleId}
          onSampleChange={(id) => {
            setSampleId(id);
            setSampleVersion((v) => v + 1);
          }}
          hasCustomCode={customSource !== null}
          onResetCustomCode={() => handleResetCustomSource(sampleId)}
          showPopups={showPopups}
          showDiagnostics={showDiagnostics}
          showWhitespace={showWhitespace}
          onTogglePopups={() => setShowPopups((v) => !v)}
          onToggleDiagnostics={() => setShowDiagnostics((v) => !v)}
          onToggleWhitespace={() => setShowWhitespace((v) => !v)}
          onToggleShell={() => setShellMode((m) => (m === 'dark' ? 'light' : 'dark'))}
          onToggleInspect={() => setInspectMode((v) => !v)}
          onUndo={store.undo}
          onRedo={store.redo}
          onLoadPreset={handleLoadPreset}
          onLoadLibraryItem={handleLoadLibraryItem}
          onResetChanges={handleResetChanges}
          onOpenSave={() => setSaveOpen(true)}
          onOpenExport={() => setExportOpen(true)}
          onOpenImport={(tab) => setImportTab(tab)}
          onNotify={notify}
        />

        <div className="shell-body">
          <Sidebar
            theme={store.theme}
            baseTheme={store.baseTheme}
            selectedId={selectedId}
            activePanel={activePanel}
            query={query}
            onQueryChange={setQuery}
            searchRef={searchRef}
            activeScope={activeScope}
            onScopeChange={handleScopeChange}
            onlyOverrides={onlyOverrides}
            onOnlyOverridesChange={setOnlyOverrides}
            revealNonce={revealNonce}
            onSelectToken={setSelectedId}
            onOpenPicker={handleOpenPicker}
            onResetToken={handleResetToken}
            onPatchToken={(tokenId, patch, editor) => store.setToken(tokenId, patch, editor)}
            onResetAllOverrides={handleResetAllOverrides}
            onOpenMapping={() => setMappingOpen(true)}
            onNotify={notify}
          />

          <main className="stage">
            <PreviewPane
              theme={store.theme}
              paired={store.paired}
              mode={previewMode}
              sampleId={sampleId}
              sampleVersion={sampleVersion}
              customSource={customSource}
              onCustomSourceChange={(source) => handleCustomSourceChange(sampleId, source)}
              selectedId={selectedId}
              inspectMode={inspectMode}
              showPopups={showPopups}
              showDiagnostics={showDiagnostics}
              showWhitespace={showWhitespace}
              onInspect={handleInspect}
              onNotify={notify}
            />
            <button
              type="button"
              className="share-chip"
              onClick={() => void handleShare()}
              title="Copy a shareable link to this theme"
            >
              <Share2 size={13} />
              <span>Share</span>
            </button>
          </main>
        </div>
          </>
        )}

        {picker && (
          <ColorPopover
            key={`${picker.tokenId}-${picker.field}`}
            tokenId={picker.tokenId}
            field={picker.field}
            top={picker.top}
            scope={activeScope}
            theme={store.theme}
            baseTheme={store.baseTheme}
            onChange={handlePickerChange}
            onReset={handlePickerReset}
            onClose={() => setPicker(null)}
            onNotify={notify}
          />
        )}

        {exportOpen && (
          <ExportModal
            theme={store.theme}
            baseTheme={store.baseTheme}
            paired={store.paired}
            isDirty={store.isDirty}
            onCreatePaired={store.createPaired}
            onSwapPaired={store.swapPaired}
            onRemovePaired={store.removePaired}
            onClose={() => setExportOpen(false)}
            onNotify={notify}
          />
        )}

        {saveOpen && (
          <SaveDialog
            initialFamily={store.family}
            initialName={store.theme.name}
            initialAppearance={store.theme.appearance}
            onSave={handleSave}
            onClose={() => setSaveOpen(false)}
          />
        )}

        {importTab !== null && (
          <ImportDialog
            initialTab={importTab}
            onImport={handleImport}
            onClose={() => setImportTab(null)}
          />
        )}

        {mappingOpen && (
          <MappingDialog
            theme={store.theme}
            selectedId={selectedId}
            onSelect={handleInspect}
            onClose={() => setMappingOpen(false)}
          />
        )}

        {toast && (
          <div className="toast" role="status" aria-live="polite">
            {toast}
          </div>
        )}
      </div>
    </>
  );
}
