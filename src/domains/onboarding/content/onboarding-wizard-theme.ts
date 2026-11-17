/**
 * Onboarding wizard palette — colours only (NGDEV-369-P2 / Q369.6).
 * Active menu → decorations/icons; Primary button → CTAs; Sidebar → left panel.
 */
export const WIZARD_GREEN = 'var(--ng-shell-selected, #16A34A)';
export const WIZARD_GREEN_LIGHT = 'color-mix(in srgb, var(--ng-shell-selected, #16A34A) 18%, #fff)';
export const WIZARD_BLACK = 'var(--ng-primary, #0A0A0A)';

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
  width: 250,
  flexShrink: 0,
  background: 'var(--ng-shell-sidebar, var(--ng-primary, #0A0A0A))',
  color: 'var(--ng-shell-fg, #fff)',
  borderRadius: '20px 0 0 20px',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'space-between',
  padding: 20,
};

export const wizardRightPanelStyle: React.CSSProperties = {
  flex: 1,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  background: 'var(--ng-surface-panel, #fff)',
  position: 'relative',
};

export const wizardPrimaryButtonStyle: React.CSSProperties = {
  background: 'var(--ng-primary, #111827)',
  borderColor: 'var(--ng-primary, #111827)',
  color: 'var(--ng-primary-fg, #fff)',
};
