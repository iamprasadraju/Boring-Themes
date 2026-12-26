import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalShellProps {
  title: string;
  description?: ReactNode;
  width?: number;
  onClose: () => void;
  children: ReactNode;
  bodyClassName?: string;
  hideCloseButton?: boolean;
  labelledBy?: string;
}

export function ModalShell({
  title,
  description,
  width = 512,
  onClose,
  children,
  bodyClassName = '',
  hideCloseButton = false,
  labelledBy,
}: ModalShellProps) {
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

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-panel"
        style={{ width: `min(${width}px, calc(100vw - 40px))` }}
        role="dialog"
        aria-modal="true"
        aria-label={labelledBy ? undefined : title}
        aria-labelledby={labelledBy}
      >
        <div className="modal-head">
          <div className="modal-head-text">
            <h2 id={labelledBy}>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          {!hideCloseButton && (
            <button
              type="button"
              className="modal-close"
              aria-label="Close dialog"
              onClick={onClose}
            >
              <X size={16} />
            </button>
          )}
        </div>
        <div className={`modal-body ${bodyClassName}`}>{children}</div>
      </div>
    </div>
  );
}
