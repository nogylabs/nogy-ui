import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

type ResponsiveSheetProps = {
  open: boolean;
  title: ReactNode;
  /** Plain label for aria when `title` is not a string (NG-726-P15 drawer brand). */
  titleLabel?: string;
  onClose: () => void;
  children: ReactNode;
  placement?: 'drawer' | 'form' | 'full-height' | 'bottom';
  footer?: ReactNode;
  zIndex?: number;
  /** Bottom sheet only — overrides default `85vh` (NGB-065 move step). */
  maxHeight?: string | number;
};

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

let bodyScrollLockCount = 0;
let originalBodyOverflow = '';

export default function ResponsiveSheet({
  open,
  title,
  titleLabel,
  onClose,
  children,
  placement = 'full-height',
  footer,
  zIndex = 1000,
  maxHeight,
}: ResponsiveSheetProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeLabel = titleLabel || (typeof title === 'string' ? title : 'panel');

  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (bodyScrollLockCount === 0) originalBodyOverflow = document.body.style.overflow;
    bodyScrollLockCount += 1;
    document.body.style.overflow = 'hidden';

    const frame = window.requestAnimationFrame(() => {
      const firstFocusable = panelRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      (firstFocusable || panelRef.current)?.focus();
    });

    return () => {
      window.cancelAnimationFrame(frame);
      bodyScrollLockCount = Math.max(0, bodyScrollLockCount - 1);
      if (bodyScrollLockCount === 0) document.body.style.overflow = originalBodyOverflow;
      previouslyFocused?.focus();
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  const panelStyle: CSSProperties =
    placement === 'drawer'
      ? {
          ...basePanelStyle,
          // Match desktop user/settings nav (NG-756-PX)
          background: 'var(--ng-shell-sidebar, var(--ng-surface-chrome, #fff))',
          color: 'var(--ng-shell-fg, var(--ng-fg, #1D2939))',
          left: 0,
          top: 0,
          bottom: 0,
          width: 'min(88vw, 360px)',
          borderRight: '1px solid var(--ng-shell-border, var(--ng-border, #EAECF0))',
        }
      : placement === 'form'
        ? { ...basePanelStyle, top: 0, bottom: 0, right: 0, width: 'min(520px, 100%)' }
      : placement === 'bottom'
        ? {
            ...basePanelStyle,
            left: 0,
            right: 0,
            bottom: 0,
            width: '100%',
            maxHeight: maxHeight ?? '85vh',
            paddingTop: 0,
            borderRadius: '16px 16px 0 0',
          }
        : {
            ...basePanelStyle,
            inset: 0,
            width: '100%',
          };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }

    if (event.key !== 'Tab' || !panelRef.current) return;
    const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
    if (focusable.length === 0) {
      event.preventDefault();
      panelRef.current.focus();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div style={{ ...overlayStyle, zIndex }} aria-hidden={false}>
      <button
        type="button"
        aria-label={`Close ${closeLabel}`}
        style={{ ...backdropStyle, background: placement === 'bottom' ? 'rgba(0, 0, 0, 0.4)' : backdropStyle.background }}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        style={panelStyle}
        onKeyDown={handleKeyDown}
      >
        {placement === 'bottom' ? (
          <div style={handleRowStyle} aria-hidden>
            <span style={handleStyle} />
          </div>
        ) : null}
        <div style={headerStyle}>
          <h2 id={titleId} style={titleStyle}>
            {title}
          </h2>
          <button type="button" aria-label={`Close ${closeLabel}`} onClick={onClose} style={closeButtonStyle}>
            <X size={20} />
          </button>
        </div>
        <div style={bodyStyle}>{children}</div>
        {footer ? <div style={footerStyle}>{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

const overlayStyle: CSSProperties = {
  position: 'fixed',
  inset: 0,
};

const backdropStyle: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  border: 0,
  background: 'rgba(16, 24, 40, 0.48)',
  cursor: 'default',
};

const basePanelStyle: CSSProperties = {
  position: 'fixed',
  display: 'flex',
  flexDirection: 'column',
  minHeight: 0,
  background: 'var(--ng-surface-panel, #fff)',
  color: 'var(--ng-fg, #1D2939)',
  boxShadow: '0 20px 48px rgba(16, 24, 40, 0.2)',
  paddingTop: 'env(safe-area-inset-top)',
  paddingBottom: 'env(safe-area-inset-bottom)',
  outline: 'none',
};

const handleRowStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'center',
  paddingTop: 12,
  paddingBottom: 4,
  flexShrink: 0,
};

const handleStyle: CSSProperties = {
  width: 40,
  height: 4,
  borderRadius: 999,
  background: '#D0D5DD',
};

const headerStyle: CSSProperties = {
  minHeight: 56,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  padding: '8px 12px 8px 16px',
  borderBottom: '1px solid var(--ng-border, #EAECF0)',
  flexShrink: 0,
  background: 'inherit',
  color: 'inherit',
};

const titleStyle: CSSProperties = {
  margin: 0,
  minWidth: 0,
  flex: 1,
  display: 'flex',
  alignItems: 'center',
  fontSize: 16,
  lineHeight: 1.4,
  fontWeight: 700,
  // NG-756-PX6 mobile: inherit panel colour (drawer = --ng-shell-fg on dark sidebar)
  color: 'inherit',
};

const closeButtonStyle: CSSProperties = {
  minWidth: 40,
  minHeight: 40,
  border: 0,
  borderRadius: 8,
  background: 'transparent',
  color: 'inherit',
  opacity: 0.72,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};

const bodyStyle: CSSProperties = {
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  overscrollBehavior: 'contain',
};

const footerStyle: CSSProperties = {
  borderTop: '1px solid var(--ng-border, #EAECF0)',
  padding: '12px 16px',
  flexShrink: 0,
};
