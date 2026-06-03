import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import ChallengeModalShell from '../components/modal/ChallengeModalShell';
import { useNavigate } from 'react-router-dom';
import { fetchParticipantLive, type ChallengeLiveDto } from '../api/challenges.api';
import { setActiveChallengeSession } from '../components/ChallengePlayOverlay';

export default function ChallengeWaitingPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [live, setLive] = useState<ChallengeLiveDto | null>(null);

  useEffect(() => {
    if (!id) return;
    setActiveChallengeSession(id);
    const load = () =>
      fetchParticipantLive(id).then((data) => {
        setLive(data);
        if (data.challenge.status === 'RUNNING' && data.challenge.currentPhase !== 'QUEUE') {
          navigate(`/workspaces/${data.challenge.workspaceId}/activities`, { replace: true });
        }
      }).catch(() => undefined);
    load();
    const t = window.setInterval(load, 3000);
    return () => window.clearInterval(t);
  }, [id]);

  if (!live) return <div style={{ padding: 48 }}>Loading…</div>;

  return (
    <ChallengeModalShell>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', padding: 48, textAlign: 'center' }}>
        <div style={{ fontSize: 14, color: '#7a8ba8', marginBottom: 8 }}>You joined:</div>
        <h1 style={{ fontSize: 28, margin: '0 0 8px' }}>{live.challenge.name}</h1>
        <p style={{ color: '#7a8ba8' }}>Waiting for presenter…</p>
        <p style={{ marginTop: 24, color: '#4ade80', fontWeight: 600 }}>{live.participantCount} players waiting</p>
      </div>
    </ChallengeModalShell>
  );
}
