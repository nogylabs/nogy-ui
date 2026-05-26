const boxStyle: React.CSSProperties = {
  padding: '10px 12px',
  border: '1px dashed #D0D5DD',
  borderRadius: 8,
  background: '#F9FAFB',
  fontSize: 13,
  color: '#667085',
  lineHeight: 1.45,
};

/** Read-only placeholder for fields not yet implemented (e.g. NGF-045). */
export default function ComingSoonField() {
  return <div style={boxStyle}>Coming soon</div>;
}
