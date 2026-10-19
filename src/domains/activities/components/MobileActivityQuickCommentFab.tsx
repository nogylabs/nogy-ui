import type { CSSProperties } from 'react';
import { MessageCircle } from 'lucide-react';

type Props = {
  onClick: () => void;
};

export default function MobileActivityQuickCommentFab({ onClick }: Props) {
  return (
    <button type="button" aria-label="Add comment" onClick={onClick} style={fabStyle}>
      <MessageCircle size={20} />
    </button>
  );
}

const fabStyle: CSSProperties = {
  position: 'fixed',
  right: 68,
  bottom: 'calc(16px + env(safe-area-inset-bottom))',
  zIndex: 30,
  width: 44,
  height: 44,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  border: 0,
  borderRadius: 999,
  background: '#FFFFFF',
  color: '#111827',
  boxShadow: '0 10px 24px rgba(16, 24, 40, 0.24)',
  cursor: 'pointer',
};
