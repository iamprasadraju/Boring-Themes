import { useState } from 'react';
import { ANSI_KEYS, TOKEN_MAP } from '../../core/catalog';
import { toHex6 } from '../../core/color';
import type { CanonicalTheme, TokenValue } from '../../core/schema';
import { ColorPopover } from './ColorPopover';

interface PaletteTabProps {
  theme: CanonicalTheme;
  quickSwatches: string[];
  onSelect: (id: string) => void;
  onUpdate: (tokenId: string, patch: Partial<TokenValue>) => void;
}

const CORE_SWATCHES = [
  'bg.base',
  'bg.surface',
  'bg.elevated',
  'fg.primary',
  'fg.secondary',
  'fg.accent',
  'syntax.keyword',
  'syntax.function',
  'syntax.string',
  'syntax.type',
  'syntax.number',
  'status.error',
  'status.warning',
  'status.info',
  'diff.added',
  'diff.deleted',
];

export function PaletteTab({
  theme,
  quickSwatches,
  onSelect,
  onUpdate,
}: PaletteTabProps) {
  const [editing, setEditing] = useState<{ id: string; rect: DOMRect } | null>(null);

  const renderGrid = (ids: readonly string[]) => (
    <div className="ansi-grid">
      {ids.map((id) => {
        const def = TOKEN_MAP[id];
        const val = theme.tokens[id]?.color ?? '#888888';
        return (
          <button
            key={id}
            className="ansi-card"
            onClick={(e) => {
              onSelect(id);
              setEditing({ id, rect: e.currentTarget.getBoundingClientRect() });
            }}
          >
            <div className="ansi-swatch" style={{ background: val }} />
            <div className="ansi-name">{def?.label ?? id}</div>
            <div className="ansi-hex">{toHex6(val, theme.tokens['bg.base']?.color ?? '#18191c')}</div>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="pane-scroll">
      <section className="palette-section">
        <h3 className="palette-title">Core Theme Swatches</h3>
        {renderGrid(CORE_SWATCHES)}
      </section>

      <section className="palette-section">
        <h3 className="palette-title">Terminal ANSI 16 (Normal)</h3>
        {renderGrid(ANSI_KEYS.slice(0, 8))}
      </section>

      <section className="palette-section">
        <h3 className="palette-title">Terminal ANSI 16 (Bright)</h3>
        {renderGrid(ANSI_KEYS.slice(8, 16))}
        <p style={{ margin: '10px 0 0', fontSize: 10.5, color: 'var(--ui-fg-faint)' }}>
          Exported directly to Zed <code>terminal.ansi.*</code> (+ auto-derived <code>dim_*</code>) and Vim{' '}
          <code>g:terminal_ansi_colors</code>. Helix inherits your terminal emulator palette.
        </p>
      </section>

      {editing && (
        <ColorPopover
          label={TOKEN_MAP[editing.id]?.label ?? editing.id}
          color={theme.tokens[editing.id]?.color ?? '#888888'}
          anchorRect={editing.rect}
          quickSwatches={quickSwatches}
          onChange={(hex) => onUpdate(editing.id, { color: hex })}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
