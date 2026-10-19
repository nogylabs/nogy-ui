import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import ChallengeModalShell from '../components/modal/ChallengeModalShell';
import ChallengeWaitingRoom from '../components/waiting/ChallengeWaitingRoom';
import ChallengeMissionScreen from '../components/mission/ChallengeMissionScreen';
import ChallengeResultsScreen from '../components/results/ChallengeResultsScreen';
import { useChallengeLivePoll } from '../hooks/useChallengeLivePoll';
import { authHeaders, getApiBase } from '../api/challenges.api';
import { finishChallenge } from '../lib/challenge-lifecycle.api';
import { setActiveChallengeSession } from '../components/ChallengePlayOverlay';
import { showToast } from '../../../shared/components/toast';

export default function ChallengePresenterPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { live, refresh } = useChallengeLivePoll(id ?? '', 3000);
  const [closing, setClosing] = useState(false);
  const [presentationMode, setPresentationMode] = useState(false);

  const togglePresentation = useCallback(() => {
    setPresentationMode((prev) => !prev);
  }, []);

  useEffect(() => {
    if (!presentationMode) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setPresentationMode(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [presentationMode]);

  if (!id || !live) {
    return (
      <div style={{ padding: 48, color: '#667085' }}>Loading presenter view…</div>
    );
  }

  const phase = live.challenge.currentPhase;
  const exitPresenter = () => navigate(`/settings/challenges/${id}`);

  const closeChallenge = async () => {
    if (closing || live.challenge.status === 'FINISHED') {
      navigate('/settings/challenges', { replace: true });
      return;
    }
    setClosing(true);
    const result = await finishChallenge(id);
    setClosing(false);
    if (!result.ok) {
      showToast({ variant: 'red', message: result.error });
      return;
    }
    setActiveChallengeSession(null);
    showToast({ variant: 'green', message: 'Challenge finished' });
    navigate('/settings/challenges', { replace: true });
  };

  const advancePhase = async () => {
    await fetch(`${getApiBase()}/api/admin/challenges/${id}/next-phase`, {
      method: 'POST',
      headers: authHeaders(),
      credentials: 'include',
    });
    refresh();
  };

  const chrome = { presentationMode, onTogglePresentation: togglePresentation };

  let body;
  if (phase === 'QUEUE' || live.challenge.status === 'WAITING_FOR_PLAYERS') {
    body = <ChallengeWaitingRoom live={live} onClose={exitPresenter} onStarted={refresh} {...chrome} />;
  } else if (phase === 'RESULTS' || live.challenge.status === 'FINISHED') {
    body = (
      <ChallengeResultsScreen
        challengeId={id}
        challengeName={live.challenge.name}
        onDismiss={exitPresenter}
        onCloseChallenge={() => void closeChallenge()}
        closing={closing}
        alreadyFinished={live.challenge.status === 'FINISHED'}
        {...chrome}
      />
    );
  } else {
    body = (
      <>
        <ChallengeMissionScreen live={live} onClose={exitPresenter} {...chrome} />
        <div style={{ position: 'absolute', bottom: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 5 }}>
          <button type="button" className="challenge-cta-primary" onClick={advancePhase} style={{ padding: '10px 20px' }}>
            Next phase
          </button>
        </div>
      </>
    );
  }

  return <ChallengeModalShell presentationMode={presentationMode}>{body}</ChallengeModalShell>;
}
