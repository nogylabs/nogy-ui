import { useState } from 'react';
import { getToken } from '../../../shared/lib/auth';
import type { UserSelectorOption } from '../../../shared/components/UserSelector';
import { showNotice } from '../../../shared/components/notice';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

type Props = {
  boardId: string;
  boardName: string;
  users: UserSelectorOption[];
  onClose: () => void;
};

export default function BoardShareModal({ boardId, boardName, users, onClose }: Props) {
  const [selectedUserId, setSelectedUserId] = useState('');
  const [sharing, setSharing] = useState(false);

  const handleShare = async () => {
    if (!selectedUserId) {
      showNotice({ variant: 'warning', message: 'Please select a user' });
      return;
    }

    setSharing(true);
    try {
      const token = getToken();
      const base = getRuntimeApiBase();
      const response = await fetch(`${base}/api/boards/${boardId}/share`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: selectedUserId }),
      });

      if (response.ok) {
        showNotice({ variant: 'info', message: 'Board shared successfully!' });
        onClose();
      } else {
        const error = await response.json();
        showNotice({ variant: 'warning', message: error.error || 'Failed to share board' });
      }
    } catch (error) {
      console.error('Failed to share board:', error);
      showNotice({ variant: 'warning', message: 'Failed to share board' });
    } finally {
      setSharing(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 2000,
      }}
      onClick={onClose}
    >
      <div
        style={{ background: 'var(--ng-surface-panel, #fff)', borderRadius: 8, padding: 24, maxWidth: 500, width: '90%' }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 style={{ marginTop: 0, fontSize: 20, fontWeight: 600, color: '#111827' }}>Share Board</h2>
        <p style={{ color: '#667085', fontSize: 14, marginBottom: 16 }}>Share &quot;{boardName}&quot; with a user</p>
        <div style={{ marginBottom: 16 }}>
          <label style={{ display: 'block', marginBottom: 8, fontSize: 14, fontWeight: 500, color: '#344054' }}>
            Select User
          </label>
          <select
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            style={{
              width: '100%',
              padding: '8px 12px',
              border: '1px solid #EAECF0',
              borderRadius: 6,
              fontSize: 14,
            }}
          >
            <option value="">Choose a user...</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.fullName || user.email}
              </option>
            ))}
          </select>
        </div>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '8px 16px',
              border: '1px solid #EAECF0',
              borderRadius: 6,
              background: 'var(--ng-surface-panel, #fff)',
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleShare()}
            disabled={sharing || !selectedUserId}
            style={{
              padding: '8px 16px',
              border: 'none',
              borderRadius: 6,
              background: '#111827',
              color: '#fff',
              cursor: sharing || !selectedUserId ? 'not-allowed' : 'pointer',
              opacity: sharing || !selectedUserId ? 0.6 : 1,
            }}
          >
            {sharing ? 'Sharing...' : 'Share'}
          </button>
        </div>
      </div>
    </div>
  );
}
