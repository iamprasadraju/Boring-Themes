import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  hexToOklch,
  oklchToHex,
  parseHex,
  rgbaToHex,
} from '../../core/color';

interface ColorPopoverProps {
  label: string;
  color: string;
  allowAlpha?: boolean;
  anchorRect: DOMRect;
  quickSwatches: string[];
  onChange: (nextHex: string) => void;
  onClose: () => void;
}

export function ColorPopover({
  label,
  color,
  allowAlpha = false,
  anchorRect,
  quickSwatches,
  onChange,
  onClose,
}: ColorPopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [hexDraft, setHexDraft] = useState(color);

  useEffect(() => {
    setHexDraft(color);
  }, [color]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const lch = hexToOklch(color);

  // Position cleanly inside viewport
  const popoverW = 248;
  const popoverH = allowAlpha ? 286 : 258;
  let left = anchorRect.right - popoverW;
  let top = anchorRect.bottom + 6;
  if (left < 8) left = 8;
  if (left + popoverW > window.innerWidth - 8) left = window.innerWidth - popoverW - 8;
  if (top + popoverH > window.innerHeight - 8) {
    top = Math.max(8, anchorRect.top - popoverH - 6);
  }

  const hueGradient =
    'linear-gradient(to right, #e07a7a, #dfbe7e, #95c48c, #7fb8c9, #85b1df, #c99bd6, #e07a7a)';

  const lGradient = `linear-gradient(to right, ${oklchToHex({ ...lch, l: 0.08, a: 1 })}, ${oklchToHex({ ...lch, l: 0.55, a: 1 })}, ${oklchToHex({ ...lch, l: 0.96, a: 1 })})`;
  const cGradient = `linear-gradient(to right, ${oklchToHex({ ...lch, c: 0, a: 1 })}, ${oklchToHex({ ...lch, c: 0.24, a: 1 })})`;
  const aGradient = `linear-gradient(to right, ${oklchToHex({ ...lch, a: 0 })}, ${oklchToHex({ ...lch, a: 1 })})`;

  const commitHex = (raw: string) => {
    setHexDraft(raw);
    const parsed = parseHex(raw);
    if (parsed) {
      onChange(rgbaToHex(parsed, allowAlpha && parsed.a < 0.998));
    }
  };

  return (
    <div
      ref={ref}
      className="color-popover"
      style={{ left, top }}
      role="dialog"
      aria-label={`Edit ${label}`}
    >
      <div className="popover-head">
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {label}
        </span>
        <button onClick={onClose} aria-label="Close color picker" style={{ color: 'var(--ui-fg-muted)' }}>
          <X size={13} />
        </button>
      </div>

      <div className="popover-preview-bar">
        <div className="popover-large-chip">
          <span style={{ background: color }} />
        </div>
        <input
          className="popover-hex-input"
          value={hexDraft}
          onChange={(e) => commitHex(e.target.value)}
          spellCheck={false}
          aria-label="Hex color value"
        />
      </div>

      <div className="slider-row">
        <span>L</span>
        <input
          type="range"
          min={0.05}
          max={0.99}
          step={0.005}
          value={lch.l}
          style={{ background: lGradient }}
          onChange={(e) =>
            onChange(oklchToHex({ ...lch, l: parseFloat(e.target.value) }))
          }
          aria-label="OKLCH Lightness"
        />
        <span style={{ textAlign: 'right' }}>{Math.round(lch.l * 100)}%</span>
      </div>

      <div className="slider-row">
        <span>C</span>
        <input
          type="range"
          min={0}
          max={0.32}
          step={0.002}
          value={Math.min(0.32, lch.c)}
          style={{ background: cGradient }}
          onChange={(e) =>
            onChange(oklchToHex({ ...lch, c: parseFloat(e.target.value) }))
          }
          aria-label="OKLCH Chroma"
        />
        <span style={{ textAlign: 'right' }}>{lch.c.toFixed(2)}</span>
      </div>

      <div className="slider-row">
        <span>H</span>
        <input
          type="range"
          min={0}
          max={360}
          step={1}
          value={lch.h}
          style={{ background: hueGradient }}
          onChange={(e) =>
            onChange(oklchToHex({ ...lch, h: parseFloat(e.target.value) }))
          }
          aria-label="OKLCH Hue"
        />
        <span style={{ textAlign: 'right' }}>{Math.round(lch.h)}°</span>
      </div>

      {allowAlpha && (
        <div className="slider-row">
          <span>A</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={lch.a}
            style={{ background: aGradient }}
            onChange={(e) =>
              onChange(oklchToHex({ ...lch, a: parseFloat(e.target.value) }))
            }
            aria-label="Alpha transparency"
          />
          <span style={{ textAlign: 'right' }}>{Math.round(lch.a * 100)}%</span>
        </div>
      )}

      <div className="popover-swatches">
        {quickSwatches.slice(0, 16).map((sw, i) => (
          <button
            key={`${sw}-${i}`}
            className="mini-swatch"
            style={{ background: sw }}
            title={sw}
            onClick={() => onChange(sw)}
          />
        ))}
      </div>
    </div>
  );
}
