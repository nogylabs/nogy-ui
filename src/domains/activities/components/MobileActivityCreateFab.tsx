import type { CSSProperties } from 'react';
import { Plus, type LucideIcon } from 'lucide-react';

type MobileActivityCreateFabProps = {
  onClick: () => void;
  /** Accessible name (defaults to visible Create label). */
  label?: string;
  /** Visible button text (default Create). */
  text?: string;
  icon?: LucideIcon;
};

/** Mobile create FAB — primary ActionButton colors + Lucide icon + Create text (NG-726-P17). */
export default function MobileActivityCreateFab({
  onClick,
  label,
  text = 'Create',
  icon: Icon = Plus,
}: MobileActivityCreateFabProps) {
  const aria = label || text;
  return (
    <button type="button" aria-label={aria} onClick={onClick} style={fabStyle}>
      <Icon size={18} aria-hidden />
      <span>{text}</span>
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
