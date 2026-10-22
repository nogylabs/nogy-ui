import { useState, type CSSProperties } from 'react';
import { ChevronDown } from 'lucide-react';

type Item = { label: string; value: string };

export default function AccountInformationDisclosure({ items }: { items: Item[] }) {
  const [open, setOpen] = useState(false);
  return (
    <section style={{ marginTop: 22 }}>
      <button type="button" onClick={() => setOpen((value) => !value)} style={toggleStyle} aria-expanded={open}>
        <span>Account information</span>
        <ChevronDown size={18} color="#667085" style={{ transform: open ? 'rotate(180deg)' : undefined }} />
      </button>
      {open ? (
        <div style={{ background: '#FFFFFF', borderTop: '1px solid #EAECF0', borderBottom: '1px solid #EAECF0' }}>
          {items.map((item) => (
            <div key={item.label} style={itemStyle}>
              <div style={{ fontSize: 13, color: '#667085' }}>{item.label}</div>
              <div style={{ marginTop: 2, fontSize: 14, fontWeight: 600, color: '#101828', wordBreak: 'break-all' }}>{item.value}</div>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

const toggleStyle: CSSProperties = {
  width: '100%',
  minHeight: 56,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  padding: '10px 16px',
  border: 0,
  background: 'transparent',
  color: '#667085',
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  cursor: 'pointer',
};

const itemStyle: CSSProperties = {
  padding: '12px 16px',
  borderBottom: '1px solid #F2F4F7',
};
