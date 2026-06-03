import { useEffect, useState } from 'react';
import { Users, Clock, UserCheck, Wifi, Play, DoorOpen } from 'lucide-react';
import type { ChallengeLiveDto } from '../../api/challenges.api';
import { authHeaders, getApiBase } from '../../api/challenges.api';
import ChallengeJoinQrCode from '../shared/ChallengeJoinQrCode';
import ChallengePresenterHeaderActions from '../shared/ChallengePresenterHeaderActions';
import { buildChallengeJoinUrl } from '../../lib/challenge-join-url';
import { startWaitingForPlayers } from '../../lib/challenge-lifecycle.api';
import { showToast } from '../../../../shared/components/toast';

/** Presenter lobby QR — room-scale scan target (NG-707 Ph5; 340px). */
const PRESENTER_LOBBY_QR_SIZE = 340;

const AVATAR_COLORS = ['#6366f1', '#ec4899', '#f59e0b', '#22c55e', '#06b6d4', '#a78bfa', '#fb923c', '#34d399'];

type Props = {
  live: ChallengeLiveDto;
  onClose: () => void;
  onStarted: () => void;
  presentationMode: boolean;
  onTogglePresentation: () => void;
};

export default function ChallengeWaitingRoom({ live, onClose, onStarted, presentationMode, onTogglePresentation }: Props) {
  const [pulse, setPulse] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [knownIds, setKnownIds] = useState<Set<string>>(new Set());
  const [visibleIds, setVisibleIds] = useState<Set<string>>(new Set());

  const status = live.challenge.status;
  const isDraft = status === 'DRAFT';
  const isWaitingForPlayers = status === 'WAITING_FOR_PLAYERS';
  const joinEnabled = isWaitingForPlayers;

  useEffect(() => {
    const t = window.setInterval(() => setPulse((p) => !p), 1200);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    for (const p of live.participants) {
      if (!knownIds.has(p.id)) {
        setKnownIds((prev) => new Set(prev).add(p.id));
        window.setTimeout(() => {
          setVisibleIds((prev) => new Set(prev).add(p.id));
        }, 80);
      }
    }
  }, [live.participants, knownIds]);

  const openQueue = async () => {
    setActionLoading(true);
    try {
      const result = await startWaitingForPlayers(live.challenge.id);
      if (!result.ok) {
        showToast({ variant: 'red', message: result.error });
        return;
      }
      showToast({ variant: 'green', message: 'Queue open — participants can join' });
      onStarted();
    } finally {
      setActionLoading(false);
    }
  };

  const startChallenge = async () => {
    setActionLoading(true);
    try {
      await fetch(`${getApiBase()}/api/admin/challenges/${live.challenge.id}/run`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
      });
      onStarted();
    } finally {
      setActionLoading(false);
    }
  };

  const onPrimaryAction = () => {
    if (isDraft) void openQueue();
    else if (isWaitingForPlayers) void startChallenge();
  };

  const joinPath = buildChallengeJoinUrl(live.challenge.joinToken);

  const statusPill = isDraft
    ? { label: 'DRAFT', color: '#94a3b8', bg: 'rgba(148,163,184,0.12)', border: 'rgba(148,163,184,0.35)' }
    : {
        label: 'WAITING FOR PLAYERS',
        color: '#22c55e',
        bg: 'rgba(34,197,94,0.12)',
        border: 'rgba(34,197,94,0.3)',
      };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 32px', borderBottom: '1px solid var(--challenge-border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 12px',
              borderRadius: 999,
              background: statusPill.bg,
              border: `1px solid ${statusPill.border}`,
            }}
          >
            {isWaitingForPlayers ? (
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: '#22c55e',
                  boxShadow: pulse ? '0 0 8px #22c55e' : 'none',
                }}
              />
            ) : null}
            <span style={{ color: statusPill.color, fontSize: 11, fontWeight: 700, letterSpacing: '0.07em' }}>{statusPill.label}</span>
          </div>
          <div>
            <div style={{ fontSize: 20, fontWeight: 700 }}>{live.challenge.name}</div>
            <div style={{ color: 'var(--challenge-muted)', fontSize: 13 }}>{live.challenge.workspaceName}</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 10, color: 'var(--challenge-muted)', letterSpacing: '0.08em', fontWeight: 600 }}>CHALLENGE CODE</div>
            <div className="challenge-mono" style={{ fontSize: 28, fontWeight: 700, color: 'var(--challenge-accent-soft)' }}>{live.challenge.joinToken}</div>
          </div>
          <ChallengePresenterHeaderActions
            onClose={onClose}
            presentationMode={presentationMode}
            onTogglePresentation={onTogglePresentation}
          />
        </div>
      </div>

      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        <div style={{ flex: '0 0 66%', padding: 24, overflow: 'auto', borderRight: '1px solid var(--challenge-border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
            <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', color: 'var(--challenge-muted)' }}>PARTICIPANT LOBBY</span>
            <span style={{ color: 'var(--challenge-accent-soft)', fontWeight: 600 }}>{live.participantCount} joined</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(148px, 1fr))', gap: 12 }}>
            {live.participants.map((p, i) => (
              <div
                key={p.id}
                style={{
                  background: 'var(--challenge-surface)',
                  borderRadius: 12,
                  padding: 16,
                  opacity: visibleIds.has(p.id) ? 1 : 0,
                  transform: visibleIds.has(p.id) ? 'translateY(0)' : 'translateY(8px)',
                  transition: 'opacity 0.3s, transform 0.3s',
                }}
              >
                <div style={{ width: 48, height: 48, borderRadius: 12, background: AVATAR_COLORS[i % AVATAR_COLORS.length], display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, marginBottom: 8 }}>
                  {(p.name || '?').slice(0, 2).toUpperCase()}
                </div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{p.name}</div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 8, fontSize: 11, color: 'var(--challenge-accent-soft)' }}>
                  <UserCheck size={12} /> Joined
                </div>
              </div>
            ))}
          </div>
        </div>
        <div style={{ flex: '0 0 34%', padding: 24, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--challenge-surface-deep)' }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', color: 'var(--challenge-muted)', marginBottom: 16 }}>SCAN TO JOIN</div>
          <div style={{ opacity: joinEnabled ? 1 : 0.45 }}>
            <ChallengeJoinQrCode joinToken={live.challenge.joinToken} size={PRESENTER_LOBBY_QR_SIZE} variant="dark" />
          </div>
          <div className="challenge-mono" style={{ marginTop: 16, padding: '8px 16px', background: 'var(--challenge-surface)', borderRadius: 8, fontSize: 13, maxWidth: 280, wordBreak: 'break-all', textAlign: 'center', opacity: joinEnabled ? 1 : 0.7 }}>
            {joinPath}
          </div>
          <p style={{ marginTop: 12, fontSize: 12, color: 'var(--challenge-muted)', textAlign: 'center' }}>
            {joinEnabled ? 'Share the code or QR with participants' : 'Click Open Queue below to enable joins'}
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '16px 32px', borderTop: '1px solid var(--challenge-border)' }}>
        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ background: 'var(--challenge-surface)', borderRadius: 10, padding: '12px 20px', display: 'flex', gap: 12, alignItems: 'center' }}>
            <Users size={20} color="#6366f1" />
            <div>
              <div style={{ fontSize: 11, color: 'var(--challenge-muted)' }}>Registered Players</div>
              <div style={{ fontSize: 22, fontWeight: 700 }}>{live.participantCount}</div>
            </div>
          </div>
          <div style={{ background: 'var(--challenge-surface)', borderRadius: 10, padding: '12px 20px', display: 'flex', gap: 12, alignItems: 'center' }}>
            <Clock size={20} color="#6366f1" />
            <div>
              <div style={{ fontSize: 11, color: 'var(--challenge-muted)' }}>Estimated Start</div>
              <div style={{ fontSize: 22, fontWeight: 700 }}>{isDraft ? 'After Open Queue' : 'Presenter'}</div>
            </div>
          </div>
        </div>
        <div style={{ flex: 1 }} />
        {(isDraft || isWaitingForPlayers) && (
          <button
            type="button"
            className="challenge-cta-primary"
            disabled={actionLoading}
            onClick={onPrimaryAction}
            style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '14px 28px', fontSize: 16 }}
          >
            {isDraft ? <DoorOpen size={20} /> : <Play size={20} fill="#fff" />}
            {actionLoading
              ? isDraft
                ? 'Opening queue…'
                : 'Starting…'
              : isDraft
                ? 'Open Queue'
                : 'Start Challenge'}
          </button>
        )}
      </div>
      <div style={{ padding: '8px 32px 16px', display: 'flex', alignItems: 'center', gap: 8, color: 'var(--challenge-accent-soft)', fontSize: 12 }}>
        <Wifi size={14} />{' '}
        {joinEnabled
          ? `Live connection active · ${live.participantCount} participants connected`
          : 'Queue not open — participants cannot join yet'}
      </div>
    </div>
  );
}
