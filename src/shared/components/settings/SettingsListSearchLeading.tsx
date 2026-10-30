import { Search } from 'lucide-react';

type Props = {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
};

/** Search input for SettingsListControls `leading` (same row as pager / Actions). */
export default function SettingsListSearchLeading({ value, onChange, placeholder }: Props) {
  return (
    <div style={{ position: 'relative', width: 'min(100%, 520px)', minWidth: 200 }}>
      <Search
        size={16}
        style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#667085' }}
      />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={searchInputStyle}
      />
    </div>
  );
}

const searchInputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px 10px 36px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  fontSize: 14,
  outline: 'none',
};
