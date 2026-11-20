import type { CSSProperties } from 'react';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';
import ActivityMovePanel, {
  type ActivityMoveHierarchyHint,
  type ActivityMovePreferredParent,
} from './ActivityMovePanel';

type Props = {
  open: boolean;
  activityIds: string[];
  hierarchy?: ActivityMoveHierarchyHint | null;
  preferredWorkspaceId?: string | null;
  preferredActivityTypeId?: string | null;
  preferredParent?: ActivityMovePreferredParent | null;
  onClose: () => void;
  onMoved: (result: { moved: Array<{ id: string; key: string; workspaceId: string }> }) => void;
};

export default function ActivityMoveModal({
  open,
  activityIds,
  hierarchy,
  preferredWorkspaceId = null,
  preferredActivityTypeId = null,
  preferredParent = null,
  onClose,
  onMoved,
}: Props) {
  useCancelOnEscape(open, onClose);
  if (!open || activityIds.length === 0) return null;

  const title =
    activityIds.length === 1 ? 'Move activity' : `Move ${activityIds.length} activities`;

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={dialogStyle} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <div style={headerStyle}>
          <h2 style={titleStyle}>{title}</h2>
          <button type="button" onClick={onClose} style={closeStyle} aria-label="Close">
            ×
          </button>
        </div>
        <ActivityMovePanel
          activityIds={activityIds}
          hierarchy={hierarchy}
          preferredWorkspaceId={preferredWorkspaceId}
          preferredActivityTypeId={preferredActivityTypeId}
          preferredParent={preferredParent}
          onCancel={onClose}
          onMoved={(result) => {
            onMoved(result);
            onClose();
          }}
        />
      </div>
    </div>
  );
}

const overlayStyle: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(16, 24, 40, 0.45)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1200,
  padding: 16,
};

const dialogStyle: CSSProperties = {
  width: '100%',
  maxWidth: 440,
  background: '#FFFFFF',
  borderRadius: 12,
  border: '1px solid #EAECF0',
  boxShadow: '0 12px 40px rgba(16, 24, 40, 0.18)',
  padding: 20,
};

const headerStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  marginBottom: 16,
};

const titleStyle: CSSProperties = {
  margin: 0,
  fontSize: 16,
  fontWeight: 700,
  color: '#101828',
};

const closeStyle: CSSProperties = {
  border: 'none',
  background: 'transparent',
  fontSize: 22,
  lineHeight: 1,
  color: '#667085',
  cursor: 'pointer',
};
