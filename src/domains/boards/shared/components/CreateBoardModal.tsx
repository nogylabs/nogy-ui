import { useId, useState } from 'react';
import { X } from 'lucide-react';
import SegmentedTabs from '../../../../shared/components/SegmentedTabs';
import {
  BOARD_TYPE_CATALOG,
  isBoardTypeAllowedForWorkspace,
  type BoardTypeKey,
} from '../boardTypeCatalog';
import BoardDataSourceFields, {
  boardDataSourcePayload,
  validateBoardDataSourceForSubmit,
} from './BoardDataSourceFields';
import type { BoardDataSourceV1 } from '../lib/board-data-source';
import { getRuntimeApiBase } from '../../../../shared/lib/runtime-api-base';
import { useCancelOnEscape } from '../../../../shared/hooks/useCancelOnEscape';

const CREATE_BOARD_TYPE_ORDER = ['KANBAN', 'SCRUM', 'MOBA', 'ROADMAP', 'PI_PLANNING'] as const;
const CREATE_BOARD_TYPES = CREATE_BOARD_TYPE_ORDER.flatMap((key) =>
  BOARD_TYPE_CATALOG.filter((type) => type.key === key),
);

function isCreatable(workspaceType: string | undefined, type: BoardTypeKey) {
  return (type === 'KANBAN' || type === 'SCRUM') && isBoardTypeAllowedForWorkspace(workspaceType, type);
}

export default function CreateBoardModal({
  workspaceId,
  workspaceSlug,
  workspaceType,
  onClose,
  onSuccess,
}: {
  workspaceId: string;
  /** Workspace key/slug used in board display names (e.g. `PROJ My board`). */
  workspaceSlug: string;
  workspaceType?: string;
  onClose: () => void;
  onSuccess: (boardId: string, canonicalPath?: string) => void;
}) {
  const [boardName, setBoardName] = useState('');
  const [boardType, setBoardType] = useState<BoardTypeKey>('KANBAN');
  const [dataSource, setDataSource] = useState<BoardDataSourceV1>({ version: 1, mode: 'ALL' });
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const titleId = useId();
  const nameId = useId();
  // The saved-filter picker owns keyboard interaction in Filter mode.
  useCancelOnEscape(!creating && dataSource.mode !== 'FILTER', onClose);
  const keyPart = (workspaceSlug || '').trim() || workspaceId.slice(0, 8);
  const keyDisplay = keyPart.toUpperCase();
  /** Stored name is always `boardName` only (no workspace key prefix). Preview matches persisted value for SCRUM; Kanban shows display convention. */
  const previewFullName =
    boardType === 'SCRUM'
      ? boardName.trim()
      : [keyDisplay, boardName.trim()].filter(Boolean).join(' ').trim();

  const handleCreate = async () => {
    if (!boardName.trim()) {
      setError('Please enter a board name');
      return;
    }

    if (!isCreatable(workspaceType, boardType)) {
      setError('This board type is not available for this workspace');
      return;
    }

    const dsErr = validateBoardDataSourceForSubmit(dataSource);
    if (dsErr) {
      setError(dsErr);
      return;
    }

    setCreating(true);
    setError('');

    try {
      const token = localStorage.getItem('token');
      const base = getRuntimeApiBase();

      const response = await fetch(`${base}/api/boards`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: boardName.trim(),
          type: boardType,
          workspaceId: workspaceId,
          dataSource: boardDataSourcePayload(dataSource),
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to create board');
      }

      const board = await response.json();
      onSuccess(board.id, board.canonicalPath);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create board');
    } finally {
      setCreating(false);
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
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: '4dvh',
        boxSizing: 'border-box',
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{
          background: 'var(--ng-surface-panel, #fff)',
          borderRadius: 8,
          width: '92%',
          maxWidth: 720,
          boxSizing: 'border-box',
          padding: 'clamp(16px, 4vw, 24px)',
          maxHeight: '92dvh',
          overflowY: 'auto',
          overflowX: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <h2 id={titleId} style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>Create Board</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}
          >
            <X size={20} />
          </button>
        </div>

        {error && (
          <div role="alert"
            style={{
              padding: 12,
              background: '#FEF2F2',
              border: '1px solid #FECACA',
              borderRadius: 6,
              color: '#DC2626',
              fontSize: 13,
              marginBottom: 16,
            }}
          >
            {error}
          </div>
        )}

        <div style={{ marginBottom: 16 }}>
          <label htmlFor={nameId} style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#344054', marginBottom: 8 }}>
            Board Name
          </label>
          <input
            id={nameId}
            type="text"
            value={boardName}
            onChange={(e) => setBoardName(e.target.value)}
            placeholder="Enter board name"
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: '10px 12px',
              border: '1px solid #D0D5DD',
              borderRadius: 6,
              fontSize: 13,
            }}
            autoFocus
          />
          <div style={{ marginTop: 8, fontSize: 12, color: '#667085' }}>
            <span style={{ fontWeight: 600, color: '#344054' }}>Display name</span>
            {previewFullName ? (
              <span style={{ marginLeft: 6, fontFamily: 'ui-monospace, monospace', color: '#111827' }}>{previewFullName}</span>
            ) : (
              <span style={{ marginLeft: 6, fontStyle: 'italic' }}>— type a name to preview</span>
            )}
          </div>
        </div>

        <div style={{ marginBottom: 20 }}>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#344054', marginBottom: 10 }}>
            Board Type
          </label>
          <SegmentedTabs<BoardTypeKey>
            aria-label="Board type"
            showCounts={false}
            value={boardType}
            onChange={(key) => {
              if (isCreatable(workspaceType, key)) setBoardType(key);
            }}
            items={CREATE_BOARD_TYPES.map((type) => ({
              value: type.key,
              label: type.name,
              icon: type.icon,
              disabled: !isCreatable(workspaceType, type.key),
            }))}
            style={{ flexWrap: 'wrap', width: '100%', height: 'auto' }}
          />
        </div>

        <BoardDataSourceFields
          workspaceId={workspaceId}
          value={dataSource}
          onChange={setDataSource}
          compact
        />

        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
          <button
            onClick={onClose}
            style={{
              padding: '8px 16px',
              border: '1px solid #D0D5DD',
              borderRadius: 6,
              background: 'var(--ng-surface-panel, #fff)',
              fontSize: 13,
              cursor: 'pointer',
            }}
            disabled={creating}
          >
            Cancel
          </button>
          <button
            onClick={handleCreate}
            style={{
              padding: '8px 16px',
              border: 'none',
              borderRadius: 6,
              background: '#111827',
              color: '#fff',
              fontSize: 13,
              cursor: creating ? 'not-allowed' : 'pointer',
              opacity: creating ? 0.6 : 1,
            }}
            disabled={creating}
          >
            {creating ? 'Creating...' : 'Create'}
          </button>
        </div>
      </div>
    </div>
  );
}
