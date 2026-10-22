import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { showToast } from '../../../shared/components/toast';
import { challengeEnrollLandingPath, joinChallengeByGameToken } from '../lib/challenge-game-auth';

export default function ChallengeJoinPage() {
  const { joinToken } = useParams<{ joinToken: string }>();
  const navigate = useNavigate();
  const [message, setMessage] = useState('Joining challenge…');

  useEffect(() => {
    const token = joinToken?.trim();
    if (!token) {
      navigate(challengeEnrollLandingPath(), { replace: true });
      return;
    }
    const auth = localStorage.getItem('token');
    if (!auth) {
      navigate(`/register?game=${encodeURIComponent(token)}`, { replace: true });
      return;
    }
    joinChallengeByGameToken(token).then((result) => {
      if (result.ok) {
        showToast({ variant: 'green', message: 'You joined the event challenge' });
        navigate(challengeEnrollLandingPath(), { replace: true });
        return;
      }
      setMessage(result.error);
      window.setTimeout(() => navigate(challengeEnrollLandingPath(), { replace: true }), 2500);
    });
  }, [joinToken, navigate]);

  return <div style={{ padding: 48, textAlign: 'center', color: '#667085' }}>{message}</div>;
}
