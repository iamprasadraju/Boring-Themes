import { useState } from 'react';
import { Link2, RotateCcw } from 'lucide-react';
import { contrastRatio, toHex6, wcagGrade } from '../../core/color';
import {
  isTokenOverridden,
  resolveToken,
  type CanonicalTheme,
  type EditorId,
  type TokenDefinition,
  type TokenValue,
} from '../../core/schema';
import { ColorPopover } from './ColorPopover';

interface TokenRowProps {
  def: TokenDefinition;
  theme: CanonicalTheme;
  activeScope: 'all' | EditorId;
  selected: boolean;
  quickSwatches: string[];
  onSelect: (id: string) => void;
  onUpdate: (tokenId: string, patch: Partial<TokenValue>, editor?: EditorId) => void;
  onResetOverride: (tokenId: string, editor: EditorId) => void;
}

export function TokenRow({
  def,
  theme,
  activeScope,
  selected,
  quickSwatches,
  onSelect,
  onUpdate,
  onResetOverride,
}: TokenRowProps) {
  const [popoverTarget, setPopoverTarget] = useState<{
    field: 'color' | 'bg';
    rect: DOMRect;
  } | null>(null);

  const editEditor: EditorId | undefined = activeScope === 'all' ? undefined : activeScope;
  const val = resolveToken(theme, def.id, editEditor);
  const overriddenHere = editEditor ? isTokenOverridden(theme, def.id, editEditor) : false;
  const anyOverride =
    isTokenOverridden(theme, def.id, 'helix') ||
    isTokenOverridden(theme, def.id, 'zed') ||
    isTokenOverridden(theme, def.id, 'vim');

  const nativePreview =
    activeScope === 'all'
      ? `hx: ${def.mappings.helix.keys[0]}`
      : def.mappings[activeScope].keys[0];

  let contrastText: string | null = null;
  let contrastClass = 'ok';
  if (def.contrastAgainst) {
    const bgVal = resolveToken(theme, def.contrastAgainst, editEditor);
    const ratio = contrastRatio(val.color, bgVal.color);
    const grade = wcagGrade(ratio);
    contrastText = `${ratio.toFixed(1)}`;
    contrastClass =
      grade === 'AAA' || grade === 'AA'
        ? 'ok'
        : grade === 'AA Large'
          ? 'warn'
          : 'fail';
  }

  return (
    <div
      className={`token-row ${selected ? 'selected' : ''}`}
      data-token-row={def.id}
    >
      <div className="token-meta" onClick={() => onSelect(def.id)}>
        <div className="token-label-row">
          <span className="token-label">{def.label}</span>
          {overriddenHere || (activeScope === 'all' && anyOverride) ? (
            <span
              className="override-dot"
              title="Has per-editor override"
            />
          ) : (
            <Link2
              size={10}
              strokeWidth={1.6}
              style={{ color: 'var(--ui-fg-faint)', flexShrink: 0, opacity: 0.7 }}
              aria-label="Synced across all editors"
            />
          )}
        </div>
        <span className="token-sub" title={nativePreview}>
          {nativePreview}
        </span>
      </div>

      <div className="token-controls">
        {contrastText && (
          <span
            className={`contrast-pill ${contrastClass}`}
            title={`WCAG contrast ratio vs ${def.contrastAgainst}: ${contrastText}:1`}
          >
            {contrastText}
          </span>
        )}

        {def.supportsStyles && (
          <>
            <button
              className={`style-toggle ${val.bold ? 'active' : ''}`}
              title="Bold"
              onClick={() => onUpdate(def.id, { bold: !val.bold }, editEditor)}
              style={{ fontWeight: 700 }}
            >
              B
            </button>
            <button
              className={`style-toggle ${val.italic ? 'active' : ''}`}
              title="Italic"
              onClick={() => onUpdate(def.id, { italic: !val.italic }, editEditor)}
              style={{ fontStyle: 'italic' }}
            >
              I
            </button>
          </>
        )}

        {def.supportsBg && (
          <button
            className="swatch-trigger"
            style={{ paddingRight: 3 }}
            title="Background color"
            onClick={(e) => {
              onSelect(def.id);
              setPopoverTarget({
                field: 'bg',
                rect: e.currentTarget.getBoundingClientRect(),
              });
            }}
          >
            <span className="swatch-chip">
              <span style={{ background: val.bg ?? 'transparent' }} />
            </span>
          </button>
        )}

        <button
          className="swatch-trigger"
          title={`Primary color (${val.color})`}
          onClick={(e) => {
            onSelect(def.id);
            setPopoverTarget({
              field: 'color',
              rect: e.currentTarget.getBoundingClientRect(),
            });
          }}
        >
          <span className="swatch-chip">
            <span style={{ background: val.color }} />
          </span>
          <span className="swatch-hex">{toHex6(val.color, theme.tokens['bg.base']?.color ?? '#18191c')}</span>
        </button>

        {editEditor && overriddenHere && (
          <button
            className="style-toggle"
            title={`Reset ${editEditor} override to synced token`}
            onClick={() => onResetOverride(def.id, editEditor)}
          >
            <RotateCcw size={11} />
          </button>
        )}
      </div>

      {popoverTarget && (
        <ColorPopover
          label={popoverTarget.field === 'bg' ? `${def.label} (bg)` : def.label}
          color={popoverTarget.field === 'bg' ? (val.bg ?? theme.tokens['bg.base'].color) : val.color}
          allowAlpha={Boolean(def.allowAlpha)}
          anchorRect={popoverTarget.rect}
          quickSwatches={quickSwatches}
          onChange={(nextHex) =>
            onUpdate(
              def.id,
              popoverTarget.field === 'bg' ? { bg: nextHex } : { color: nextHex },
              editEditor,
            )
          }
          onClose={() => setPopoverTarget(null)}
        />
      )}
    </div>
  );
}
