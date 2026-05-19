import type { CSSProperties } from 'react';
import CeremonyTimer from '../../../../../shared/components/CeremonyTimer';

type Props = {
  title: string;
  description: string;
  timerMinutes?: number;
};

export default function CeremonyPhaseHeader({ title, description, timerMinutes }: Props) {
  return (
    <div style={headerRow}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <h2 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 600, color: '#101828' }}>{title}</h2>
        <p style={{ margin: 0, fontSize: 14, color: '#667085', lineHeight: 1.4 }}>{description}</p>
      </div>
      {timerMinutes != null && timerMinutes > 0 && (
        <div style={{ flexShrink: 0 }}>
          <CeremonyTimer totalSeconds={timerMinutes * 60} />
        </div>
      )}
    </div>
  );
}

const headerRow: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: 20,
  marginBottom: 20,
  paddingBottom: 16,
  borderBottom: '1px solid #EAECF0',
};
