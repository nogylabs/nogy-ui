import type { CSSProperties } from 'react';
import { MessageCircle } from 'lucide-react';

type Props = {
  onClick: () => void;
};

/** Mobile Comment FAB — primary Create-FAB chrome + icon + Comment label (NG-726-P20). */
export default function MobileActivityQuickCommentFab({ onClick }: Props) {
  return (
    <button type="button" aria-label="Comment" onClick={onClick} style={fabStyle}>
      <MessageCircle size={18} aria-hidden />
      <span>Comment</span>
    </button>
  );
}

const fabStyle: CSSProperties = {
  position: 'fixed',
  right: 16,
  bottom: 'calc(16px + env(safe-area-inset-bottom))',
  zIndex: 30,
  minHeight: 44,
  padding: '10px 16px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  border: '1px solid var(--ng-primary, #111827)',
  borderRadius: 999,
  background: 'var(--ng-primary, #111827)',
  color: 'var(--ng-primary-fg, #FFFFFF)',
  fontSize: 14,
  fontWeight: 600,
  boxShadow: '0 10px 24px rgba(16, 24, 40, 0.24)',
  cursor: 'pointer',
};
