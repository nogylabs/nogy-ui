export default function UpdatedBadge() {
  return <span style={badgeStyle}>Updated</span>;
}

const badgeStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '2px 8px',
  borderRadius: 999,
  border: '1px solid #FEC84B',
  background: '#FFFAEB',
  color: '#B54708',
  fontSize: 11,
  fontWeight: 600,
  lineHeight: 1.2,
};
