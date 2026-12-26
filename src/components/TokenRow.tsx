import { Bold, Contrast, Italic, RotateCcw } from 'lucide-react';
import { contrastRatio, getAlpha, toHex6, toHex8, wcagGrade } from '../core/color';
import { resolveToken, type CanonicalTheme, type EditorId, type TokenDefinition, type TokenValue } from '../core/schema';

interface TokenRowProps {
  def: TokenDefinition;
  value: TokenValue;
  theme: CanonicalTheme;
  baseValue: TokenValue;
  selected: boolean;
  scope: 'all' | EditorId;
  hasAnyOverride: boolean;
  isLocalChanged: boolean;
  onSelect: () => void;
  onOpenPicker: (field: 'color' | 'bg', rect: DOMRect) => void;
  onPatch: (patch: Partial<TokenValue>) => void;
  onReset: () => void;
  onNotify: (msg: string) => void;
}

export function TokenRow({
  def,
  value,
  theme,
  baseValue,
  selected,
  scope,
  hasAnyOverride,
  isLocalChanged,
  onSelect,
  onOpenPicker,
  onPatch,
  onReset,
  onNotify,
}: TokenRowProps) {
  const hex8 = toHex8(value.color).toUpperCase();
  const isTranslucent = getAlpha(value.color) < 0.998;
  const editor = scope === 'all' ? undefined : scope;
  const refId = def.contrastAgainst ?? 'bg.base';
  const refVal = resolveToken(theme, refId, editor);
  const bgHex = toHex6(refVal.color, theme.appearance === 'dark' ? '#000000' : '#ffffff');
  const ratio = contrastRatio(value.color, bgHex);
  const grade = wcagGrade(ratio);
  const contrastTip = `Contrast ${ratio.toFixed(2)}:1 against ${refId} · WCAG ${grade}`;

  const copyHex = async () => {
    try {
      await navigator.clipboard.writeText(hex8);
      onNotify(`Copied ${hex8}`);
    } catch {
      onNotify('Clipboard unavailable');
    }
  };

  return (
    <div
      className={`token-row ${selected ? 'is-selected' : ''}`}
      data-token-id={def.id}
      data-selected={selected ? 'true' : undefined}
    >
      <button
        type="button"
        className="token-swatch"
        style={{ '--swatch': value.color, '--checker': isTranslucent ? 'true' : 'false' } as React.CSSProperties}
        title={`Edit ${def.label}`}
        aria-label={`Edit color for ${def.label}`}
        onClick={(e) => {
          onSelect();
          onOpenPicker('color', e.currentTarget.getBoundingClientRect());
        }}
      />

      <button type="button" className="token-info" onClick={onSelect}>
        <span className="token-label">{def.label}</span>
        <span className="token-sub">
          <code>{def.id}</code>
          {hasAnyOverride && (
            <span
              className="override-dot"
              title={`Has editor overrides: ${Object.entries(theme.overrides)
                .filter(([, rec]) => rec && rec[def.id])
                .map(([ed]) => ed)
                .join(', ')}`}
            />
          )}
          {scope !== 'all' && isLocalChanged && <span className="scope-badge">{scope}</span>}
        </span>
      </button>

      <div className="token-actions">
        <button
          type="button"
          className="row-action"
          title={contrastTip}
          aria-label={contrastTip}
          onClick={() => onNotify(contrastTip)}
        >
          <Contrast size={13} />
        </button>
        {def.supportsStyles && (
          <>
            <button
              type="button"
              className={`row-action row-action-text ${value.bold ? 'is-on' : ''}`}
              title={`${value.bold ? 'Remove bold' : 'Apply bold'} (${scope === 'all' ? 'base' : scope})`}
              aria-pressed={Boolean(value.bold)}
              onClick={() => onPatch({ bold: !value.bold })}
            >
              <Bold size={13} />
            </button>
            <button
              type="button"
              className={`row-action row-action-text ${value.italic ? 'is-on' : ''}`}
              title={`${value.italic ? 'Remove italic' : 'Apply italic'} (${scope === 'all' ? 'base' : scope})`}
              aria-pressed={Boolean(value.italic)}
              onClick={() => onPatch({ italic: !value.italic })}
            >
              <Italic size={13} />
            </button>
          </>
        )}
        {def.supportsBg && (
          <button
            type="button"
            className="row-action row-bg-swatch"
            title={`Edit background color for ${def.label}`}
            aria-label={`Edit background color for ${def.label}`}
            onClick={(e) => {
              onSelect();
              onOpenPicker('bg', e.currentTarget.getBoundingClientRect());
            }}
          >
            <span
              className="row-bg-dot"
              style={{ '--swatch': value.bg ?? 'transparent' } as React.CSSProperties}
            />
          </button>
        )}
        {isLocalChanged && (
          <button
            type="button"
            className="row-action row-reset"
            title={scope === 'all' ? 'Reset to saved color' : `Reset ${scope} override`}
            aria-label={scope === 'all' ? 'Reset to saved color' : `Reset ${scope} override`}
            onClick={onReset}
            data-base-color={baseValue.color}
          >
            <RotateCcw size={13} />
          </button>
        )}
      </div>

      <button type="button" className="token-hex" title={`Copy ${hex8}`} onClick={copyHex}>
        {hex8}
      </button>
    </div>
  );
}
