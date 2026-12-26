import { useEffect, useRef, useState } from 'react';
import { Copy, RotateCcw } from 'lucide-react';
import { TOKEN_MAP } from '../core/catalog';
import {
  formatHsl,
  formatRgb,
  hexToHsv,
  hsvToHex,
  hsvToRgba,
  parseHex,
  rgbaToHex,
  rgbaToHsv,
  toHex8,
  type HSV,
} from '../core/color';
import { resolveToken, type CanonicalTheme, type EditorId } from '../core/schema';

interface ColorPopoverProps {
  tokenId: string;
  field: 'color' | 'bg';
  top: number;
  scope: 'all' | EditorId;
  theme: CanonicalTheme;
  baseTheme: CanonicalTheme;
  onChange: (hex: string) => void;
  onReset: (field: 'color' | 'bg') => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

type PickerMode = 'hex' | 'rgb' | 'hsl';

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function sameRgba(a: string, b: string): boolean {
  const pa = parseHex(a);
  const pb = parseHex(b);
  if (!pa || !pb) return a === b;
  return (
    Math.round(pa.r) === Math.round(pb.r) &&
    Math.round(pa.g) === Math.round(pb.g) &&
    Math.round(pa.b) === Math.round(pb.b) &&
    Math.abs(pa.a - pb.a) < 0.002
  );
}

function hexInputValue(color: string): string {
  return toHex8(color).toUpperCase();
}

export function ColorPopover({
  tokenId,
  field,
  top,
  scope,
  theme,
  baseTheme,
  onChange,
  onReset,
  onClose,
  onNotify,
}: ColorPopoverProps) {
  const editorScope = scope === 'all' ? undefined : scope;
  const value = resolveToken(theme, tokenId, editorScope);
  const baseValue = resolveToken(baseTheme, tokenId, editorScope);
  const currentColor = field === 'bg' ? (value.bg ?? value.color) : value.color;
  const savedColor = field === 'bg' ? (baseValue.bg ?? baseValue.color) : baseValue.color;
  const canReset = !sameRgba(currentColor, savedColor);

  const [hsv, setHsv] = useState<HSV>(() => hexToHsv(currentColor));
  const [hexInput, setHexInput] = useState(() => hexInputValue(currentColor));
  const [mode, setMode] = useState<PickerMode>('hex');
  const [hexInvalid, setHexInvalid] = useState(false);
  const lastEmitted = useRef<string | null>(null);
  const svRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (lastEmitted.current && sameRgba(lastEmitted.current, currentColor)) return;
    setHsv(hexToHsv(currentColor));
    setHexInput(hexInputValue(currentColor));
    setHexInvalid(false);
  }, [currentColor]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const emit = (next: HSV) => {
    const hex = hsvToHex(next);
    setHsv(next);
    setHexInput(hexInputValue(hex));
    setHexInvalid(false);
    lastEmitted.current = hex;
    onChange(hex);
  };

  const updateSv = (clientX: number, clientY: number) => {
    const el = svRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const s = clamp01((clientX - rect.left) / rect.width);
    const v = 1 - clamp01((clientY - rect.top) / rect.height);
    emit({ ...hsv, s, v });
  };

  const updateHue = (clientX: number) => {
    const el = document.getElementById('picker-hue-slider');
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const h = clamp01((clientX - rect.left) / rect.width) * 360;
    emit({ ...hsv, h });
  };

  const updateAlpha = (clientX: number) => {
    const el = document.getElementById('picker-alpha-slider');
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const a = clamp01((clientX - rect.left) / rect.width);
    emit({ ...hsv, a });
  };

