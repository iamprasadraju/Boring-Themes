import type { ReactNode } from 'react';
import type { CanonicalTheme, EditorId } from '../../core/schema';
import { getEditorColor } from './CodeTokens';

interface TerminalWindowProps {
  theme: CanonicalTheme;
  editor: EditorId;
  title: string;
  compact?: boolean;
  children: ReactNode;
}

export function TerminalWindow({ theme, editor, title, compact = false, children }: TerminalWindowProps) {
  const c = (id: string) => getEditorColor(theme, editor, id, 'color');

  return (
    <div
      className={`term-window ${compact ? 'is-compact' : ''}`}
      style={{
        background: c('bg.base'),
        color: c('fg.primary'),
        borderColor: c('border.default'),
      }}
    >
      <div
        className="term-titlebar"
        data-inspect="bg.chromeDeep"
        style={{
          background: c('bg.chromeDeep'),
          borderBottomColor: c('border.default'),
          color: c('fg.secondary'),
        }}
      >
        <span className="term-lights" aria-hidden="true">
          <span style={{ background: '#ff5f57' }} />
          <span style={{ background: '#febc2e' }} />
          <span style={{ background: '#28c840' }} />
        </span>
        <span className="term-title">{title}</span>
        <span className="term-title-space" aria-hidden="true" />
      </div>
      <div className="term-body">{children}</div>
    </div>
  );
}
