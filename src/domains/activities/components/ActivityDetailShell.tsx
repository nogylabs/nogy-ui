import React from 'react';

export type ActivityDetailShellSurface = 'panel' | 'page' | 'modal';

type ActivityDetailShellProps = {
  surface: ActivityDetailShellSurface;
  presentation?: 'desktop' | 'mobile';
  header: React.ReactNode;
  main: React.ReactNode;
  rail: React.ReactNode;
};

export default function ActivityDetailShell({
  surface,
  presentation = 'desktop',
  header,
  main,
  rail,
}: ActivityDetailShellProps) {
  const isCompact = surface === 'modal' || presentation === 'mobile';

  return (
    <div style={presentation === 'mobile' ? mobileShellStyle : surface === 'panel' ? panelShellStyle : pageShellStyle}>
      <div style={presentation === 'mobile' ? mobileHeaderStyle : headerStyle}>{header}</div>
      <div style={presentation === 'mobile' ? mobileContentStyle : contentStyle}>
        <div style={isCompact ? compactGridStyle : gridStyle}>
          <div style={mainColumnStyle}>{main}</div>
          {rail ? <aside style={railColumnStyle}>{rail}</aside> : null}
        </div>
      </div>
    </div>
  );
}

export const detailSectionStyle: React.CSSProperties = {
  marginBottom: 24,
};

export const detailLabelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 13,
  fontWeight: 600,
  color: '#344054',
  marginBottom: 8,
};

export const detailCardStyle: React.CSSProperties = {
  padding: 16,
  background: '#F9FAFB',
  border: '1px solid #EAECF0',
  borderRadius: 8,
};

const panelShellStyle: React.CSSProperties = {
  height: '100%',
  minHeight: 0,
  width: '100%',
  display: 'flex',
  flexDirection: 'column',
  background: 'var(--ng-surface-panel, #fff)',
  borderLeft: '1px solid #EAECF0',
};

const pageShellStyle: React.CSSProperties = {
  minHeight: '100%',
  display: 'flex',
  flexDirection: 'column',
  background: 'var(--ng-surface-panel, #fff)',
};

const headerStyle: React.CSSProperties = {
  flexShrink: 0,
  padding: 24,
  borderBottom: '1px solid #EAECF0',
};

const contentStyle: React.CSSProperties = {
  flex: 1,
  minHeight: 0,
  overflow: 'auto',
  padding: 24,
};

const gridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 2fr) minmax(260px, 1fr)',
  gap: 24,
  alignItems: 'flex-start',
};

const compactGridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  gap: 24,
};

const mainColumnStyle: React.CSSProperties = {
  minWidth: 0,
};

const railColumnStyle: React.CSSProperties = {
  minWidth: 0,
};

const mobileShellStyle: React.CSSProperties = {
  flex: 1,
  height: '100%',
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  background: 'var(--ng-surface-panel, #fff)',
  overflow: 'hidden',
};

const mobileHeaderStyle: React.CSSProperties = {
  flexShrink: 0,
  zIndex: 6,
  padding: 12,
  paddingTop: 'max(12px, env(safe-area-inset-top))',
  borderBottom: '1px solid #EAECF0',
  background: 'var(--ng-surface-panel, #fff)',
};

const mobileContentStyle: React.CSSProperties = {
  flex: 1,
  minHeight: 0,
  minWidth: 0,
  overflow: 'auto',
  padding: 12,
};
