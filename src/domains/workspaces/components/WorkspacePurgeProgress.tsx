import { useEffect, useState } from 'react';
import { CheckCircle, Loader, MinusCircle, X } from 'lucide-react';

export type WorkspacePurgeStepLine = {
  id: string;
  label: string;
  outcome: 'completed' | 'skipped';
  detail?: string;
};

type WorkspacePurgeProgressProps = {
  workspaceName: string;
  steps: WorkspacePurgeStepLine[];
  isRequesting: boolean;
  error: string | null;
  onClose: () => void;
};

const STAGGER_MS = 220;

export default function WorkspacePurgeProgress({
  workspaceName,
  steps,
  isRequesting,
  error,
  onClose,
}: WorkspacePurgeProgressProps) {
  const [visibleCount, setVisibleCount] = useState(0);

  const staggerComplete = !error && !isRequesting && steps.length > 0 && visibleCount >= steps.length;

  useEffect(() => {
    if (error || isRequesting || steps.length === 0) {
      setVisibleCount(0);
      return;
    }
    setVisibleCount(0);
    let n = 0;
    const id = window.setInterval(() => {
      n += 1;
      setVisibleCount(n);
      if (n >= steps.length) {
        window.clearInterval(id);
      }
    }, STAGGER_MS);
    return () => window.clearInterval(id);
  }, [error, isRequesting, steps]);

  return (
    <div style={overlayStyle}>
      <div style={modalStyle}>
        <div style={headerStyle}>
          <h3 style={titleStyle}>Deleting workspace</h3>
          <button type="button" onClick={onClose} style={closeBtnStyle} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div style={contentStyle}>
          <p style={descriptionStyle}>
            {error
              ? error
              : isRequesting
                ? `Removing “${workspaceName}” and related data…`
                : staggerComplete
                  ? `“${workspaceName}” has been permanently removed.`
                  : `Purging “${workspaceName}”…`}
          </p>

          {isRequesting && steps.length === 0 ? (
            <div style={centerRowStyle}>
              <Loader size={28} className="spin" style={{ color: '#3B82F6' }} />
              <span style={{ marginLeft: 12, color: '#667085', fontSize: 14 }}>Starting purge…</span>
            </div>
          ) : null}

          {steps.length > 0 ? (
            <div style={stagesListStyle}>
              {steps.map((step, index) => {
                const revealed = index < visibleCount;
                const active = index === visibleCount && visibleCount < steps.length;
                const pending = index > visibleCount;

                const isSkipped = revealed && step.outcome === 'skipped';
                const isDone = revealed && step.outcome === 'completed';

                return (
                  <div
                    key={step.id}
                    style={{
                      ...stageItemStyle,
                      background: revealed || active ? '#F9FAFB' : 'transparent',
                      opacity: pending ? 0.45 : 1,
                    }}
                  >
                    <div style={iconContainerStyle}>
                      {isDone ? (
                        <CheckCircle size={20} style={{ color: '#10B981' }} />
                      ) : isSkipped ? (
                        <MinusCircle size={20} style={{ color: '#F79009' }} />
                      ) : active ? (
                        <Loader size={20} className="spin" style={{ color: '#3B82F6' }} />
                      ) : (
                        <div style={pendingIconStyle} />
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          ...stageLabelStyle,
                          fontWeight: active ? 600 : 400,
                          color: isDone ? '#047857' : isSkipped ? '#B45309' : active ? '#1D4ED8' : '#667085',
                        }}
                      >
                        {step.label}
                      </div>
                      {step.detail ? (
                        <div style={detailStyle}>{step.detail}</div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}

          {!isRequesting && !error && steps.length > 0 && visibleCount >= steps.length ? (
            <div style={successBoxStyle}>
              <CheckCircle size={24} style={{ color: '#10B981' }} />
              <div style={successContentStyle}>
                <div style={successTitleStyle}>Purge complete</div>
                <div style={successTextStyle}>This workspace no longer exists in the database.</div>
              </div>
            </div>
          ) : null}

          {!isRequesting && steps.length > 0 && visibleCount >= steps.length ? (
            <div style={progressBarContainerStyle}>
              <div style={{ ...progressBarStyle, width: '100%' }} />
            </div>
          ) : null}
        </div>

        {(error || (!isRequesting && steps.length > 0 && visibleCount >= steps.length)) && (
          <div style={footerStyle}>
            <button type="button" onClick={onClose} style={closeButtonStyle}>
              Close
            </button>
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        .spin { animation: spin 1s linear infinite; }
      `}</style>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'rgba(0, 0, 0, 0.55)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 10050,
};

const modalStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  width: 540,
  maxHeight: '90vh',
  overflow: 'auto',
  boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15)',
};

const headerStyle: React.CSSProperties = {
  padding: '20px 20px 12px',
  borderBottom: '1px solid #EAECF0',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
};

const titleStyle: React.CSSProperties = {
  fontSize: 18,
  fontWeight: 600,
  margin: 0,
  color: '#B42318',
};

const closeBtnStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 4,
  color: '#667085',
};

const contentStyle: React.CSSProperties = {
  padding: 20,
};

const descriptionStyle: React.CSSProperties = {
  fontSize: 14,
  color: '#667085',
  marginBottom: 20,
  textAlign: 'center',
  lineHeight: 1.5,
};

const centerRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '24px 0',
};

const stagesListStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  marginBottom: 16,
};

const stageItemStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: 12,
  padding: '10px 14px',
  borderRadius: 8,
  transition: 'all 0.2s',
};

const iconContainerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  width: 24,
  height: 24,
  flexShrink: 0,
};

const pendingIconStyle: React.CSSProperties = {
  width: 8,
  height: 8,
  borderRadius: '50%',
  background: '#E5E7EB',
};

const stageLabelStyle: React.CSSProperties = {
  fontSize: 14,
  transition: 'all 0.2s',
};

const detailStyle: React.CSSProperties = {
  fontSize: 12,
  color: '#667085',
  marginTop: 4,
  lineHeight: 1.4,
};

const progressBarContainerStyle: React.CSSProperties = {
  height: 4,
  background: '#E5E7EB',
  borderRadius: 2,
  overflow: 'hidden',
};

const progressBarStyle: React.CSSProperties = {
  height: '100%',
  background: '#10B981',
  borderRadius: 2,
  transition: 'width 0.35s ease',
};

const successBoxStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 14,
  padding: 14,
  background: '#F0FDF4',
  border: '1px solid #86EFAC',
  borderRadius: 8,
  marginBottom: 8,
};

const successContentStyle: React.CSSProperties = { flex: 1 };

const successTitleStyle: React.CSSProperties = {
  fontSize: 14,
  fontWeight: 600,
  color: '#166534',
  marginBottom: 4,
};

const successTextStyle: React.CSSProperties = {
  fontSize: 13,
  color: '#15803D',
};

const footerStyle: React.CSSProperties = {
  padding: '14px 20px',
  borderTop: '1px solid #EAECF0',
  display: 'flex',
  justifyContent: 'flex-end',
};

const closeButtonStyle: React.CSSProperties = {
  padding: '8px 20px',
  background: 'var(--ng-primary, #111827)',
  color: 'var(--ng-primary-fg, #fff)',
  border: '1px solid var(--ng-primary, #111827)',
  borderRadius: 6,
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};
