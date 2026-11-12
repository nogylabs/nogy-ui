import type { CSSProperties, ReactNode } from 'react';
import { Menu } from 'lucide-react';
import { InstanceBrand } from '../LogoDisplay';

type MobileAppBarProps = {
  title: string;
  onMenu: () => void;
  menuLabel?: string;
  leadingIcon?: ReactNode;
  action?: ReactNode;
};

export default function MobileAppBar({
  title,
  onMenu,
  menuLabel = 'Open navigation',
  leadingIcon = <Menu size={22} />,
  action,
}: MobileAppBarProps) {
  return (
    <header style={headerStyle}>
      <button type="button" onClick={onMenu} aria-label={menuLabel} style={iconButtonStyle}>
        {leadingIcon}
      </button>
      <div style={titleWrapStyle}>
        <InstanceBrand size={24} />
        {title ? <span style={titleStyle}>{title}</span> : null}
      </div>
      <div style={actionStyle}>{action}</div>
    </header>
  );
}

const headerStyle: CSSProperties = {
  minHeight: 56,
  display: 'grid',
  gridTemplateColumns: '44px minmax(0, 1fr) 44px',
  alignItems: 'center',
  gap: 4,
  padding: 'env(safe-area-inset-top) 8px 0',
  borderBottom: '1px solid var(--ng-shell-border, var(--ng-border, #EAECF0))',
  // Prefer surface-chrome so personal Dark header tracks theme; org Custom still sets --ng-shell-header first when FOLLOW_ORG
  background: 'var(--ng-shell-header, var(--ng-surface-chrome, #fff))',
  // NG-756-PX6 mobile: never fall back to content --ng-fg (can be inverted for dark page while header stays wash)
  color: 'var(--ng-shell-header-fg, #667085)',
  zIndex: 20,
};

const iconButtonStyle: CSSProperties = {
  width: 40,
  height: 40,
  border: 0,
  borderRadius: 8,
  background: 'transparent',
  color: 'inherit',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};

const titleWrapStyle: CSSProperties = {
  minWidth: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
};

const titleStyle: CSSProperties = {
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  fontSize: 15,
  fontWeight: 700,
  color: 'inherit',
};

const actionStyle: CSSProperties = {
  width: 40,
  height: 40,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};
