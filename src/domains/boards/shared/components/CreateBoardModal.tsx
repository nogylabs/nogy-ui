import { useEffect, useState } from 'react';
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
  onSuccess: (boardId: string) => void;
}) {
  const [boardName, setBoardName] = useState('');
  const [boardType, setBoardType] = useState<BoardTypeKey>(workspaceType==='SERVICE_DESK'?'QUEUE':'KANBAN');
  const [dataSource, setDataSource] = useState<BoardDataSourceV1>({ version: 1, mode: 'ALL' });
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const [types,setTypes]=useState<{id:string;displayName:string;portal:{name:string}}[]>([]);
  const [requestTypeIds,setRequestTypeIds]=useState<string[]>([]);
  useEffect(()=>{
    if(boardType!=='QUEUE')return;
    const controller=new AbortController();
    setRequestTypeIds([]);setTypes([]);
    fetch(getRuntimeApiBase()+'/api/workspaces/'+workspaceId+'/portals/request-types',{signal:controller.signal,headers:{Authorization:'Bearer '+localStorage.getItem('token')}})
      .then(async r=>{if(!r.ok)throw new Error('Only approved agents can choose individual request types.');return r.json();})
      .then(setTypes).catch(e=>{if(!controller.signal.aborted)setError(e.message)});
    return ()=>controller.abort();
  },[workspaceId,boardType]);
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

    if (!isBoardTypeAllowedForWorkspace(workspaceType, boardType)) {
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
          ...(boardType==='QUEUE' ? {configuration:{requestTypeIds}} : {}),
          dataSource: boardDataSourcePayload(dataSource),
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to create board');
      }

      const board = await response.json();
      onSuccess(board.id);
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
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'var(--ng-surface-panel, #fff)',
          borderRadius: 8,
          width: '92%',
          maxWidth: 720,
          minHeight: 520,
          padding: 24,
          maxHeight: '92vh',
          overflowY: 'auto',
          overflowX: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <h2 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>Create Board</h2>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}
          >
            <X size={20} />
          </button>
        </div>

        {error && (
          <div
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
          <label style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#344054', marginBottom: 8 }}>
            Board Name
          </label>
          <input
            type="text"
            value={boardName}
            onChange={(e) => setBoardName(e.target.value)}
            placeholder="Enter board name"
            style={{
              width: '100%',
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
              if (isBoardTypeAllowedForWorkspace(workspaceType, key)) setBoardType(key);
            }}
            items={BOARD_TYPE_CATALOG.map((type) => ({
              value: type.key,
              label: type.name,
              icon: type.icon,
              disabled: !isBoardTypeAllowedForWorkspace(workspaceType, type.key),
            }))}
            style={{ flexWrap: 'wrap', width: '100%' }}
          />
        </div>

        {boardType==='QUEUE' && <fieldset><legend>Request types</legend>
          <p>Leave all unchecked to include every request type across this workspace, including future types.</p>
          {types.map(t=><label key={t.id} style={{display:'block'}}><input type="checkbox" checked={requestTypeIds.includes(t.id)}
            onChange={e=>setRequestTypeIds(e.target.checked?[...requestTypeIds,t.id]:requestTypeIds.filter(id=>id!==t.id))}/> {t.displayName} · {t.portal.name}</label>)}
        </fieldset>}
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
