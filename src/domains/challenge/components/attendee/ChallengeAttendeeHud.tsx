import { useEffect, useState } from 'react';
import { MISSION_STEPS } from '../../lib/challenge-step-copy';

type Props = {
  missionIndex: number;
  endsAt: string | null;
  score: number;
  challengeName: string;
};

function useCountdownLabel(endsAt: string | null) {
  const [text, setText] = useState('--:--');
  useEffect(() => {
    const tick = () => {
      if (!endsAt) {
        setText('--:--');
        return;
      }
      const s = Math.max(0, Math.floor((new Date(endsAt).getTime() - Date.now()) / 1000));
      const m = Math.floor(s / 60);
      setText(`${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`);
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [endsAt]);
  return text;
}

export default function ChallengeAttendeeHud({ missionIndex, endsAt, score, challengeName }: Props) {
  const mission = MISSION_STEPS[Math.min(2, Math.max(0, missionIndex))] ?? MISSION_STEPS[0];
  const label = useCountdownLabel(endsAt);

  return (
    <div
      style={{
        position: 'fixed',
        top: 56,
        left: 16,
        right: 16,
        zIndex: 900,
        maxWidth: 720,
        margin: '0 auto',
        background: 'rgba(15, 20, 32, 0.95)',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 12,
        padding: '10px 16px',
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        color: '#f0f4ff',
        fontFamily: 'Inter, system-ui, sans-serif',
        boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
      }}
    >
      <span style={{ fontSize: 11, fontWeight: 700, color: '#a5b4fc', letterSpacing: '0.05em' }}>MISSION {missionIndex + 1}/3</span>
      <span style={{ fontWeight: 600, flex: 1 }}>{mission.title}</span>
      <span style={{ fontSize: 12, color: '#7a8ba8' }}>{challengeName}</span>
      <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 18, fontWeight: 700, color: '#22c55e' }}>{label}</span>
      <span style={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 700 }}>{score} pts</span>
    </div>
  );
}
