import { useNavigate } from 'react-router-dom';
import { Calendar, LayoutDashboard, Sparkles, TrendingUp } from 'lucide-react';

export default function Dashboards() {
  const navigate = useNavigate();

  return (
    <div style={pageStyle}>
      <div style={wrapStyle}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}>
          <div style={{ position: 'relative' }}>
            <div style={heroIconStyle}>
              <LayoutDashboard size={48} color="#7C3AED" />
            </div>
            <div style={{ position: 'absolute', top: -10, right: -10 }}>
              <Sparkles size={30} color="#EAB308" />
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={titleStyle}>Dashboards Are Coming Soon!</div>
          <div style={subtitleStyle}>
            We're crafting something special for you. Think charts, graphs, and insights so good,
            you'll want to frame them.
          </div>
        </div>

        <div style={dashedCardStyle}>
          <div style={dashedCardInnerStyle}>
            <div style={featureGridStyle}>
              <div style={featureItemStyle}>
                <div style={{ ...featureIconStyle, background: '#DBEAFE' }}>
                  <TrendingUp size={24} color="#2563EB" />
                </div>
                <div style={featureTitleStyle}>Real-time Analytics</div>
                <div style={featureDescStyle}>Track progress and performance metrics</div>
              </div>

              <div style={featureItemStyle}>
                <div style={{ ...featureIconStyle, background: '#E9D5FF' }}>
                  <LayoutDashboard size={24} color="#7C3AED" />
                </div>
                <div style={featureTitleStyle}>Custom Dashboards</div>
                <div style={featureDescStyle}>Create personalized views for your team</div>
              </div>

              <div style={featureItemStyle}>
                <div style={{ ...featureIconStyle, background: '#DCFCE7' }}>
                  <Calendar size={24} color="#16A34A" />
                </div>
                <div style={featureTitleStyle}>Historical Data</div>
                <div style={featureDescStyle}>View trends and patterns over time</div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ paddingTop: 10 }}>
          <div style={ctaStyle}>
            In the meantime, check out your{' '}
            <button type="button" style={linkButtonStyle} onClick={() => navigate('/home/my-work')}>
              My Work
            </button>
            {' '}or browse{' '}
            <button type="button" style={linkButtonStyle} onClick={() => navigate('/home/workspaces')}>
              Workspaces
            </button>
            .
          </div>
        </div>

        <div style={{ paddingTop: 6 }}>
          <div style={tipStyle}>
            Pro tip: Dashboard features are worth the wait, but your current views are already pretty awesome. 😎
          </div>
        </div>
      </div>
    </div>
  );
}

const pageStyle: React.CSSProperties = {
  padding: '24px 32px',
  height: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const wrapStyle: React.CSSProperties = {
  maxWidth: 720,
  width: '100%',
  textAlign: 'center',
  display: 'flex',
  flexDirection: 'column',
  gap: 18,
};

const titleStyle: React.CSSProperties = {
  fontSize: 28,
  fontWeight: 700,
  color: '#111827',
};

const subtitleStyle: React.CSSProperties = {
  fontSize: 18,
  lineHeight: 1.6,
  color: '#667085',
  margin: '0 auto',
  maxWidth: 560,
};

const heroIconStyle: React.CSSProperties = {
  width: 96,
  height: 96,
  borderRadius: 999,
  background: 'linear-gradient(135deg, #E9D5FF, #DBEAFE)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const dashedCardStyle: React.CSSProperties = {
  border: '2px dashed #D0D5DD',
  borderRadius: 12,
  background: 'var(--ng-surface-panel, #fff)',
};

const dashedCardInnerStyle: React.CSSProperties = {
  padding: 18,
};

const featureGridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  gap: 14,
};

const featureItemStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 8,
  padding: 14,
};

const featureIconStyle: React.CSSProperties = {
  width: 48,
  height: 48,
  borderRadius: 10,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const featureTitleStyle: React.CSSProperties = {
  fontWeight: 700,
  fontSize: 13,
  color: '#111827',
};

const featureDescStyle: React.CSSProperties = {
  fontSize: 12,
  color: '#667085',
  textAlign: 'center',
  lineHeight: 1.5,
};

const ctaStyle: React.CSSProperties = {
  fontSize: 13,
  color: '#667085',
};

const linkButtonStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  padding: 0,
  margin: 0,
  color: '#111827',
  fontWeight: 700,
  cursor: 'pointer',
  textDecoration: 'underline',
  textUnderlineOffset: 3,
};

const tipStyle: React.CSSProperties = {
  fontSize: 12,
  color: '#667085',
  fontStyle: 'italic',
};
