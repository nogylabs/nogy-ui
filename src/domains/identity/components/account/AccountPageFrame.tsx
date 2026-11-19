import type { CSSProperties, ReactNode } from 'react';
import useMediaQuery from '../../../../shared/hooks/useMediaQuery';
import { MOBILE_SHELL_MEDIA_QUERY } from '../../../../shared/lib/viewportBreakpoints';

type Props = {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
};

export default function AccountPageFrame({ title, subtitle, icon, actions, children }: Props) {
  const isMobile = useMediaQuery(MOBILE_SHELL_MEDIA_QUERY);

  const pageStyle: CSSProperties = {
    padding: isMobile ? 0 : '24px 32px',
    height: '100%',
    overflow: 'auto',
    background: isMobile ? '#F9FAFB' : undefined,
  };

  return (
    <div style={pageStyle}>
      <div style={{ padding: 0, maxWidth: 1180, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {icon ? (
              <span
                style={{
                  display: 'grid',
                  placeItems: 'center',
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: '#111827',
                  color: '#fff',
                  flexShrink: 0,
                }}
              >
                {icon}
              </span>
            ) : null}
            <div>
              <h1 style={{ margin: 0, fontSize: 20, fontWeight: 600, letterSpacing: '-0.02em', color: '#111827' }}>{title}</h1>
              {subtitle ? (
                <p style={{ margin: '4px 0 0', fontSize: 12, color: '#667085' }}>{subtitle}</p>
              ) : null}
            </div>
          </div>
          {actions ? <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>{actions}</div> : null}
        </div>
        {children}
      </div>
    </div>
  );
}