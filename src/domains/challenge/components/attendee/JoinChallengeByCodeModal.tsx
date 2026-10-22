import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import SettingsModalFrame, {
  settingsModalFooterStyle,
  settingsModalInputStyle,
  settingsModalLabelStyle,
  settingsModalCancelBtnStyle,
  settingsModalSubmitBtnStyle,
} from '../../../../shared/components/settings/SettingsModalFrame';
import { showToast } from '../../../../shared/components/toast';
import { challengeEnrollLandingPath, joinChallengeByGameToken, normalizeGameToken } from '../../lib/challenge-game-auth';

type Props = {
  isOpen: boolean;
  onClose: () => void;
};

export default function JoinChallengeByCodeModal({ isOpen, onClose }: Props) {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleClose = () => {
    if (loading) return;
    setError('');
    setCode('');
    onClose();
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const token = normalizeGameToken(code);
    if (!token) {
      setError('Enter a challenge code');
      return;
    }
    setLoading(true);
    const result = await joinChallengeByGameToken(token);
    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    showToast({ variant: 'green', message: 'You joined the event challenge — waiting for start' });
    handleClose();
    navigate(challengeEnrollLandingPath(), { replace: true });
  };

  return (
    <SettingsModalFrame isOpen={isOpen} title="Join challenge" onClose={handleClose} maxWidth={440}>
      <form onSubmit={(e) => void onSubmit(e)}>
        <p style={{ fontSize: 14, color: '#667085', margin: '0 0 16px' }}>
          Enter the code from the presenter (QR or screen). You can join while the event queue is open.
        </p>
        {error ? (
          <div style={{ marginBottom: 12, padding: 10, background: '#FEF3F2', color: '#B42318', borderRadius: 8, fontSize: 13 }}>
            {error}
          </div>
        ) : null}
        <label style={settingsModalLabelStyle}>Challenge code</label>
        <input
          style={{
            ...settingsModalInputStyle,
            fontFamily: 'JetBrains Mono, ui-monospace, monospace',
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
          }}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="e.g. LV36KA"
          autoComplete="off"
          autoFocus
          disabled={loading}
          maxLength={12}
        />
        <div style={settingsModalFooterStyle}>
          <button type="button" style={settingsModalCancelBtnStyle} onClick={handleClose} disabled={loading}>
            Cancel
          </button>
          <button type="submit" style={{ ...settingsModalSubmitBtnStyle, opacity: loading ? 0.7 : 1 }} disabled={loading}>
            {loading ? 'Joining…' : 'Join'}
          </button>
        </div>
      </form>
    </SettingsModalFrame>
  );
}
