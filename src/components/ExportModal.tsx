import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Archive,
  Check,
  Copy,
  Download,
  Plus,
  Trash2,
} from 'lucide-react';
import { createThemeBundleZip, triggerDownload } from '../core/generators/bundle';
import { generateHelixToml } from '../core/generators/helix';
import { generateVimColorscheme } from '../core/generators/vim';
import { generateZedJson } from '../core/generators/zed';
import { toHex8 } from '../core/color';
import {
  slugify,
  type CanonicalTheme,
  type ThemeDocument,
  type TokenValue,
} from '../core/schema';
import { ModalShell } from './Modal';

interface ExportModalProps {
  theme: CanonicalTheme;
  baseTheme: CanonicalTheme;
  paired: CanonicalTheme | null;
  isDirty: boolean;
  onCreatePaired: () => void;
  onSwapPaired: () => void;
  onRemovePaired: () => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

type ExportTab = 'overrides' | 'zed' | 'helix' | 'vim' | 'bundle';

function buildOverridesJson(theme: CanonicalTheme, baseTheme: CanonicalTheme): string {
  const colors: Record<string, string> = {};
  const styles: Record<string, TokenValue> = {};
  for (const [id, value] of Object.entries(theme.tokens)) {
    const base = baseTheme.tokens[id];
    if (JSON.stringify(value) === JSON.stringify(base)) continue;
    colors[id] = toHex8(value.color).toUpperCase();
    styles[id] = value;
  }
  const payload: Record<string, unknown> = {
    theme_overrides: { [theme.name]: colors },
  };
  if (Object.keys(styles).length > 0) payload.token_overrides = { [theme.name]: styles };
  if (Object.keys(theme.overrides).length > 0) payload.editor_overrides = theme.overrides;
  return JSON.stringify(payload, null, 2) + '\n';
}

export function ExportModal({
  theme,
  baseTheme,
  paired,
  isDirty,
  onCreatePaired,
  onSwapPaired,
  onRemovePaired,
  onClose,
  onNotify,
}: ExportModalProps) {
  const [tab, setTab] = useState<ExportTab>(isDirty ? 'overrides' : 'zed');
  const [author, setAuthor] = useState(theme.author);
  const [copied, setCopied] = useState(false);

  const slug = slugify(theme.name);
  const effectiveTheme: CanonicalTheme = { ...theme, author: author.trim() || 'boring-themes' };
  const doc: ThemeDocument = { active: effectiveTheme, paired };

  const overridesJson = useMemo(
    () => buildOverridesJson(effectiveTheme, baseTheme),
    [effectiveTheme, baseTheme],
  );
  const zedJson = useMemo(() => generateZedJson(effectiveTheme, paired), [effectiveTheme, paired]);
  const helixToml = useMemo(() => generateHelixToml(effectiveTheme), [effectiveTheme]);
  const vimVim = useMemo(() => generateVimColorscheme(effectiveTheme), [effectiveTheme]);
  const bundleManifest = useMemo(
    () =>
      JSON.stringify(
        {
          family: effectiveTheme.family ?? effectiveTheme.name,
          theme: effectiveTheme.name,
          appearance: effectiveTheme.appearance,
          author: effectiveTheme.author,
          paired: paired?.name ?? null,
          files: [
            'README.md',
            `${slug}.toml`,
            `${slug}.json`,
            `${slug}.vim`,
          ],
        },
        null,
        2,
      ) + '\n',
    [effectiveTheme, paired, slug],
  );

  const tabs: Array<{ id: ExportTab; label: string }> = [
    ...(isDirty ? [{ id: 'overrides' as const, label: 'Overrides' }] : []),
    { id: 'zed', label: 'Zed' },
    { id: 'helix', label: 'Helix' },
    { id: 'vim', label: 'Vim' },
    { id: 'bundle', label: 'Bundle' },
  ];

  const content =
    tab === 'overrides'
      ? overridesJson
      : tab === 'zed'
        ? zedJson
        : tab === 'helix'
          ? helixToml
          : tab === 'vim'
            ? vimVim
            : bundleManifest;

  const meta: Record<ExportTab, string> = {
    overrides: 'Changes against the saved baseline',
    zed: `~/.config/zed/themes/${slug}.json`,
    helix: `~/.config/helix/themes/${slug}.toml`,
    vim: `~/.vim/colors/${slug}.vim`,
    bundle: 'README + all three editors + paired variant',
  };

  const copyText = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onNotify(`Copied ${label}`);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      onNotify('Clipboard unavailable');
    }
  };

  const copyCurrent = () => {
    const labels: Record<ExportTab, string> = {
      overrides: 'overrides JSON',
      zed: 'Zed JSON',
      helix: 'Helix TOML',
      vim: 'Vim colorscheme',
      bundle: 'bundle manifest',
    };
    void copyText(labels[tab], content);
  };

  const downloadCurrent = () => {
    if (tab === 'bundle') {
      const zipBytes = createThemeBundleZip(effectiveTheme, paired);
      triggerDownload(zipBytes, `${slug}-themes.zip`, 'application/zip');
      onNotify(`Downloaded ${slug}-themes.zip`);
      return;
    }
    if (tab === 'overrides') {
      triggerDownload(content, `${slug}.overrides.json`, 'application/json');
      onNotify(`Downloaded ${slug}.overrides.json`);
      return;
    }
    const ext = tab === 'zed' ? 'json' : tab === 'helix' ? 'toml' : 'vim';
    const mime = tab === 'zed' ? 'application/json' : 'text/plain';
    triggerDownload(content, `${slug}.${ext}`, mime);
    onNotify(`Downloaded ${slug}.${ext}`);
  };

  const downloadUnified = () => {
    const json = JSON.stringify(doc, null, 2) + '\n';
    triggerDownload(json, `${slug}.boring-theme.json`, 'application/json');
    onNotify(`Downloaded ${slug}.boring-theme.json`);
  };

  const downloadLabel: Record<ExportTab, string> = {
    overrides: 'Download .json',
    zed: 'Download .json',
    helix: 'Download .toml',
    vim: 'Download .vim',
    bundle: 'Download .zip',
  };

  return (
    <ModalShell
      title="Export Theme"
      description="Copy the code for your modifications as an override or create a new theme family out of them."
      onClose={onClose}
    >
      <div className="dialog-tabs export-tabs" role="tablist" aria-label="Export format">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`dialog-tab ${tab === t.id ? 'is-active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {(tab === 'zed' || tab === 'bundle') && (
        <div className="export-options">
          {tab === 'zed' && (
            <label className="export-author">
              <span>Author</span>
              <input
                className="text-input"
                value={author}
                placeholder="Your name"
                onChange={(e) => setAuthor(e.target.value)}
              />
            </label>
          )}
          <div className="pair-banner">
            {paired ? (
              <>
                <span className="pair-banner-text">
                  Zed Theme Family paired with{' '}
                  <strong>{paired.name}</strong> ({paired.appearance})
                </span>
                <div className="pair-banner-actions">
                  <button
                    type="button"
                    className="btn btn-small"
                    onClick={onSwapPaired}
                    title="Edit the paired variant"
                  >
                    <ArrowLeftRight size={11} />
                    Swap
                  </button>
                  <button
                    type="button"
                    className="btn btn-small btn-icon"
                    onClick={onRemovePaired}
                    title="Remove paired variant"
                    aria-label="Remove paired variant"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </>
            ) : (
              <>
                <span className="pair-banner-text">
                  Want a Dark + Light pair inside one Zed Theme Family JSON?
                </span>
                <button type="button" className="btn btn-small" onClick={onCreatePaired}>
                  <Plus size={11} />
                  Generate {effectiveTheme.appearance === 'dark' ? 'Light' : 'Dark'} Pair
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <div className="export-code-wrap">
        <pre className="export-code" tabIndex={0}>{content}</pre>
        <button
          type="button"
          className="export-copy"
          aria-label="Copy export text"
          title="Copy to clipboard"
          onClick={copyCurrent}
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
        </button>
      </div>

      <div className="modal-actions export-actions">
        <span className="export-meta" title={meta[tab]}>{meta[tab]}</span>
        <div className="export-action-buttons">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
          {tab === 'bundle' && (
            <button type="button" className="btn btn-outline" onClick={downloadUnified}>
              <Download size={13} />
              Snapshot
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={downloadCurrent}>
            {tab === 'bundle' ? <Archive size={13} /> : <Download size={13} />}
            {downloadLabel[tab]}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
