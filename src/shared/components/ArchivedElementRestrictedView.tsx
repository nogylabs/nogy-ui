import { useWorkspaceHref } from '../routing/workspace-route';
import { useNavigate } from 'react-router-dom';
import { Archive } from 'lucide-react';

export type ArchivedElementKind = 'activity' | 'wiki' | 'whiteboard' | 'archive-page';

type Props = {
  kind: ArchivedElementKind;
  /** Display label e.g. `ONBOARDING-1` or page title */
  elementLabel?: string;
  workspaceId?: string;
  archivedAt?: string | null;
  archivedBy?: string | null;
  surface?: 'page' | 'panel' | 'modal' | 'full';
  onClose?: () => void;
};

const HEADINGS: Record<ArchivedElementKind, string> = {
  activity: 'Activity Archived',
  wiki: 'Wiki Page Archived',
  whiteboard: 'Whiteboard Archived',
  'archive-page': 'Archive Unavailable',
};

function defaultPrimaryHref(kind: ArchivedElementKind, workspacePath?: string): string | null {
  if (!workspacePath) return null;
  switch (kind) {
    case 'activity':
      return `${workspacePath}/activities`;
    case 'wiki':
      return `${workspacePath}/wiki`;
    case 'whiteboard':
      return `${workspacePath}/whiteboards`;
    case 'archive-page':
      return `${workspacePath}/activities`;
    default:
      return null;
  }
}

function defaultPrimaryLabel(kind: ArchivedElementKind): string {
  switch (kind) {
    case 'activity':
      return 'Back to Activities';
    case 'wiki':
      return 'Back to Wiki';
    case 'whiteboard':
      return 'Back to Whiteboards';
    case 'archive-page':
      return 'Back to Activities';
    default:
      return 'Go back';
  }
}

function formatArchivedMeta(archivedAt?: string | null, archivedBy?: string | null): string | null {
  if (!archivedAt) return null;
  const when = new Date(archivedAt).toLocaleString();
  if (archivedBy) return `This item was archived on ${when} by ${archivedBy}.`;
  return `This item was archived on ${when}.`;
}

/** Shared archived / no-access shell — sample `NoGySample-archive` (NG-715-P18). */
export default function ArchivedElementRestrictedView({
  kind,
  elementLabel,
  workspaceId,
  archivedAt,
  archivedBy,
  surface = 'page',
  onClose,
}: Props) {
  const navigate = useNavigate();
  const compact = surface === 'panel' || surface === 'modal';
  const heading = HEADINGS[kind];
  const workspacePath = useWorkspaceHref(workspaceId);
  const primaryHref = defaultPrimaryHref(kind, workspaceId ? workspacePath : undefined);
  const primaryLabel = defaultPrimaryLabel(kind);

  const goPrimary = () => {
    if (primaryHref) navigate(primaryHref);
    else navigate('/home');
  };

  const goBack = () => {
    if (onClose) onClose();
    else navigate(-1);
  };

  const metaLine = formatArchivedMeta(archivedAt, archivedBy);

  return (
    <div style={compact ? compactContainerStyle : containerStyle}>
      <div style={contentStyle}>
        <div style={iconCircleStyle}>
          <Archive size={40} strokeWidth={1.5} color="#667085" />
        </div>

        <h2 style={headingStyle}>{heading}</h2>

        {kind === 'archive-page' ? (
          <p style={bodyStyle}>
            You don&apos;t have permission to view archived items in this workspace.
          </p>
        ) : (
          <>
            <p style={bodyStyle}>
              Sorry,{' '}
              <span style={emphasisStyle}>{elementLabel || 'this item'}</span> has been archived.
            </p>
            {metaLine ? <p style={metaStyle}>{metaLine}</p> : null}
          </>
        )}

        <div style={actionsStyle}>
          <button type="button" onClick={goPrimary} style={primaryButtonStyle}>
            {primaryLabel}
          </button>
          <button type="button" onClick={goBack} style={secondaryButtonStyle}>
            Go Back
          </button>
        </div>
      </div>
    </div>
  );
}

const containerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: 'calc(100vh - 56px)',
  flex: 1,
  width: '100%',
  background: '#FAFBFC',
  padding: 40,
};

const compactContainerStyle: React.CSSProperties = {
  ...containerStyle,
  minHeight: 320,
  padding: 24,
};

const contentStyle: React.CSSProperties = {
  textAlign: 'center',
  maxWidth: 448,
  width: '100%',
};

const iconCircleStyle: React.CSSProperties = {
  width: 80,
  height: 80,
  margin: '0 auto 24px',
  borderRadius: '50%',
  background: '#F2F4F7',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const headingStyle: React.CSSProperties = {
  fontSize: 20,
  fontWeight: 600,
  color: '#111827',
  margin: '0 0 12px',
  lineHeight: 1.4,
};

const bodyStyle: React.CSSProperties = {
  fontSize: 14,
  color: '#667085',
  margin: '0 0 8px',
  lineHeight: 1.5,
};

const emphasisStyle: React.CSSProperties = {
  fontWeight: 600,
  color: '#111827',
};

const metaStyle: React.CSSProperties = {
  fontSize: 13,
  color: '#667085',
  margin: '0 0 24px',
  lineHeight: 1.5,
};

const actionsStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
  marginTop: 24,
};

const primaryButtonStyle: React.CSSProperties = {
  width: '100%',
  padding: '12px 16px',
  background: '#111827',
  color: '#fff',
  border: 'none',
  borderRadius: 8,
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};

const secondaryButtonStyle: React.CSSProperties = {
  ...primaryButtonStyle,
  background: 'var(--ng-surface-panel, #fff)',
  color: '#344054',
  border: '1px solid #D0D5DD',
};
