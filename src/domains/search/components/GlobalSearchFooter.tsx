import { Search } from 'lucide-react';

type Props = {
  q: string;
  onNavigate: () => void;
};

export default function GlobalSearchFooter({ q, onNavigate }: Props) {
  const trimmed = q.trim();
  if (trimmed.length < 1) return null;

  return (
    <div style={footerWrapStyle}>
      <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={onNavigate} style={footerBtnStyle}>
        <Search size={14} color="#667085" />
        <span>View all results in Search</span>
      </button>
    </div>
  );
}

const footerWrapStyle: React.CSSProperties = {
  borderTop: '1px solid #EAECF0',
  padding: 6,
};

const footerBtnStyle: React.CSSProperties = {
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '8px 12px',
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  fontSize: 13,
  color: '#344054',
  borderRadius: 6,
  textAlign: 'left',
};
