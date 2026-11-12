import type { CSSProperties, ReactNode } from 'react';

export default function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={{ marginTop: 22 }}>
      <h2 style={headingStyle}>{title}</h2>
      <div
        style={{
          background: 'var(--ng-surface-panel, #FFFFFF)',
          borderTop: '1px solid var(--ng-border, #EAECF0)',
          borderBottom: '1px solid var(--ng-border, #EAECF0)',
        }}
      >
        {children}
      </div>
    </section>
  );
}

const headingStyle: CSSProperties = {
  margin: '0 16px 8px',
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  color: 'var(--ng-fg-muted, #667085)',
};
