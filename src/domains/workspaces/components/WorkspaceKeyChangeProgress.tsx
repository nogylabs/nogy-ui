import { useEffect, useState } from 'react';
import { CheckCircle, Loader } from 'lucide-react';

type Props = {
  workspaceName: string;
  oldKey: string;
  newKey: string;
  currentStage: number;
  isComplete: boolean;
  rewrittenCount: number | null;
  error: string | null;
  onClose: () => void;
};

const stages = [
  { label: 'Updating workspace key…', icon: Loader },
  { label: 'Rewriting activity keys…', icon: Loader },
  { label: 'Syncing activity counter…', icon: Loader },
  { label: 'Key change complete', icon: CheckCircle },
];

export default function WorkspaceKeyChangeProgress({
  workspaceName,
  oldKey,
  newKey,
  currentStage,
  isComplete,
  rewrittenCount,
  error,
  onClose,
}: Props) {
  const [currentStageIndex, setCurrentStageIndex] = useState(0);

  useEffect(() => {
    if (error) return;
    if (isComplete || currentStage >= stages.length - 1) {
      setCurrentStageIndex(stages.length - 1);
      return;
    }
    setCurrentStageIndex(Math.max(0, currentStage));
  }, [currentStage, isComplete, error]);

  useEffect(() => {
    if (!isComplete || error) return;
    const timer = setTimeout(() => onClose(), 1800);
    return () => clearTimeout(timer);
  }, [isComplete, error, onClose]);

  const description = error
    ? error
    : isComplete
      ? `Updated “${workspaceName}” from ${oldKey} → ${newKey}${
          rewrittenCount != null ? ` (${rewrittenCount} activit${rewrittenCount === 1 ? 'y' : 'ies'})` : ''
        }.`
      : `Changing key ${oldKey} → ${newKey} and updating activity keys…`;

  return (
    <div style={overlayStyle}>
      <div style={modalStyle}>
        <div style={headerStyle}>
          <h3 style={titleStyle}>Updating workspace key</h3>
          <div style={typeBadgeStyle}>
            {oldKey} → {newKey}
          </div>
        </div>

        <div style={contentStyle}>
          <p style={descriptionStyle}>{description}</p>

          <div style={stagesListStyle}>
            {stages.map((stage, index) => {
              const StageIcon = stage.icon;
              const isActive = !error && index === currentStageIndex;
              const isCompleted = !error && (isComplete || index < currentStageIndex);

              return (
                <div
                  key={stage.label}
                  style={{
                    ...stageItemStyle,
                    background: isActive || isCompleted ? '#F9FAFB' : 'transparent',
                    opacity: index > currentStageIndex && !isComplete ? 0.5 : 1,
                  }}
                >
                  <div style={iconContainerStyle}>
                    {isCompleted ? (
                      <CheckCircle size={20} style={{ color: '#10B981' }} />
                    ) : (
                      <StageIcon
                        size={20}
                        style={{
                          color: isActive ? '#3B82F6' : '#98A2B3',
                          ...(isActive ? { animation: 'nogira-spin 0.8s linear infinite' } : null),
                        }}
                      />
                    )}
                  </div>
                  <span style={{ fontSize: 14, color: '#344054' }}>
                    {stage.label}
                    {index === 1 && rewrittenCount != null && isCompleted
                      ? ` (${rewrittenCount})`
                      : ''}
                  </span>
                </div>
              );
            })}
          </div>

          {error ? (
            <button type="button" onClick={onClose} style={closeBtnStyle}>
              Close
            </button>
          ) : null}
        </div>
        <style>{`@keyframes nogira-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(0, 0, 0, 0.45)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 3000,
};

const modalStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  padding: 24,
  width: '90%',
  maxWidth: 440,
  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.2)',
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: 12,
  gap: 12,
};

const titleStyle: React.CSSProperties = { margin: 0, fontSize: 18, fontWeight: 600 };
const typeBadgeStyle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: 0.4,
  color: '#344054',
  background: '#F2F4F7',
  borderRadius: 6,
  padding: '4px 8px',
  whiteSpace: 'nowrap',
};
const contentStyle: React.CSSProperties = { display: 'grid', gap: 16 };
const descriptionStyle: React.CSSProperties = { margin: 0, fontSize: 14, color: '#667085' };
const stagesListStyle: React.CSSProperties = { display: 'grid', gap: 8 };
const stageItemStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '10px 12px',
  borderRadius: 8,
};
const iconContainerStyle: React.CSSProperties = {
  width: 24,
  height: 24,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};
const closeBtnStyle: React.CSSProperties = {
  marginTop: 4,
  border: '1px solid #D0D5DD',
  borderRadius: 8,
  background: '#fff',
  padding: '8px 12px',
  cursor: 'pointer',
  fontWeight: 500,
};
