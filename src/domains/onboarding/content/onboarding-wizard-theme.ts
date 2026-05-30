/** Example wizard palette (NG-608) — scoped to onboarding domain only. */
export const WIZARD_GREEN = '#16A34A';
export const WIZARD_GREEN_LIGHT = '#DCFCE7';
export const WIZARD_BLACK = '#0A0A0A';

export const wizardOverlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: 'rgba(0,0,0,0.55)',
  backdropFilter: 'blur(12px)',
  WebkitBackdropFilter: 'blur(12px)',
  zIndex: 2000,
  padding: 24,
};

export const wizardShellStyle: React.CSSProperties = {
  position: 'relative',
  display: 'flex',
  overflow: 'hidden',
  width: 'min(1100px, 92vw)',
  minHeight: 550,
  maxHeight: '90vh',
  borderRadius: 20,
  boxShadow: '0 40px 120px rgba(0,0,0,0.4), 0 0 0 1px rgba(0,0,0,0.08)',
};

export const wizardLeftPanelStyle: React.CSSProperties = {
  width: 340,
  flexShrink: 0,
  background: WIZARD_BLACK,
  borderRadius: '20px 0 0 20px',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'space-between',
  padding: 40,
};

export const wizardRightPanelStyle: React.CSSProperties = {
  flex: 1,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  background: '#fff',
  position: 'relative',
};

export const wizardPrimaryButtonStyle: React.CSSProperties = {
  background: WIZARD_BLACK,
  borderColor: WIZARD_BLACK,
};
