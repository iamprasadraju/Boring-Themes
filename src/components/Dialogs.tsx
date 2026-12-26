import { Fragment, useMemo, useRef, useState } from 'react';
import {
  Code2,
  FileUp,
  Link2,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { TOKEN_CATALOG, TOKEN_MAP } from '../core/catalog';
import { extractShareHash, parseThemeText } from '../core/importTheme';
import { TOKEN_GROUPS } from '../core/groups';
import { getAlpha } from '../core/color';
import {
  resolveToken,
  type Appearance,
  type CanonicalTheme,
  type ThemeDocument,
} from '../core/schema';
import { ModalShell } from './Modal';

/* ───────────────────────────── Save ───────────────────────────── */

interface SaveDialogProps {
  initialFamily: string;
  initialName: string;
  initialAppearance: Appearance;
  onSave: (family: string, name: string, appearance: Appearance) => void;
  onClose: () => void;
}

export function SaveDialog({
  initialFamily,
  initialName,
  initialAppearance,
  onSave,
  onClose,
}: SaveDialogProps) {
  const [family, setFamily] = useState(initialFamily);
  const [name, setName] = useState(initialName);
  const [appearance, setAppearance] = useState<Appearance>(initialAppearance);

  const valid = family.trim().length > 0 && name.trim().length > 0;

  return (
    <ModalShell
      title="Save Theme"
      description="Save your changes as a new theme family. You'll be able to keep editing and export it later."
      onClose={onClose}
    >
      <form
        className="form-stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          onSave(family.trim(), name.trim(), appearance);
        }}
      >
        <label className="field">
          <span className="field-label">Family Name</span>
          <input
            className="text-input"
            autoFocus
            value={family}
            placeholder="My Theme Family"
            onChange={(e) => setFamily(e.target.value)}
          />
        </label>
        <label className="field">
          <span className="field-label">Theme Name</span>
          <input
            className="text-input"
            value={name}
            placeholder="Midnight"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="field">
          <span className="field-label">Appearance</span>
          <select
            className="text-input select-input"
            value={appearance}
            onChange={(e) => setAppearance(e.target.value as Appearance)}
          >
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </label>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={!valid}>
            Save Theme
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* ───────────────────────────── Import ───────────────────────────── */

export type ImportTab = 'url' | 'file' | 'code';

interface ImportDialogProps {
  initialTab: ImportTab;
  onImport: (doc: ThemeDocument) => void;
  onClose: () => void;
}

const IMPORT_TABS: Array<{ id: ImportTab; label: string; icon: typeof Link2 }> = [
  { id: 'url', label: 'From URL', icon: Link2 },
  { id: 'file', label: 'From File', icon: Upload },
  { id: 'code', label: 'From Code', icon: Code2 },
];

export function ImportDialog({ initialTab, onImport, onClose }: ImportDialogProps) {
  const [tab, setTab] = useState<ImportTab>(initialTab);
  const [url, setUrl] = useState('');
  const [code, setCode] = useState('');
  const [fileText, setFileText] = useState('');
  const [fileName, setFileName] = useState('');
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const finishImport = (doc: ThemeDocument | null, source: string) => {
    if (!doc) {
      setError(
        `We couldn't parse that theme from ${source}. Check that it is unified theme JSON, JSONC, or a shared theme link.`,
      );
      return;
    }
    onImport(doc);
    onClose();
  };

  const importFromUrl = async () => {
    const input = url.trim();
    if (!input) return;
    setError(null);

    const hash = extractShareHash(input);
    if (hash) {
      finishImport(parseThemeText(input), 'the shared link');
      return;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(input);
    } catch {
      setError('Enter a complete URL beginning with http:// or https://.');
      return;
    }
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      setError('Only http:// and https:// theme URLs can be imported.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(parsedUrl.toString(), { credentials: 'omit' });
      if (!response.ok) {
        setError(`The server responded with ${response.status}. Check the URL and try again.`);
        return;
      }
      const text = await response.text();
      finishImport(parseThemeText(text), 'that URL');
    } catch {
      setError(
        'Could not fetch that URL. It may block cross-origin requests — download the file or paste the code under From Code.',
      );
    } finally {
      setLoading(false);
    }
  };

  const loadFile = async (file: File | undefined | null) => {
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      setFileText(text);
      setFileName(file.name);
      const doc = parseThemeText(text);
      if (!doc) {
        setError(`${file.name} doesn't contain a supported theme document.`);
      }
    } catch {
      setError(`Could not read ${file.name}.`);
    }
  };

  const importSelectedFile = () => {
    if (!fileText) {
      fileInputRef.current?.click();
      return;
    }
    finishImport(parseThemeText(fileText), fileName || 'that file');
  };

  const currentError = error && <div className="form-error" role="alert">{error}</div>;

  return (
    <ModalShell
      title="Import Theme"
      description="Bring in a shared theme link, a previously exported file, or paste theme code directly."
      onClose={onClose}
    >
      <div className="dialog-tabs" role="tablist" aria-label="Import source">
        {IMPORT_TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`dialog-tab ${tab === t.id ? 'is-active' : ''}`}
              onClick={() => {
                setTab(t.id);
                setError(null);
              }}
            >
              <Icon size={13} />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'url' && (
        <form
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void importFromUrl();
          }}
        >
          <label className="field">
            <span className="field-label">Theme URL</span>
            <span className="field-hint">
              Paste a shared boring-themes link or a direct link to a JSON / JSONC theme file.
            </span>
            <input
              className="text-input"
              autoFocus
              type="url"
              value={url}
              placeholder="https://example.com/my-theme.json"
              onChange={(e) => setUrl(e.target.value)}
            />
          </label>
          {currentError}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={!url.trim() || loading}>
              <Link2 size={13} />
              {loading ? 'Importing…' : 'Import Theme'}
            </button>
          </div>
        </form>
      )}

      {tab === 'file' && (
        <div className="form-stack">
          <input
            ref={fileInputRef}
            type="file"
            className="visually-hidden"
            accept=".json,.jsonc,.boring-theme.json,.txt,application/json,text/plain"
            onChange={(e) => void loadFile(e.target.files?.[0])}
          />
          <button
            type="button"
            className={`file-drop ${dragging ? 'is-dragging' : ''} ${fileName ? 'has-file' : ''}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void loadFile(e.dataTransfer.files?.[0]);
            }}
          >
            {fileName ? (
              <>
                <FileUp size={22} />
                <strong>{fileName}</strong>
                <span>Loaded — choose another file or import below.</span>
              </>
            ) : (
              <>
                <Upload size={22} />
                <strong>Drop a theme file here</strong>
                <span>or click to browse for .json, .jsonc, or exported snapshots</span>
              </>
            )}
          </button>
          {currentError}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={importSelectedFile}
              disabled={!fileName}
            >
              <Upload size={13} />
              Import Theme
            </button>
          </div>
        </div>
      )}

      {tab === 'code' && (
        <form
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (!code.trim()) return;
            finishImport(parseThemeText(code), 'the pasted code');
          }}
        >
          <label className="field">
            <span className="field-label">Theme JSON or JSONC</span>
            <textarea
              className="code-textarea"
              autoFocus
              value={code}
              placeholder="Paste your theme JSON or JSONC code below."
              spellCheck={false}
              onChange={(e) => setCode(e.target.value)}
            />
          </label>
          {currentError}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={!code.trim()}>
              <Code2 size={13} />
              Import Theme
            </button>
          </div>
        </form>
      )}
    </ModalShell>
  );
}

/* ───────────────────────────── Mapping Matrix ───────────────────────────── */

interface MappingDialogProps {
  theme: CanonicalTheme;
  selectedId: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}

export function MappingDialog({ theme, selectedId, onSelect, onClose }: MappingDialogProps) {
  const [query, setQuery] = useState('');

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TOKEN_GROUPS.map((group) => {
      const defs = group.tokenIds
        .map((id) => TOKEN_MAP[id])
        .filter((def) => {
          if (!def) return false;
          if (!q) return true;
          return (
            def.id.toLowerCase().includes(q) ||
            def.label.toLowerCase().includes(q) ||
            def.mappings.helix.keys.some((k) => k.toLowerCase().includes(q)) ||
            def.mappings.zed.keys.some((k) => k.toLowerCase().includes(q)) ||
            def.mappings.vim.keys.some((k) => k.toLowerCase().includes(q))
          );
        });
      return { ...group, defs };
    }).filter((group) => group.defs.length > 0);
  }, [query]);

  const shownCount = groups.reduce((sum, g) => sum + g.defs.length, 0);

  return (
    <ModalShell
      title="Mapping Matrix"
      description="See how each canonical token maps to native keys in Helix, Zed, and Vim, and jump straight to its color."
      width={940}
      onClose={onClose}
      bodyClassName="mapping-body"
    >
      <div className="matrix-search-row">
        <div className="input-with-icon">
          <Search size={14} />
          <input
            autoFocus
            className="text-input"
            placeholder="Search tokens, labels, or editor keys…"
            aria-label="Search mapping matrix"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              className="input-clear"
              aria-label="Clear mapping search"
              onClick={() => setQuery('')}
            >
              <X size={13} />
            </button>
          )}
        </div>
        <span className="matrix-count">
          {shownCount} of {TOKEN_CATALOG.length} tokens
        </span>
      </div>

      <div className="matrix-scroll">
        <table className="matrix-table">
          <thead>
            <tr>
              <th style={{ width: '30%' }}>Token</th>
              <th style={{ width: '23%' }}>Helix (.toml)</th>
              <th style={{ width: '24%' }}>Zed (v0.2.0)</th>
              <th style={{ width: '23%' }}>Vim (:hi)</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <Fragment key={group.id}>
                <tr className="matrix-group-row">
                  <td colSpan={4}>
                    {group.label}
                    <span>{group.defs.length}</span>
                  </td>
                </tr>
                {group.defs.map((def) => {
                  const value = resolveToken(theme, def.id);
                  const selected = selectedId === def.id;
                  return (
                    <tr
                      key={def.id}
                      className={selected ? 'is-selected' : ''}
                      tabIndex={0}
                      role="button"
                      aria-label={`Select ${def.label}`}
                      onClick={() => {
                        onSelect(def.id);
                        onClose();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelect(def.id);
                          onClose();
                        }
                      }}
                    >
                      <td>
                        <div className="matrix-token">
                          <span
                            className="matrix-swatch"
                            style={{
                              '--swatch': value.color,
                              '--checker': getAlpha(value.color) < 0.998 ? 'true' : 'false',
                            } as React.CSSProperties}
                          />
                          <span className="matrix-token-text">
                            <span className="matrix-label">{def.label}</span>
                            <code>{def.id}</code>
                            {def.gapNote && <span className="matrix-gap">{def.gapNote}</span>}
                          </span>
                        </div>
                      </td>
                      {(['helix', 'zed', 'vim'] as const).map((ed) => (
                        <td key={ed}>
                          <div className="matrix-keys">
                            {def.mappings[ed].keys.map((k) => (
                              <code key={k} className="matrix-key">
                                {k}
                              </code>
                            ))}
                          </div>
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </Fragment>
            ))}
          </tbody>
        </table>
        {shownCount === 0 && (
          <div className="matrix-empty">
            <p>No tokens match “{query.trim()}”.</p>
            <button type="button" className="btn btn-outline" onClick={() => setQuery('')}>
              Clear search
            </button>
          </div>
        )}
      </div>
    </ModalShell>
  );
}
