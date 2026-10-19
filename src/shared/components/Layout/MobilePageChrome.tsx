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
  background: '#FFFFFF',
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
  borderBottom: '1px solid #EAECF0',
  background: '#FFFFFF',
};
