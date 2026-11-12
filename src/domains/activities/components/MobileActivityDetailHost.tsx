import type { CSSProperties, ReactNode } from 'react';

type Props = {
  children: ReactNode;
};

/** Full-screen mobile detail frame. The shared Activity Detail header is the only header. */
export default function MobileActivityDetailHost({ children }: Props) {
  return <div style={hostStyle}>{children}</div>;
}

const hostStyle: CSSProperties = {
  flex: 1,
  height: '100%',
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  background: 'var(--ng-surface-panel, #fff)',
  overflow: 'hidden',
};
