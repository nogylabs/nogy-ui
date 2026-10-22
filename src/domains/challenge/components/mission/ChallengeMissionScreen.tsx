import { useEffect, useState } from 'react';
import { Zap, Trophy } from 'lucide-react';
import type { ChallengeLiveDto } from '../../api/challenges.api';
import ChallengePresenterHeaderActions from '../shared/ChallengePresenterHeaderActions';
import { MISSION_STEPS } from '../../lib/challenge-step-copy';
import ChallengeStepImage from '../ChallengeStepImage';

type Props = {
  live: ChallengeLiveDto;
  onClose: () => void;
  presentationMode: boolean;
  onTogglePresentation: () => void;
};

function CountdownTimer({ endsAt, totalSeconds }: { endsAt: string | null; totalSeconds: number }) {
  const [seconds, setSeconds] = useState(0);
  const total = totalSeconds;

  useEffect(() => {
    const tick = () => {
      if (!endsAt) {
        setSeconds(0);
        return;
      }
      const rem = Math.max(0, Math.floor((new Date(endsAt).getTime() - Date.now()) / 1000));
      setSeconds(rem);
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [endsAt]);

  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  const pct = total > 0 ? seconds / total : 0;
  const color = pct < 0.2 ? '#ef4444' : pct < 0.5 ? '#f59e0b' : '#22c55e';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <div className="challenge-mono" style={{ fontSize: 72, fontWeight: 700, color, lineHeight: 1, textShadow: `0 0 40px ${color}88` }}>
        {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
      </div>
      <div style={{ width: '100%', height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
        <div style={{ width: `${pct * 100}%`, height: '100%', background: color, transition: 'width 0.25s' }} />
      </div>
      <div style={{ fontSize: 11, color: 'var(--challenge-muted)', letterSpacing: '0.08em' }}>TIME REMAINING</div>
    </div>
  );
}

function liveMissionIndex(live: ChallengeLiveDto) {
  return Math.min(2, Math.max(0, live.challenge.missionIndex));
}

export default function ChallengeMissionScreen({ live, onClose, presentationMode, onTogglePresentation }: Props) {
  const idx = liveMissionIndex(live);
  const mission = MISSION_STEPS[idx];
  const missionNum = idx + 1;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 32px', borderBottom: '1px solid var(--challenge-border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span style={{ padding: '6px 12px', borderRadius: 999, background: 'rgba(99,102,241,0.15)', border: '1px solid rgba(99,102,241,0.35)', color: '#a5b4fc', fontSize: 11, fontWeight: 700, letterSpacing: '0.06em' }}>
            MISSION {missionNum} OF 3
          </span>
          <span style={{ fontSize: 18, fontWeight: 700 }}>{live.challenge.name}</span>
        </div>
        <ChallengePresenterHeaderActions
          onClose={onClose}
          presentationMode={presentationMode}
          onTogglePresentation={onTogglePresentation}
        />
      </div>

      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        <div style={{ flex: 1, padding: 24, display: 'flex', flexDirection: 'column', gap: 16, borderRight: '1px solid var(--challenge-border)' }}>
          <div style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', flex: 1, minHeight: 200, background: 'var(--challenge-surface-deep)' }}>
            <ChallengeStepImage
              challengeId={live.challenge.id}
              stepKey={mission.key}
              hasFile={Boolean(live.stepImages?.find((step) => step.stepKey === mission.key)?.hasFile)}
              fallbackSrc={mission.imageUrl}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
            <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: 16, background: 'linear-gradient(transparent, rgba(0,0,0,0.85))' }}>
              <div style={{ fontSize: 14 }}>{mission.caption}</div>
            </div>
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, fontSize: 11, fontWeight: 700, color: 'var(--challenge-muted)', letterSpacing: '0.06em' }}>
              <Zap size={14} color="#22c55e" /> LIVE ACTIVITY FEED
            </div>
            <div style={{ maxHeight: 108, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {live.recentScoreEvents.length === 0 ? (
                <div style={{ color: 'var(--challenge-muted)', fontSize: 13 }}>Waiting for activity…</div>
              ) : (
                live.recentScoreEvents.map((ev) => (
                  <div key={ev.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                    <span style={{ fontWeight: 600 }}>{ev.name}</span>
                    <span style={{ color: 'var(--challenge-muted)' }}>{ev.action}</span>
                    <span style={{ marginLeft: 'auto', color: 'var(--challenge-accent-soft)', fontWeight: 700 }}>+{ev.points}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div style={{ flex: 1, padding: 32, overflow: 'auto' }}>
          <h2 style={{ fontSize: 36, fontWeight: 800, margin: '0 0 12px' }}>{mission.title}</h2>
          <p style={{ color: 'var(--challenge-muted)', marginBottom: 32 }}>{mission.description}</p>
          <CountdownTimer endsAt={live.challenge.currentPhaseEndsAt} totalSeconds={mission.durationSeconds} />
          <div style={{ marginTop: 32, padding: 16, borderRadius: 12, background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.2)' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--challenge-accent-soft)', marginBottom: 12, letterSpacing: '0.06em' }}>TIPS</div>
            <ul style={{ margin: 0, paddingLeft: 20, color: 'var(--challenge-muted)', fontSize: 14 }}>
              {mission.tips.map((t) => (
                <li key={t} style={{ marginBottom: 8 }}>{t}</li>
              ))}
            </ul>
          </div>
          <div style={{ marginTop: 32 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, fontSize: 11, fontWeight: 700, color: 'var(--challenge-muted)', letterSpacing: '0.06em' }}>
              <Trophy size={14} /> LEADERBOARD
            </div>
            {live.leaderboard.slice(0, 5).map((row) => (
              <div key={row.userId} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0', borderBottom: '1px solid var(--challenge-border)' }}>
                <span style={{ width: 24, fontWeight: 700, color: row.rank === 1 ? '#fbbf24' : row.rank === 2 ? '#94a3b8' : row.rank === 3 ? '#cd7f32' : 'var(--challenge-muted)' }}>#{row.rank}</span>
                <span style={{ flex: 1 }}>{row.name}</span>
                <span className="challenge-mono" style={{ color: 'var(--challenge-accent-soft)', fontWeight: 700 }}>{row.score}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
