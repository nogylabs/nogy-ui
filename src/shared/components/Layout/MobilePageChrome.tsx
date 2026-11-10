import type { CSSProperties, ReactNode } from 'react';

type MobilePageChromeProps = {
  children: ReactNode;
  mobile: boolean;
  banner?: ReactNode;
  toolbar?: ReactNode;
};

export default function MobilePageChrome({
  children,
  mobile,
  banner,
  toolbar,
}: MobilePageChromeProps) {
  return (
    <main
      style={{
        ...mainStyle,
        ...(mobile ? mobileMainStyle : null),
      }}
    >
      {banner}
      {toolbar ? <div style={toolbarStyle}>{toolbar}</div> : null}
      {children}
    </main>
  );
}

const mainStyle: CSSProperties = {
  minWidth: 0,
  minHeight: 0,
  overflow: 'auto',
  background: 'var(--ng-surface-canvas, var(--ng-shell-bg, #fff))',
  color: 'var(--ng-fg, #111827)',
};

const mobileMainStyle: CSSProperties = {
  width: '100%',
  display: 'flex',
  flexDirection: 'column',
  paddingBottom: 'env(safe-area-inset-bottom)',
  overscrollBehavior: 'contain',
};

const toolbarStyle: CSSProperties = {
  position: 'sticky',
  top: 0,
  zIndex: 10,
  borderBottom: '1px solid var(--ng-border, #EAECF0)',
  background: 'var(--ng-surface-panel, var(--ng-shell-header, #fff))',
};
