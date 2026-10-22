import { useEffect, useState } from 'react';
import { FilePlus } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import WorkspaceSelector, { type WorkspaceSelectorOption } from '../../../shared/components/WorkspaceSelector';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';

type Props = {
  open: boolean;
  onClose: () => void;
  onCreate: (title: string, workspaceId?: string) => void;
  workspaces?: WorkspaceSelectorOption[];
  initialWorkspaceId?: string | null;
};

export default function WikiCreatePageModal({ open, onClose, onCreate, workspaces, initialWorkspaceId }: Props) {
  const [title, setTitle] = useState('');
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const showWorkspace = Array.isArray(workspaces);

  useEffect(() => {
    if (!open) return;
    setTitle('');
    setWorkspaceId(initialWorkspaceId ?? null);
  }, [open, initialWorkspaceId]);

  useCancelOnEscape(open, onClose);

  if (!open) return null;

  const canCreate = !!title.trim() && (!showWorkspace || !!workspaceId);

  return (
    <div className="wiki-modal-overlay" onClick={onClose}>
      <div className="wiki-modal" onClick={(e) => e.stopPropagation()}>
        <h3>New Wiki Page</h3>
        {showWorkspace ? (
          <label className="wiki-modal-field">
            <span className="wiki-modal-label">Workspace</span>
            <WorkspaceSelector
              workspaces={workspaces}
              value={workspaceId}
              onChange={setWorkspaceId}
              placeholder="Select workspace"
              allowClear={false}
              presentation="sheet"
              sheetTitle="Select workspace"
            />
          </label>
        ) : null}
        <input
          placeholder="Page title"
          value={title}
          autoFocus
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && canCreate) onCreate(title.trim(), workspaceId ?? undefined);
          }}
        />
        <div className="wiki-modal-actions">
          <ActionButton text="Cancel" color="gray" onClick={onClose} />
          <ActionButton
            text="Create"
            icon={FilePlus}
            color="black"
            enabled={canCreate}
            onClick={() => canCreate && onCreate(title.trim(), workspaceId ?? undefined)}
          />
        </div>
      </div>
    </div>
  );
}
