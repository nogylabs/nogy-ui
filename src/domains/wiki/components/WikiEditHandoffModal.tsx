type Props = {
  isOpen: boolean;
  requesterName: string;
  onAccept: () => void;
  onDeny: () => void;
  busy?: boolean;
};

/** Holder UI when another user requests editing control (not a permission grant). */
export default function WikiEditHandoffModal({
  isOpen,
  requesterName,
  onAccept,
  onDeny,
  busy,
}: Props) {
  if (!isOpen) return null;
  return (
    <div className="wiki-handoff-overlay" role="dialog" aria-modal="true" aria-labelledby="wiki-handoff-title">
      <div className="wiki-handoff-modal">
        <h3 id="wiki-handoff-title">Editing control requested</h3>
        <p>
          <strong>{requesterName}</strong> wants to edit this page. Release control to let them take over,
          or keep editing.
        </p>
        <div className="wiki-handoff-actions">
          <button type="button" className="wiki-btn wiki-btn-sm wiki-btn-ghost" onClick={onDeny} disabled={busy}>
            Keep editing
          </button>
          <button
            type="button"
            className="wiki-btn wiki-btn-sm wiki-btn-primary"
            onClick={onAccept}
            disabled={busy}
          >
            {busy ? 'Releasing…' : 'Release control'}
          </button>
        </div>
      </div>
    </div>
  );
}
