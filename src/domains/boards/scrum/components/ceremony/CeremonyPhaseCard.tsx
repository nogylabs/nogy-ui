import type { CSSProperties } from 'react';

type Props = {
  step: number;
  title: string;
  durationLabel: string;
  description: string;
  onClick: () => void;
};

export default function CeremonyPhaseCard({ step, title, durationLabel, description, onClick }: Props) {
  return (
    <button type="button" onClick={onClick} style={cardStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <span style={{ fontSize: 15, fontWeight: 600, color: '#101828' }}>
          {step}. {title}
        </span>
        <span style={badgeStyle}>{durationLabel}</span>
      </div>
      <p style={{ margin: 0, fontSize: 13, color: '#667085', textAlign: 'left' }}>{description}</p>
    </button>
  );
}

const cardStyle: CSSProperties = {
  display: 'block',
  width: '100%',
  textAlign: 'left',
  padding: 16,
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #fff)',
  cursor: 'pointer',
  transition: 'background 0.15s',
};

const badgeStyle: CSSProperties = {
  fontSize: 12,
  fontWeight: 500,
  padding: '2px 10px',
  borderRadius: 12,
  background: '#F2F4F7',
  color: '#475467',
};
