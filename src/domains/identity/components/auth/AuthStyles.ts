export const authInput: React.CSSProperties = { 
  border: '1px solid #EAECF0', 
  borderRadius: 8, 
  padding: '10px 12px', 
  fontSize: 14, 
  width: '100%',
  boxSizing: 'border-box',
  fontFamily: 'inherit',
};

/** Input inside `AuthField`: leaves room for the leading icon. */
export const authFieldInput: React.CSSProperties = {
  ...authInput,
  minHeight: 46,
  borderRadius: 10,
  borderColor: '#D0D5DD',
  padding: '11px 14px 11px 40px',
  color: '#111827',
  background: '#fff',
  transition: 'border-color 0.15s, box-shadow 0.15s',
};

export const authButton: React.CSSProperties = { 
  border: 'none',
  borderRadius: 10,
  minHeight: 46,
  padding: '12px 16px',
  marginTop: 4,
  background: '#111827', 
  color: '#fff', 
  fontSize: 14,
  fontWeight: 600,
  fontFamily: 'inherit',
  cursor: 'pointer',
  transition: 'opacity 0.2s',
};

export const authButtonDisabled: React.CSSProperties = {
  ...authButton,
  opacity: 0.5,
  cursor: 'not-allowed',
};

export const authError: React.CSSProperties = {
  background: '#FEF3F2',
  color: '#B42318',
  border: '1px solid #FECDCA',
  padding: '10px 12px',
  borderRadius: 10,
  fontSize: 13,
};

export const authLink: React.CSSProperties = {
  color: '#111827',
  textDecoration: 'none',
  fontWeight: 500,
};

export const authMutedLink: React.CSSProperties = {
  color: '#667085',
  textDecoration: 'none',
};

export const authSuccessBadge: React.CSSProperties = {
  width: 56,
  height: 56,
  margin: '0 auto 20px',
  borderRadius: 999,
  display: 'grid',
  placeItems: 'center',
  background: '#ECFDF3',
  color: '#067647',
  fontSize: 26,
};

export const authSuccessText: React.CSSProperties = {
  color: '#667085',
  margin: '0 0 24px',
  fontSize: 14,
  lineHeight: 1.6,
};
