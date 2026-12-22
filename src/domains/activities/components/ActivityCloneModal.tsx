import { useEffect, useState } from 'react';
import { showToast } from '../../../shared/components/toast';

type Props = {
  activityId: string | null;
  defaultSummary?: string;
  defaultDescription?: string;
  onClose: () => void;
  onCloned?: (result: { id?: string; key?: string; canonicalPath?: string }) => void | Promise<void>;
};

export default function ActivityCloneModal({
  activityId,
  defaultSummary = '',
  defaultDescription = '',
  onClose,
  onCloned,
}: Props) {
  const [summary, setSummary] = useState(defaultSummary);
  const [description, setDescription] = useState(defaultDescription);
  const [withChildren, setWithChildren] = useState(false);
  const [withAttachments, setWithAttachments] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!activityId) return;
    setSummary(defaultSummary || '');
    setDescription(defaultDescription || '');
    setWithChildren(false);
    setWithAttachments(false);
  }, [activityId, defaultSummary, defaultDescription]);

  if (!activityId) return null;

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const res = await fetch(`${base}/api/activities/${activityId}/clone`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          summary,
          description,
          withChildren,
          withAttachments,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        showToast({ variant: 'red', message: data?.error || 'Failed to clone activity' });
        return;
      }
      const data = await res.json();
      onClose();
      showToast({ variant: 'green', message: 'Activity cloned', icon: { name: 'Copy' } });
      await onCloned?.(data);
    } catch {
      showToast({ variant: 'red', message: 'Failed to clone activity' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={overlayStyle} onClick={() => !loading && onClose()}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#111827' }}>Clone activity</h3>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#667085' }}
          >
            ×
          </button>
        </div>

        <div style={{ display: 'grid', gap: 12 }}>
          <div>
            <label style={labelStyle}>Summary</label>
            <input
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              style={inputStyle}
              placeholder="Summary"
              disabled={loading}
            />
          </div>
          <div>
            <label style={labelStyle}>Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={{ ...inputStyle, minHeight: 90, resize: 'vertical' }}
              placeholder="Description"
              disabled={loading}
            />
          </div>

          <label style={checkLabelStyle}>
            <input
              type="checkbox"
              checked={withChildren}
              onChange={(e) => setWithChildren(e.target.checked)}
              disabled={loading}
            />
            With children (full subtree)
          </label>
          <label style={checkLabelStyle}>
            <input
              type="checkbox"
              checked={withAttachments}
              onChange={(e) => setWithAttachments(e.target.checked)}
              disabled={loading}
            />
            With attachments (only this activity)
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
            <button type="button" onClick={onClose} style={cancelBtnStyle} disabled={loading}>
              Cancel
            </button>
            <button
              type="button"
              style={submitBtnStyle}
              disabled={loading || !summary.trim()}
              onClick={() => void handleSubmit()}
            >
              {loading ? 'Cloning…' : 'Clone'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(0,0,0,0.45)',
  zIndex: 2000,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 16,
};

const modalStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  padding: 20,
  width: '100%',
  maxWidth: 480,
  boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 13,
  fontWeight: 600,
  color: '#344054',
  marginBottom: 6,
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  borderRadius: 8,
  border: '1px solid #D0D5DD',
  fontSize: 14,
  boxSizing: 'border-box',
};

const checkLabelStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  fontSize: 13,
  color: '#344054',
};

const cancelBtnStyle: React.CSSProperties = {
  padding: '8px 14px',
  borderRadius: 8,
  border: '1px solid #D0D5DD',
  background: 'var(--ng-surface-panel, #fff)',
  fontSize: 13,
  cursor: 'pointer',
};

const submitBtnStyle: React.CSSProperties = {
  padding: '8px 14px',
  borderRadius: 8,
  border: 'none',
  background: '#111827',
  color: '#fff',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
};
