import { useState } from 'react';
import { ArrowLeft, Check, Copy, FileCode2, FolderOpen, Terminal } from 'lucide-react';
import { slugify, type CanonicalTheme } from '../core/schema';

interface InstallPageProps {
  theme: CanonicalTheme;
  onBack: () => void;
  onNotify: (msg: string) => void;
}

function CopyBlock({
  label,
  code,
  onCopy,
}: {
  label?: string;
  code: string;
  onCopy: (text: string, label: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleClick = () => {
    onCopy(code, label ?? 'snippet');
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className="install-code-wrap">
      {label && <span className="install-code-label">{label}</span>}
      <div className="install-code-box">
        <pre><code>{code}</code></pre>
        <button
          type="button"
          className="install-copy-btn"
          title={`Copy ${label ?? 'code'}`}
          aria-label={`Copy ${label ?? 'code'}`}
          onClick={handleClick}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
        </button>
      </div>
    </div>
  );
}

export function InstallPage({ theme, onBack, onNotify }: InstallPageProps) {
  const slug = slugify(theme.name);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`Copied ${label}`);
    } catch {
      onNotify('Clipboard unavailable');
    }
  };

  return (
    <main className="install-page" aria-label="How to install themes">
      <div className="install-inner">
        <div className="install-header">
          <button type="button" className="install-back-btn" onClick={onBack}>
            <ArrowLeft size={14} />
            <span>Back to Theme Builder</span>
          </button>
          <h1>How to install themes?</h1>
          <p>
            Export <strong>{theme.name}</strong> (<code>{slug}</code>) from the builder, then follow
            the steps below for your editor.
          </p>
        </div>

        <div className="install-grid">
          {/* Helix */}
          <section className="install-card" aria-labelledby="install-helix">
            <div className="install-card-head">
              <span className="install-card-icon" aria-hidden="true">
                <Terminal size={15} />
              </span>
              <div>
                <h2 id="install-helix">Helix</h2>
                <span className="install-card-ext">{slug}.toml</span>
              </div>
            </div>

            <ol className="install-steps">
              <li>
                <strong>Export the TOML file</strong>
                <p>Click <strong>Export</strong> in the builder and download <code>{slug}.toml</code>.</p>
              </li>
              <li>
                <strong>Place it in your themes folder</strong>
                <CopyBlock
                  label="macOS / Linux"
                  code={`~/.config/helix/themes/${slug}.toml`}
                  onCopy={(t, l) => void copyText(t, l)}
                />
                <CopyBlock
                  label="Windows"
                  code={`%AppData%\\helix\\themes\\${slug}.toml`}
                  onCopy={(t, l) => void copyText(t, l)}
                />
              </li>
              <li>
                <strong>Enable in config.toml</strong>
                <CopyBlock
                  label="~/.config/helix/config.toml"
                  code={`theme = "${slug}"`}
                  onCopy={(t, l) => void copyText(t, l)}
                />
              </li>
              <li>
                <strong>Reload or test live</strong>
                <p>Inside Helix, run <code>:theme {slug}</code> to switch right away, or <code>:config-reload</code> after editing <code>config.toml</code>.</p>
              </li>
            </ol>
          </section>

          {/* Zed */}
          <section className="install-card" aria-labelledby="install-zed">
            <div className="install-card-head">
              <span className="install-card-icon" aria-hidden="true">
                <FileCode2 size={15} />
              </span>
              <div>
                <h2 id="install-zed">Zed</h2>
                <span className="install-card-ext">{slug}.json</span>
              </div>
            </div>

            <ol className="install-steps">
              <li>
                <strong>Export the Theme Family JSON</strong>
                <p>
                  Click <strong>Export</strong> in the builder and download <code>{slug}.json</code>{' '}
                  (includes a paired variant if you added one).
                </p>
              </li>
              <li>
                <strong>Place it in your Zed themes folder</strong>
                <CopyBlock
                  label="macOS / Linux"
                  code={`~/.config/zed/themes/${slug}.json`}
                  onCopy={(t, l) => void copyText(t, l)}
                />
                <CopyBlock
                  label="Windows"
                  code={`%AppData%\\Zed\\themes\\${slug}.json`}
                  onCopy={(t, l) => void copyText(t, l)}
                />
              </li>
              <li>
                <strong>Select it in Zed</strong>
                <p>
                  Open the theme selector with <kbd>Cmd+K</kbd> <kbd>Cmd+T</kbd> (macOS) or{' '}
                  <kbd>Ctrl+K</kbd> <kbd>Ctrl+T</kbd> (Linux/Windows) and pick{' '}
                  <strong>{theme.name}</strong>.
                </p>
              </li>
              <li>
                <strong>Or pin it in settings.json</strong>
                <CopyBlock
                  label="~/.config/zed/settings.json"
                  code={`{\n  "theme": "${theme.name}"\n}`}
                  onCopy={(t, l) => void copyText(t, l)}
                />
              </li>
            </ol>
          </section>

          {/* Vim */}
          <section className="install-card" aria-labelledby="install-vim">
            <div className="install-card-head">
              <span className="install-card-icon" aria-hidden="true">
                <FolderOpen size={15} />
              </span>
              <div>
                <h2 id="install-vim">Vim</h2>
                <span className="install-card-ext">{slug}.vim</span>
              </div>
            </div>

            <ol className="install-steps">
              <li>
                <strong>Export the colorscheme file</strong>
                <p>Click <strong>Export</strong> in the builder and download <code>{slug}.vim</code>.</p>
              </li>
              <li>
                <strong>Place it in your colors folder</strong>
                <CopyBlock
                  label="macOS / Linux"
                  code={`~/.vim/colors/${slug}.vim`}
                  onCopy={(t, l) => void copyText(t, l)}
                />
                <CopyBlock
                  label="Windows"
                  code={`~/vimfiles/colors/${slug}.vim`}
                  onCopy={(t, l) => void copyText(t, l)}
                />
              </li>
              <li>
                <strong>Enable in your .vimrc</strong>
                <CopyBlock
                  label="~/.vimrc"
                  code={`set termguicolors\ncolorscheme ${slug}`}
                  onCopy={(t, l) => void copyText(t, l)}
                />
              </li>
              <li>
                <strong>Apply in an open session</strong>
                <p>
                  Run <code>:colorscheme {slug}</code>. Terminals without 24-bit color fall back
                  automatically to the bundled xterm-256 palette.
                </p>
              </li>
            </ol>
          </section>
        </div>

        <div className="install-tip">
          <strong>Tip:</strong> In the Export modal, download the full <strong>.zip bundle</strong>{' '}
          to get all three editor files, the unified <code>.boring-theme.json</code> source, and a
          ready-made <code>README.md</code>.
        </div>
      </div>
    </main>
  );
}
