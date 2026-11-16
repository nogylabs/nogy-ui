import type { WikiDraftSaveStatus } from '../draft/wiki-draft-identities';

const LABELS: Record<WikiDraftSaveStatus, string> = {
  idle: 'Published',
  dirty: 'Unsaved changes',
  'saving-local': 'Saving on this device…',
  'saved-local': 'Saved on this device',
  'saving-server': 'Saving draft…',
  'saved-server': 'Draft saved',
  offline: 'Offline',
  'not-synced': 'Not synced',
  error: 'Draft save failed',
};

type Props = {
  status: WikiDraftSaveStatus;
  hasUnpublishedDraft?: boolean;
  publishing?: boolean;
};

export default function WikiDraftStatus({ status, hasUnpublishedDraft, publishing }: Props) {
  const label = publishing
    ? 'Publishing…'
    : status === 'idle' && hasUnpublishedDraft
      ? 'Unpublished draft'
      : LABELS[status];

  return (
    <span className="wiki-draft-status" data-status={publishing ? 'publishing' : status} aria-live="polite">
      {label}
    </span>
  );
}
