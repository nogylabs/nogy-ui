import type { ReactNode } from 'react';

export default function SettingsHeader({title, description, children, extra}: {
  title: ReactNode;
  description: ReactNode;
  children?: ReactNode;
  extra?: ReactNode;
}) {
  return <div style={settingsHeaderRowStyle}>
    <div style={headerIntroColumnStyle}>
      <h2 style={settingsPageTitleStyle}>{title}</h2>
      {extra}
      <p style={settingsPageHelperStyle}>{description}</p>
    </div>
    <div style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:12,maxWidth:'100%',minWidth:0}}>{children}</div>
  </div>;
}

/** Title + intro on the left, settings tabs on the right (wraps on narrow viewports). */
const settingsHeaderRowStyle: React.CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'flex-end',
  justifyContent: 'space-between',
  gap: 16,
  marginBottom: 0,
  paddingBottom: 16,
  borderBottom: '1px solid #EAECF0',
};
const headerIntroColumnStyle: React.CSSProperties = {
  flex: '1 1 280px',
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
};
export const settingsPageTitleStyle: React.CSSProperties = {
  fontSize: 20,
  fontWeight: 700,
  color: '#111827',
  margin: 0,
  lineHeight: 1.3,
};
const settingsPageHelperStyle: React.CSSProperties = {
  fontSize: 13,
  color: '#667085',
  margin: '10px 0 0 0',
  lineHeight: 1.5,
  maxWidth: 'min(720px, 100%)',
};
