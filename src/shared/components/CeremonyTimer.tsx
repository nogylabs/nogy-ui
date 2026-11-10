import { Pause, Play } from 'lucide-react';
import { useEffect, useState } from 'react';

type CeremonyTimerProps = {
  totalSeconds: number;
  running?: boolean;
  onExpire?: () => void;
};

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function timerColor(remaining: number, total: number) {
  const ratio = total > 0 ? remaining / total : 0;
  if (ratio > 0.5) return '#12B76A';
  if (ratio > 0.25) return '#F59E0B';
  return '#EF4444';
}

export default function CeremonyTimer({ totalSeconds, running = true, onExpire }: CeremonyTimerProps) {
  const [remaining, setRemaining] = useState(totalSeconds);
  const [paused, setPaused] = useState(!running);

  useEffect(() => {
    setRemaining(totalSeconds);
  }, [totalSeconds]);

  useEffect(() => {
    if (paused || remaining <= 0) return;
    const id = window.setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          onExpire?.();
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [paused, remaining, onExpire]);

  const color = timerColor(remaining, totalSeconds);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <span style={{ fontSize: 28, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color }}>{formatTime(remaining)}</span>
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 12px',
          border: '1px solid #EAECF0',
          borderRadius: 6,
          background: 'var(--ng-surface-panel, #fff)',
          cursor: 'pointer',
          fontSize: 13,
          color: '#344054',
        }}
      >
        {paused ? <Play size={16} /> : <Pause size={16} />}
        {paused ? 'Resume' : 'Pause'}
      </button>
    </div>
  );
}
