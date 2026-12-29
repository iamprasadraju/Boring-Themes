import {
  useEffect,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import type { SampleId } from '../../samples/codeSamples';

interface InPlaceEditorProps {
  variant: 'zed' | 'helix' | 'vim';
  compact?: boolean;
  source: string;
  cursorOffset: number;
  sampleId: SampleId;
  ariaLabel: string;
  inspectMode?: boolean;
  inspectId?: string;
  onChange: (source: string, cursorOffset: number) => void;
  onCursorChange: (cursorOffset: number) => void;
  highlightPadding: string;
  inputPadding: string;
  fontSize: number;
  lineHeight: number;
  selectionColor: string;
  overlay?: ReactNode;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

function indentUnit(sampleId: SampleId): string {
  return sampleId === 'rust' || sampleId === 'python' ? '    ' : '  ';
}

function activeOffset(el: HTMLTextAreaElement): number {
  return el.selectionDirection === 'backward' ? el.selectionStart : el.selectionEnd;
}

export function InPlaceEditor({
  variant,
  compact = false,
  source,
  cursorOffset,
  sampleId,
  ariaLabel,
  inspectMode = false,
  inspectId,
  onChange,
  onCursorChange,
  highlightPadding,
  inputPadding,
  fontSize,
  lineHeight,
  selectionColor,
  overlay,
  children,
  className,
  style,
}: InPlaceEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);
  const unit = indentUnit(sampleId);

  const syncScroll = () => {
    const textarea = textareaRef.current;
    const highlight = highlightRef.current;
    if (!textarea || !highlight) return;
    if (highlight.scrollTop !== textarea.scrollTop) highlight.scrollTop = textarea.scrollTop;
    if (highlight.scrollLeft !== textarea.scrollLeft) highlight.scrollLeft = textarea.scrollLeft;
  };

  useEffect(() => {
    if (inspectMode) textareaRef.current?.blur();
  }, [inspectMode]);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea || document.activeElement === textarea) return;
    const next = Math.max(0, Math.min(cursorOffset, textarea.value.length));
    if (textarea.selectionStart !== next || textarea.selectionEnd !== next) {
      textarea.setSelectionRange(next, next);
    }
  }, [cursorOffset, source]);

  useLayoutEffect(() => {
    syncScroll();
  });

  const focusRange = (start: number, end: number) => {
    window.requestAnimationFrame(() => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      textarea.focus({ preventScroll: true });
      textarea.setSelectionRange(start, end);
      onCursorChange(end);
      syncScroll();
    });
  };

  const handleChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    const offset = activeOffset(el);
    onChange(el.value, offset);
    onCursorChange(offset);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    const el = e.currentTarget;
    const start = el.selectionStart;
    const end = el.selectionEnd;

    if (e.key === 'Escape') {
      e.preventDefault();
      el.blur();
      return;
    }

    if (e.key === 'Tab' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      if (!e.shiftKey && start === end) {
        const next = source.slice(0, start) + unit + source.slice(end);
        onChange(next, start + unit.length);
        focusRange(start + unit.length, start + unit.length);
        return;
      }

      const firstLineStart = source.lastIndexOf('\n', start - 1) + 1;
      const lastTouchedIndex = end > start ? end - 1 : start;
      const nextBreak = source.indexOf('\n', lastTouchedIndex);
      const blockEnd = nextBreak === -1 ? source.length : nextBreak;
      const block = source.slice(firstLineStart, blockEnd);
      const lines = block.split('\n');

      if (!e.shiftKey) {
        const nextBlock = lines.map((line) => unit + line).join('\n');
        const added = lines.length * unit.length;
        const next = source.slice(0, firstLineStart) + nextBlock + source.slice(blockEnd);
        const nextStart = start + unit.length;
        const nextEnd = Math.max(nextStart, end + added);
        onChange(next, nextEnd);
        focusRange(nextStart, nextEnd);
        return;
      }

      let removedOnFirstLine = 0;
      const nextLines = lines.map((line, index) => {
        const match = /^[ \t]+/.exec(line);
        if (!match) return line;
        const removeCount = Math.min(match[0].length, unit.length);
        if (index === 0) removedOnFirstLine = removeCount;
        return line.slice(removeCount);
      });
      const nextBlock = nextLines.join('\n');
      if (nextBlock === block) return;
      const removedTotal = lines.reduce(
        (sum, line) => sum + Math.min(/^[ \t]*/.exec(line)?.[0].length ?? 0, unit.length),
        0,
      );
      const next = source.slice(0, firstLineStart) + nextBlock + source.slice(blockEnd);
      const nextStart = Math.max(firstLineStart, start - removedOnFirstLine);
      const nextEnd = Math.max(nextStart, end - removedTotal);
      onChange(next, nextEnd);
      focusRange(nextStart, nextEnd);
      return;
    }

    if (e.key === 'Enter' && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && start === end) {
      const lineStart = source.lastIndexOf('\n', start - 1) + 1;
      const before = source.slice(lineStart, start);
      const leading = /^[ \t]*/.exec(before)?.[0] ?? '';
      const trimmed = before.trimEnd();
      const opensBlock =
        sampleId === 'python'
          ? trimmed.endsWith(':')
          : sampleId === 'markdown'
            ? false
            : /[{[(:]$/.test(trimmed);
      const insert = `\n${leading}${opensBlock ? unit : ''}`;
      e.preventDefault();
      const next = source.slice(0, start) + insert + source.slice(end);
      onChange(next, start + insert.length);
      focusRange(start + insert.length, start + insert.length);
    }
  };

  const cursorSync = (e: { currentTarget: HTMLTextAreaElement }) =>
    onCursorChange(activeOffset(e.currentTarget));

  return (
    <div
      className={`inplace-surface inplace-${variant} ${compact ? 'is-compact' : ''} ${inspectMode ? 'is-inspecting' : ''} ${className ?? ''}`}
      style={
        {
          ...style,
          '--inplace-font-size': `${fontSize}px`,
          '--inplace-line-height': `${lineHeight}px`,
          '--inplace-highlight-pad': highlightPadding,
          '--inplace-input-pad': inputPadding,
          '--inplace-selection': selectionColor,
        } as CSSProperties
      }
      data-inspect={inspectMode ? inspectId : undefined}
    >
      <div className="inplace-highlight" ref={highlightRef}>
        {children}
      </div>
      <textarea
        ref={textareaRef}
        className="inplace-input"
        aria-label={ariaLabel}
        value={source}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onScroll={syncScroll}
        onSelect={cursorSync}
        onKeyUp={cursorSync}
        onMouseUp={cursorSync}
        onClick={cursorSync}
        onFocus={cursorSync}
        readOnly={inspectMode}
        tabIndex={inspectMode ? -1 : 0}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        wrap="off"
      />
      {overlay}
    </div>
  );
}
