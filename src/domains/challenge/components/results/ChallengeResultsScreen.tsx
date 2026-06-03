import { useEffect, useState } from 'react';
import { Star, Users, FileText, MessageSquare, Paperclip, Database } from 'lucide-react';
import { authHeaders, getApiBase } from '../../api/challenges.api';
import ChallengePresenterHeaderActions from '../shared/ChallengePresenterHeaderActions';

type ResultsData = {
  leaderboard: { rank: number; name: string; score: number; missions: { m1: boolean; m2: boolean; m3: boolean } }[];
  stats: {
    totalParticipants: number;
    activitiesCompleted: number;
    wikiPagesCreated: number;
    commentsAdded: number;
    attachmentsAdded: number;
    platformEventsCaptured: number;
  };
  challenge: { id: string; name: string; workspaceName: string };
};

type Props = {
  challengeId: string;
  challengeName: string;
  /** Header X — exit presenter without finishing */
  onDismiss: () => void;
  /** Primary CTA — ends challenge (POST finish) */
  onCloseChallenge: () => void;
  closing?: boolean;
  alreadyFinished?: boolean;
  presentationMode: boolean;
  onTogglePresentation: () => void;
};

export default function ChallengeResultsScreen({
  challengeId,
  challengeName,
  onDismiss,
  onCloseChallenge,
  closing = false,
  alreadyFinished = false,
  presentationMode,
  onTogglePresentation,
}: Props) {
  const [data, setData] = useState<ResultsData | null>(null);
  const [page, setPage] = useState(0);
  const pageSize = 5;

  useEffect(() => {
    fetch(`${getApiBase()}/api/admin/challenges/${challengeId}/results`, {
      headers: authHeaders(),
      credentials: 'include',
    })
      .then((r) => r.json())
      .then((json) => setData(json))
      .catch(() => undefined);
  }, [challengeId]);

  const rows = data?.leaderboard ?? [];
  const pageRows = rows.slice(page * pageSize, page * pageSize + pageSize);
  const top3 = rows.slice(0, 3);
  const podiumOrder = top3.length >= 3 ? [top3[1], top3[0], top3[2]] : top3;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '20px 32px', borderBottom: '1px solid var(--challenge-border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Star size={20} color="#fbbf24" fill="#fbbf24" />
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.07em', color: '#fbbf24' }}>CHALLENGE COMPLETE</span>
          <span style={{ fontSize: 20, fontWeight: 700 }}>{challengeName}</span>
        </div>
        <ChallengePresenterHeaderActions
          onClose={onDismiss}
          presentationMode={presentationMode}
          onTogglePresentation={onTogglePresentation}
        />
      </div>

      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        <div style={{ flex: '0 0 65%', padding: 24, overflow: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 16, marginBottom: 32, minHeight: 180 }}>
            {podiumOrder.map((p, i) => {
              const isFirst = p.rank === 1;
              const h = isFirst ? 140 : p.rank === 2 ? 100 : 80;
              return (
                <div key={p.rank} style={{ textAlign: 'center', flex: isFirst ? 1.2 : 1 }}>
                  <div style={{ fontSize: 28, marginBottom: 8 }}>{p.rank === 1 ? '🥇' : p.rank === 2 ? '🥈' : '🥉'}</div>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>{p.name}</div>
                  <div className="challenge-mono" style={{ color: 'var(--challenge-accent-soft)', marginBottom: 8 }}>{p.score} pts</div>
                  <div style={{ height: h, borderRadius: '12px 12px 0 0', background: isFirst ? 'linear-gradient(180deg, rgba(251,191,36,0.4), rgba(251,191,36,0.1))' : 'var(--challenge-surface)', border: '1px solid var(--challenge-border)' }} />
                </div>
              );
            })}
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ color: 'var(--challenge-muted)', fontSize: 11, textAlign: 'left' }}>
                <th style={{ padding: 8 }}>#</th>
                <th>Player</th>
                <th>Score</th>
                <th>M1</th>
                <th>M2</th>
                <th>M3</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((r) => (
                <tr key={r.rank} style={{ borderTop: '1px solid var(--challenge-border)' }}>
                  <td style={{ padding: 8 }}>{r.rank}</td>
                  <td>{r.name}</td>
                  <td className="challenge-mono" style={{ color: 'var(--challenge-accent-soft)' }}>{r.score}</td>
                  <td>{r.missions.m1 ? '✓' : '—'}</td>
                  <td>{r.missions.m2 ? '✓' : '—'}</td>
                  <td>{r.missions.m3 ? '✓' : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Prev</button>
            <button type="button" disabled={(page + 1) * pageSize >= rows.length} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        </div>

        <div style={{ flex: '0 0 35%', padding: 24, borderLeft: '1px solid var(--challenge-border)', overflow: 'auto' }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', color: 'var(--challenge-muted)', marginBottom: 16 }}>CHALLENGE STATISTICS</div>
          {data && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[
                { label: 'Total Participants', value: data.stats.totalParticipants, icon: Users },
                { label: 'Activities Completed', value: data.stats.activitiesCompleted, icon: FileText },
                { label: 'Wiki Pages Created', value: data.stats.wikiPagesCreated, icon: FileText },
                { label: 'Comments Added', value: data.stats.commentsAdded, icon: MessageSquare },
                { label: 'Attachments Added', value: data.stats.attachmentsAdded, icon: Paperclip },
                { label: 'Platform Events', value: data.stats.platformEventsCaptured, icon: Database },
              ].map(({ label, value, icon: Icon }) => (
                <div key={label} style={{ display: 'flex', gap: 12, alignItems: 'center', background: 'var(--challenge-surface)', padding: 12, borderRadius: 10 }}>
                  <Icon size={18} color="#6366f1" />
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--challenge-muted)' }}>{label}</div>
                    <div style={{ fontSize: 22, fontWeight: 700 }}>{value}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button
              type="button"
              className="challenge-cta-primary"
              onClick={onCloseChallenge}
              disabled={closing}
              style={{ padding: 12, opacity: closing ? 0.7 : 1 }}
            >
              {closing ? 'Closing…' : alreadyFinished ? 'Back to challenges' : 'Close Challenge'}
            </button>
            <button type="button" onClick={() => window.location.assign('/settings/challenges')} style={{ padding: 12, background: 'var(--challenge-surface)', border: '1px solid var(--challenge-border)', borderRadius: 12, color: 'var(--challenge-text)', cursor: 'pointer' }}>
              Start New Challenge
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
