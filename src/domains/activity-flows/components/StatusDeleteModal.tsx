import { useState } from 'react';
import { X } from 'lucide-react';

type ActivityStatus = {
  id: string;
  key: string;
  name: string;
  category: 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'WAITING' | 'DONE';
  color?: string;
  defaultDescription: string;
  createdAt: string;
  _count?: { nodes: number };
};

export interface StatusDeleteModalProps {
  status: ActivityStatus;
  flows: Array<{ id: string; name: string; version: number }>;
  onClose: () => void;
  onConfirm: () => void;
}

export default function StatusDeleteModal({
  status,
  flows,
  onClose,
  onConfirm,
}: StatusDeleteModalProps) {
  const [confirmName, setConfirmName] = useState('');

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h3 style={{ fontSize: 18, fontWeight: 600, color: '#B42318' }}>
            Delete Activity Status
          </h3>
          <button onClick={onClose} style={closeBtnStyle}>
            <X size={20} />
          </button>
        </div>

        {flows.length > 0 ? (
          <div>
            <p style={{ fontSize: 14, color: '#344054', marginBottom: 16 }}>
              Cannot delete status <strong>"{status.name}"</strong> because it is used in the following activity flows:
            </p>
            <div style={{
              maxHeight: 200,
              overflowY: 'auto',
              border: '1px solid #EAECF0',
              borderRadius: 6,
              padding: 12,
              background: '#F9FAFB',
              marginBottom: 16,
            }}>
              {flows.map((flow) => (
                <div key={flow.id} style={{ marginBottom: 8 }}>
                  <a
                    href={`/settings/activity-flows/${flow.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: '#3B82F6', textDecoration: 'none', fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}
                  >
                    • {flow.name} v{flow.version}
                    <span style={{ fontSize: 11, color: '#667085' }}>↗</span>
                  </a>
                </div>
              ))}
            </div>
            <p style={{ fontSize: 13, color: '#667085', marginBottom: 20 }}>
              Please remove this status from the flows above before deleting it.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button onClick={onClose} style={cancelBtnStyle}>Close</button>
            </div>
          </div>
        ) : (
          <div>
            <p style={{ fontSize: 14, color: '#344054', marginBottom: 16 }}>
              Are you sure you want to delete <strong>"{status.name}"</strong>?
            </p>
            <p style={{ fontSize: 13, color: '#667085', marginBottom: 16 }}>
              This action cannot be undone. Type the status name to confirm:
            </p>
            <input
              type="text"
              value={confirmName}
              onChange={(e) => setConfirmName(e.target.value)}
              placeholder={status.name}
              style={inputStyle}
              autoFocus
            />
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 20 }}>
              <button onClick={onClose} style={cancelBtnStyle}>Cancel</button>
              <button
                onClick={onConfirm}
                style={{
                  ...deleteBtnStyle,
                  opacity: confirmName === status.name ? 1 : 0.5,
                  cursor: confirmName === status.name ? 'pointer' : 'not-allowed',
                }}
                disabled={confirmName !== status.name}
              >
                Delete Status
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0, 0, 0, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 };
const modalStyle: React.CSSProperties = { background: '#fff', borderRadius: 12, padding: 24, width: '90%', maxWidth: 500, boxShadow: '0 10px 25px rgba(0, 0, 0, 0.2)' };
const headerStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 };
const closeBtnStyle: React.CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#667085' };
const inputStyle: React.CSSProperties = { width: '100%', padding: '10px 12px', border: '1px solid #EAECF0', borderRadius: 8, fontSize: 14, outline: 'none' };
const cancelBtnStyle: React.CSSProperties = { padding: '10px 20px', border: '1px solid #EAECF0', borderRadius: 8, background: '#fff', color: '#344054', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const deleteBtnStyle: React.CSSProperties = { padding: '10px 20px', border: 'none', borderRadius: 8, background: '#D92D20', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
