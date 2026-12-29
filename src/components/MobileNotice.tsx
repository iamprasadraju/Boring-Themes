import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, MonitorSmartphone, Palette, SlidersHorizontal } from 'lucide-react';

type CopyState = 'idle' | 'copied' | 'failed';

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

export function MobileNotice() {
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const timerRef = useRef<number | null>(null);
  const url = window.location.href;

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const handleCopy = async () => {
    const ok = await copyText(url);
    setCopyState(ok ? 'copied' : 'failed');
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopyState('idle'), 2600);
  };

  return (
    <main className="mobile-notice" aria-labelledby="mobile-notice-title">
      <div className="mobile-notice-shell">
        <header className="mobile-notice-nav">
          <div className="mobile-notice-brand">
            <span className="site-nav-logo" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect className="site-logo-frame" x="1.5" y="1.5" width="25" height="25" rx="6.5" strokeWidth="1.2" />
                <rect className="site-logo-kw" x="6" y="8" width="4.5" height="2.4" rx="1.2" />
                <rect className="site-logo-fn" x="12" y="8" width="8.5" height="2.4" rx="1.2" />
                <rect className="site-logo-str" x="8.5" y="12.8" width="7" height="2.4" rx="1.2" />
                <rect className="site-logo-num" x="17" y="12.8" width="5" height="2.4" rx="1.2" />
                <rect className="site-logo-mut" x="6" y="17.6" width="5" height="2.4" rx="1.2" />
                <rect className="site-logo-ret" x="12.5" y="17.6" width="6.5" height="2.4" rx="1.2" />
              </svg>
            </span>
            <span className="site-nav-title">
              <span className="site-nav-title-boring">Boring</span>
              <span className="site-nav-title-themes">Themes</span>
            </span>
          </div>
          <span className="mobile-notice-nav-tag">Theme builder</span>
        </header>

        <section className="mobile-notice-card">
          <div className="mobile-notice-copy">
            <div className="mobile-notice-badge">
              <span className="mobile-notice-badge-dot" aria-hidden="true" />
              <span>Desktop recommended</span>
            </div>
            <h1 id="mobile-notice-title">
              Give your theme <span>more room.</span>
            </h1>
            <p className="mobile-notice-lead">
              Boring Themes is a hands-on desktop workbench for previewing and tuning Helix, Zed,
              and Vim side by side. Open it on a screen at least 768px wide to start customizing.
            </p>
            <ul className="mobile-notice-features">
              <li>
                <Palette size={14} aria-hidden="true" />
                <span>Live previews across three editors</span>
              </li>
              <li>
                <SlidersHorizontal size={14} aria-hidden="true" />
                <span>Token-by-token palette controls</span>
              </li>
              <li>
                <Download size={14} aria-hidden="true" />
                <span>One-click export, sharing, and snapshots</span>
              </li>
            </ul>
          </div>

          <div className="mobile-notice-visual" aria-hidden="true">
            <div className="mobile-mock-window">
              <div className="mobile-mock-bar">
                <span className="mobile-mock-lights">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="mobile-mock-address">boring-themes / workbench</span>
                <span className="mobile-mock-size">768px+</span>
              </div>
              <div className="mobile-mock-body">
                <div className="mobile-mock-sidebar">
                  <div className="mobile-mock-swatches">
                    <span className="mobile-mock-swatch is-kw" />
                    <span className="mobile-mock-swatch is-fn" />
                    <span className="mobile-mock-swatch is-str" />
                    <span className="mobile-mock-swatch is-num" />
                    <span className="mobile-mock-swatch is-ret" />
                  </div>
                  <span className="mobile-mock-navline is-active" />
                  <span className="mobile-mock-navline" />
                  <span className="mobile-mock-navline" />
                  <span className="mobile-mock-navline is-short" />
                </div>
                <div className="mobile-mock-editor">
                  <div className="mobile-mock-code">
                    <span className="mobile-mock-ln">1</span>
                    <span className="tok-kw">pub fn</span>
                    <span className="tok-fn">compile</span>
                    <span className="tok-p">() {'{'}</span>
                  </div>
                  <div className="mobile-mock-code">
                    <span className="mobile-mock-ln">2</span>
                    <span className="tok-p">  let</span>
                    <span className="tok-fg">accent</span>
                    <span className="tok-p">=</span>
                    <span className="tok-str">&quot;#c99bd6&quot;</span>
                    <span className="tok-p">;</span>
                  </div>
                  <div className="mobile-mock-code">
                    <span className="mobile-mock-ln">3</span>
                    <span className="tok-p">  if</span>
                    <span className="tok-fn">contrast</span>
                    <span className="tok-p">&gt;=</span>
                    <span className="tok-num">4.5</span>
                    <span className="tok-p">{'{'}</span>
                  </div>
                  <div className="mobile-mock-code">
                    <span className="mobile-mock-ln">4</span>
                    <span className="tok-p">    emit</span>
                    <span className="tok-fg">(palette)</span>
                    <span className="tok-p">;</span>
                  </div>
                  <div className="mobile-mock-code">
                    <span className="mobile-mock-ln">5</span>
                    <span className="tok-p">{'}'}</span>
                    <span className="mobile-mock-caret" />
                  </div>
                </div>
                <div className="mobile-mock-preview">
                  <div className="mobile-mock-preview-head">
                    <span className="mobile-mock-tab is-active">hx</span>
                    <span className="mobile-mock-tab">zed</span>
                    <span className="mobile-mock-tab">vim</span>
                  </div>
                  <span className="mobile-mock-block is-accent" />
                  <span className="mobile-mock-block w80" />
                  <span className="mobile-mock-block w60" />
                  <span className="mobile-mock-block is-accent w70" />
                  <span className="mobile-mock-block w80" />
                  <span className="mobile-mock-block w50" />
                  <span className="mobile-mock-block is-accent w60" />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mobile-notice-actions" aria-label="Share this theme">
          <div className="mobile-notice-url">
            <span className="mobile-notice-url-label">Current theme link</span>
            <code title={url}>{url}</code>
          </div>
          <button
            type="button"
            className={`mobile-notice-copy-btn ${copyState === 'copied' ? 'is-copied' : ''} ${copyState === 'failed' ? 'is-failed' : ''}`}
            onClick={() => void handleCopy()}
          >
            {copyState === 'copied' ? (
              <Check size={15} aria-hidden="true" />
            ) : (
              <Copy size={15} aria-hidden="true" />
            )}
            <span role="status" aria-live="polite">
              {copyState === 'copied'
                ? 'Link copied'
                : copyState === 'failed'
                  ? 'Copy failed — select the link above'
                  : 'Copy link for desktop'}
            </span>
          </button>
        </section>

        <p className="mobile-notice-footnote">
          <MonitorSmartphone size={14} aria-hidden="true" />
          <span>
            On a tablet or phone? Enable <strong>Desktop Site</strong> in your browser menu to
            continue anyway.
          </span>
        </p>
      </div>
    </main>
  );
}