  const onHexChange = (raw: string) => {
    setHexInput(raw);
    const trimmed = raw.replace(/^#/, '');
    if (![3, 4, 6, 8].includes(trimmed.length)) {
      setHexInvalid(trimmed.length > 0);
      return;
    }
    const parsed = parseHex(raw);
    if (!parsed) {
      setHexInvalid(true);
      return;
    }
    const next = rgbaToHsv(parsed);
    const hex = rgbaToHex(parsed, parsed.a < 0.998);
    setHsv(next);
    setHexInvalid(false);
    lastEmitted.current = hex;
    onChange(hex);
  };

  const hueColor = `hsl(${hsv.h} 100% 50%)`;
  const opaque = rgbaToHex(hsvToRgba({ ...hsv, a: 1 }), false);
  const tokenLabel = TOKEN_MAP[tokenId]?.label ?? tokenId;
  const valueText = mode === 'rgb' ? formatRgb(currentColor) : formatHsl(currentColor);

  const copyValue = async () => {
    try {
      await navigator.clipboard.writeText(mode === 'hex' ? hexInput.toUpperCase() : valueText);
      onNotify(`Copied ${mode === 'hex' ? hexInput.toUpperCase() : valueText}`);
    } catch {
      onNotify('Clipboard unavailable');
    }
  };

  return (
    <div className="popover-layer" onMouseDown={onClose}>
      <div
        ref={popoverRef}
        className="color-popover"
        style={{ top }}
        role="dialog"
        aria-label={`Color picker for ${tokenLabel}${field === 'bg' ? ' background' : ''}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div
          ref={svRef}
          className="sv-field"
          style={{ backgroundColor: hueColor }}
          role="slider"
          aria-label="Saturation and brightness"
          aria-valuetext={`Saturation ${Math.round(hsv.s * 100)}%, brightness ${Math.round(hsv.v * 100)}%`}
          tabIndex={0}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            updateSv(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (e.buttons === 1) updateSv(e.clientX, e.clientY);
          }}
        >
          <div className="sv-shade-white" />
          <div className="sv-shade-black" />
          <div
            className="sv-pointer"
            style={{
              left: `${hsv.s * 100}%`,
              top: `${(1 - hsv.v) * 100}%`,
            }}
          />
        </div>

        <div className="picker-sliders">
          <div
            id="picker-hue-slider"
            className="picker-slider hue-slider"
            role="slider"
            aria-label="Hue"
            aria-valuemin={0}
            aria-valuemax={360}
            aria-valuenow={Math.round(hsv.h)}
            tabIndex={0}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              updateHue(e.clientX);
            }}
            onPointerMove={(e) => {
              if (e.buttons === 1) updateHue(e.clientX);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') emit({ ...hsv, h: (hsv.h + 359) % 360 });
              if (e.key === 'ArrowRight') emit({ ...hsv, h: (hsv.h + 1) % 360 });
            }}
          >
            <div className="slider-thumb" style={{ left: `${(hsv.h / 360) * 100}%`, background: hueColor }} />
          </div>
          <div
            id="picker-alpha-slider"
            className="picker-slider alpha-slider"
            role="slider"
            aria-label="Alpha"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(hsv.a * 100)}
            tabIndex={0}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              updateAlpha(e.clientX);
            }}
            onPointerMove={(e) => {
              if (e.buttons === 1) updateAlpha(e.clientX);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') emit({ ...hsv, a: clamp01(hsv.a - 0.01) });
              if (e.key === 'ArrowRight') emit({ ...hsv, a: clamp01(hsv.a + 0.01) });
            }}
          >
            <div className="alpha-checker" />
            <div
              className="alpha-gradient"
              style={{ backgroundImage: `linear-gradient(to right, transparent, ${opaque})` }}
            />
            <div
              className="slider-thumb"
              style={{ left: `${hsv.a * 100}%`, background: opaque }}
            />
          </div>
        </div>

        <div className="picker-modes" role="tablist" aria-label="Color format">
          {(['hex', 'rgb', 'hsl'] as const).map((m) => (
            <button
              type="button"
              key={m}
              role="tab"
              aria-selected={mode === m}
              className={`picker-mode ${mode === m ? 'is-active' : ''}`}
              onClick={() => setMode(m)}
            >
              {m.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="picker-value-row">
          {mode === 'hex' ? (
            <input
              className={`picker-hex-input ${hexInvalid ? 'is-invalid' : ''}`}
              aria-label="Hex color"
              value={hexInput}
              spellCheck={false}
              onChange={(e) => onHexChange(e.target.value)}
              onBlur={() => {
                if (hexInvalid) {
                  setHexInput(hexInputValue(currentColor));
                  setHexInvalid(false);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              }}
            />
          ) : (
            <button type="button" className="picker-value-readout" onClick={copyValue} title="Copy value">
              <span>{valueText}</span>
              <Copy size={12} />
            </button>
          )}
        </div>

        <button
          type="button"
          className="picker-reset"
          disabled={!canReset}
          onClick={() => onReset(field)}
        >
          <RotateCcw size={13} />
          <span>Reset to saved color</span>
        </button>
      </div>
    </div>
  );
}
