type Toast = { id: string; label: string; points: number };

type Props = {
  toasts: Toast[];
};

export default function ChallengeScoreToastStack({ toasts }: Props) {
  if (toasts.length === 0) return null;
  return (
    <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 901, display: 'flex', flexDirection: 'column', gap: 8 }}>
      {toasts.slice(0, 3).map((t) => (
        <div
          key={t.id}
          style={{
            background: 'rgba(15, 20, 32, 0.95)',
            border: '1px solid rgba(34, 197, 94, 0.35)',
            borderRadius: 12,
            padding: '12px 16px',
            color: '#f0f4ff',
            boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
            animation: 'challengeToastIn 0.3s ease',
          }}
        >
          <div style={{ fontWeight: 800, color: '#4ade80', fontSize: 18 }}>+{t.points}</div>
          <div style={{ fontSize: 13, color: '#7a8ba8' }}>{t.label}</div>
        </div>
      ))}
      <style>{`@keyframes challengeToastIn { from { transform: translateX(24px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }`}</style>
    </div>
  );
}
