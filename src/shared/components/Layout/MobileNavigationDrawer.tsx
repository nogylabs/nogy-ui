import type { ReactNode } from 'react';
import ResponsiveSheet from '../ResponsiveSheet';
import { InstanceBrand } from '../LogoDisplay';

type MobileNavigationDrawerProps = {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
};

export default function MobileNavigationDrawer({
  open,
  onClose,
  children,
}: MobileNavigationDrawerProps) {
  return (
    <ResponsiveSheet
      open={open}
      onClose={onClose}
      title={<InstanceBrand size={24} />}
      titleLabel="Navigation"
      placement="drawer"
    >
      <nav aria-label="Mobile navigation" style={{ minHeight: '100%', padding: '12px 0' }}>
        {children}
      </nav>
    </ResponsiveSheet>
  );
}
