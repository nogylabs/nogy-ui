import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import useMediaQuery from '../../../../shared/hooks/useMediaQuery';
import { MOBILE_SHELL_MEDIA_QUERY } from '../../../../shared/lib/viewportBreakpoints';

type Props = {
  challengeName: string;
  participantCount: number;
};

export default function ChallengeAttendeeWaitingHud({ challengeName, participantCount }: Props) {
  const [pulse, setPulse] = useState(true);
  const mobile = useMediaQuery(MOBILE_SHELL_MEDIA_QUERY);

  useEffect(() => {
    const id = window.setInterval(() => setPulse((p) => !p), 1200);
    return () => window.clearInterval(id);
  }, []);

  const dot = (
    <span
      style={{
        width: 10,
        height: 10,
        borderRadius: '50%',
        flexShrink: 0,
        background: '#22c55e',
        boxShadow: pulse ? '0 0 10px #22c55e' : 'none',
      }}
    />
  );

  if (mobile) {
    return (
      <div
        style={{
          position: 'fixed',
          top: '50%',
          left: 16,
          right: 16,
          transform: 'translateY(-50%)',
          zIndex: 900,
          background: 'rgba(15, 20, 32, 0.95)',
          border: '1px solid rgba(34, 197, 94, 0.35)',
          borderRadius: 12,
          padding: '16px 18px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 8,
          textAlign: 'center',
          color: '#f0f4ff',
          fontFamily: 'Inter, system-ui, sans-serif',
          boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, fontWeight: 700, color: '#4ade80', letterSpacing: '0.06em' }}>
          {dot}
          EVENT CHALLENGE
        </div>
        <div style={{ fontWeight: 600, fontSize: 16 }}>{challengeName}</div>
        <div style={{ fontSize: 13, color: '#94a3b8' }}>You&apos;re in — waiting for the presenter to start</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#a5b4fc', fontSize: 13 }}>
          <Users size={16} />
          <span style={{ fontWeight: 600 }}>{participantCount}</span>
          <span style={{ color: '#7a8ba8', fontSize: 12 }}>in lobby</span>
        </div>
      </div>
    );
  }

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
        border: '1px solid rgba(34, 197, 94, 0.35)',
        borderRadius: 12,
        padding: '10px 16px',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        color: '#f0f4ff',
        fontFamily: 'Inter, system-ui, sans-serif',
        boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
      }}
    >
      {dot}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: '#4ade80', letterSpacing: '0.06em' }}>EVENT CHALLENGE</div>
        <div style={{ fontWeight: 600, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {challengeName}
        </div>
        <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>You&apos;re in — waiting for the presenter to start</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, color: '#a5b4fc', fontSize: 13 }}>
        <Users size={16} />
        <span style={{ fontWeight: 600 }}>{participantCount}</span>
        <span style={{ color: '#7a8ba8', fontSize: 12 }}>in lobby</span>
      </div>
    </div>
  );
}
