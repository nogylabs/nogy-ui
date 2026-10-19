import type { CSSProperties } from 'react';
import { Plus } from 'lucide-react';

type MobileActivityCreateFabProps = {
  onClick: () => void;
  label?: string;
};

export default function MobileActivityCreateFab({ onClick, label = 'Create activity' }: MobileActivityCreateFabProps) {
  return (
    <button type="button" aria-label={label} onClick={onClick} style={fabStyle}>
      <Plus size={20} />
    </button>
  );
}

const fabStyle: CSSProperties = {
  position: 'fixed',
  right: 16,
  bottom: 'calc(16px + env(safe-area-inset-bottom))',
  zIndex: 30,
  width: 44,
  height: 44,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  border: 0,
  borderRadius: 999,
  background: '#111827',
  color: '#FFFFFF',
  boxShadow: '0 10px 24px rgba(16, 24, 40, 0.24)',
  cursor: 'pointer',
};
