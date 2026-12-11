import { useMemo, useState, useCallback, type CSSProperties, type ReactNode } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  closestCorners,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { X, Plus, Trash2, GripVertical } from 'lucide-react';
import ActionButton from '../../../../shared/components/ActionButton';
import ActionIconButton from '../../../../shared/components/ActionIconButton';
import DraggableStatusChip from '../../../../shared/components/DraggableStatusChip';
import { getToken } from '../../../../shared/lib/auth';
import { KANBAN_COLUMN_COLOR_OPTIONS } from '../../../../shared/lib/kanbanColumnColors';
import MatrixCheckbox from '../../../../shared/components/MatrixCheckbox';
import { isDefaultAssigneeFilterCurrentUser } from '../../../../shared/lib/kanbanBoardConfiguration';
import BoardCardExtraFieldsPicker from '../../shared/components/BoardCardExtraFieldsPicker';
import BoardDataSourceFields, {
  boardDataSourcePayload,
  initialBoardDataSourceFromBoard,
  validateBoardDataSourceForSubmit,
} from '../../shared/components/BoardDataSourceFields';
import {
  boardCardExtraFieldsPayload,
  parseBoardCardExtraFields,
  type BoardCardExtraFieldsV1,
} from '../../shared/lib/board-card-extra-fields';
import type { BoardDataSourceV1 } from '../../shared/lib/board-data-source';
import { showNotice } from '../../../../shared/components/notice';
import { getRuntimeApiBase } from '../../../../shared/lib/runtime-api-base';

type Board = {
  id: string;
  name: string;
  type: string;
  workspaceId: string;
  configuration: unknown;
  dataSource?: unknown;
  cardExtraFields?: unknown;
  defaultAssigneeFilterCurrentUser?: boolean;
  columns: Array<{
    id: string;
    name: string;
    orderIndex: number;
    statusMapping: string[];
    wipLimit?: number | null;
    maxLimit?: number | null;
    color?: string | null;
  }>;
};

type ActivityStatus = {
  id: string;
  key: string;
  name: string;
  category: string;
};

type ColumnLocal = {
  localKey: string;
  id?: string;
  name: string;
  orderIndex: number;
  statusIds: string[];
  wipLimit: number | null;
  color: string | null;
};

function sortableId(col: ColumnLocal): string {
  return col.id ? `col-entity-${col.id}` : `col-local-${col.localKey}`;
}

function statusDragId(statusId: string, source: 'pool' | number) {
  return source === 'pool' ? `sch:${statusId}:p` : `sch:${statusId}:c:${source}`;
}

function parseStatusDragId(id: string | undefined): { statusId: string; source: 'pool' | number } | null {
  if (!id || !id.startsWith('sch:')) return null;
  const pool = id.match(/^sch:([^:]+):p$/);
  if (pool) return { statusId: pool[1], source: 'pool' };
  const col = id.match(/^sch:([^:]+):c:(\d+)$/);
  if (col) return { statusId: col[1], source: parseInt(col[2], 10) };
  return null;
}

function ColumnStatusesDropArea({
  columnIndex,
  children,
}: {
  columnIndex: number;
  children: ReactNode;
}) {
  const id = `drop-col-${columnIndex}`;
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      style={{
        minHeight: 100,
        marginTop: 10,
        padding: 10,
        borderRadius: 8,
        border: `2px dashed ${isOver ? '#3B82F6' : '#EAECF0'}`,
        background: isOver ? '#EFF6FF' : '#FAFAFA',
        fontSize: 12,
        color: '#667085',
      }}
    >
      <div style={{ marginBottom: 8, fontWeight: 500, color: '#374151' }}>Statuses in this column</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-start', minHeight: 36 }}>{children}</div>
    </div>
  );
}

function PoolDropZone({ children }: { children: ReactNode }) {
  const id = 'drop-pool';
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      style={{
        minHeight: 72,
        padding: 12,
        borderRadius: 8,
        border: `2px dashed ${isOver ? '#3B82F6' : '#EAECF0'}`,
        background: isOver ? '#EFF6FF' : '#FAFAFA',
        fontSize: 12,
        color: '#667085',
      }}
    >
      <div style={{ marginBottom: 8, fontWeight: 500, color: '#374151' }}>
        Unassigned pool — drag here to unassign, or drag out to a column
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-start', minHeight: 36 }}>
        {children}
      </div>
    </div>
  );
}

function SortableColumnCard({
  col,
  columnIndex,
  workspaceStatuses,
  onUpdate,
  onDelete,
  onUnassignStatus,
  canDelete,
}: {
  col: ColumnLocal;
  columnIndex: number;
  workspaceStatuses: ActivityStatus[];
  onUpdate: (idx: number, patch: Partial<ColumnLocal>) => void;
  onDelete: (idx: number) => void;
  onUnassignStatus: (statusId: string, fromColumnIndex: number) => void;
  canDelete: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: sortableId(col),
  });
  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.55 : 1,
    flexShrink: 0,
    width: 260,
    border: '1px solid #EAECF0',
    borderRadius: 10,
    overflow: 'hidden',
    background: 'var(--ng-surface-panel, #fff)',
    boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
  };

  const borderColor = col.color || '#64748b';
  const assigned = col.statusIds
    .map((sid) => workspaceStatuses.find((s) => s.id === sid))
    .filter(Boolean) as ActivityStatus[];

  return (
    <div ref={setNodeRef} style={style}>
      <div
        style={{
          borderTop: `4px solid ${borderColor}`,
          background: 'linear-gradient(180deg, #f9fafb 0%, #fff 100%)',
          padding: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <button
            type="button"
            {...attributes}
            {...listeners}
            style={{
              padding: 4,
              border: 'none',
              background: 'transparent',
              cursor: 'grab',
              borderRadius: 6,
              color: '#667085',
            }}
            aria-label="Reorder column"
          >
            <GripVertical size={18} />
          </button>
          <button
            type="button"
            onClick={() => onDelete(columnIndex)}
            disabled={!canDelete}
            style={{
              padding: 4,
              border: 'none',
              background: 'transparent',
              cursor: canDelete ? 'pointer' : 'not-allowed',
              color: canDelete ? '#DC2626' : '#D1D5DB',
            }}
            aria-label="Delete column"
          >
            <Trash2 size={16} />
          </button>
        </div>
        <input
          type="text"
          value={col.name}
          onChange={(e) => onUpdate(columnIndex, { name: e.target.value })}
          style={{
            width: '100%',
            marginTop: 8,
            padding: '8px 10px',
            border: '1px solid #EAECF0',
            borderRadius: 6,
            fontSize: 14,
            fontWeight: 600,
          }}
        />
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
          <span style={{ fontSize: 12, color: '#667085' }}>WIP</span>
          <input
            type="number"
            min={0}
            value={col.wipLimit ?? ''}
            onChange={(e) => {
              const v = e.target.value ? parseInt(e.target.value, 10) : null;
              onUpdate(columnIndex, { wipLimit: v });
            }}
            placeholder="∞"
            style={{ width: 72, padding: '6px 8px', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 13 }}
          />
        </div>
        <div style={{ marginTop: 10 }}>
          <span style={{ fontSize: 11, color: '#667085', display: 'block', marginBottom: 6 }}>Column color</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {KANBAN_COLUMN_COLOR_OPTIONS.map((c) => (
              <button
                key={c.value}
                type="button"
                title={c.name}
                onClick={() => onUpdate(columnIndex, { color: c.value })}
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 4,
                  border: col.color === c.value ? '2px solid #111827' : '1px solid #EAECF0',
                  background: c.value,
                  cursor: 'pointer',
                  padding: 0,
                }}
              />
            ))}
          </div>
        </div>
      </div>
      <div style={{ padding: '0 12px 12px' }}>
        <ColumnStatusesDropArea columnIndex={columnIndex}>
          {assigned.map((s) => (
            <DraggableStatusChip
              key={s.id}
              status={s}
              dragId={statusDragId(s.id, columnIndex)}
              dragData={{ type: 'status' as const, statusId: s.id, source: columnIndex }}
              onUnassign={() => onUnassignStatus(s.id, columnIndex)}
            />
          ))}
        </ColumnStatusesDropArea>
      </div>
    </div>
  );
}

export default function BoardSettingsModal({
  board,
  workspaceStatuses,
  onClose,
  onBoardUpdated,
}: {
  board: Board;
  workspaceStatuses: ActivityStatus[];
  onClose: () => void;
  onBoardUpdated: () => void;
}) {
  const [boardName, setBoardName] = useState(board.name);
  const [defaultAssigneeFilter, setDefaultAssigneeFilter] = useState(
    () =>
      board.defaultAssigneeFilterCurrentUser ??
      isDefaultAssigneeFilterCurrentUser(board.configuration)
  );
  const [dataSource, setDataSource] = useState<BoardDataSourceV1>(() =>
    initialBoardDataSourceFromBoard(board)
  );
  const [cardExtraFields, setCardExtraFields] = useState<BoardCardExtraFieldsV1>(() =>
    board.cardExtraFields
      ? parseBoardCardExtraFields(board.cardExtraFields)
      : parseBoardCardExtraFields(board.configuration)
  );
  const initialColumns: ColumnLocal[] = useMemo(
    () =>
      board.columns
        .slice()
        .sort((a, b) => a.orderIndex - b.orderIndex)
        .map((c) => ({
          localKey: c.id,
          id: c.id,
          name: c.name,
          orderIndex: c.orderIndex,
          statusIds: c.statusMapping.slice(),
          wipLimit: c.wipLimit ?? null,
          color: c.color ?? null,
        })),
    [board.columns]
  );
  const [columns, setColumns] = useState<ColumnLocal[]>(initialColumns);
  const [saving, setSaving] = useState(false);
  const [activeDrag, setActiveDrag] = useState<{ statusId: string; label: string } | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const assignedStatusIds = useMemo(() => new Set(columns.flatMap((c) => c.statusIds)), [columns]);
  const poolStatuses = useMemo(
    () => workspaceStatuses.filter((s) => !assignedStatusIds.has(s.id)),
    [workspaceStatuses, assignedStatusIds]
  );

  const sortableIds = useMemo(() => columns.map((c) => sortableId(c)), [columns]);

  const moveStatus = useCallback((statusId: string, from: 'pool' | number, to: 'pool' | number) => {
    setColumns((prev) => {
      const next = prev.map((c) => ({ ...c, statusIds: [...c.statusIds] }));
      if (from !== 'pool') {
        const col = next[from];
        if (col) col.statusIds = col.statusIds.filter((id) => id !== statusId);
      }
      if (to !== 'pool') {
        const col = next[to];
        if (col && !col.statusIds.includes(statusId)) col.statusIds = [...col.statusIds, statusId];
      }
      return next;
    });
  }, []);

  const handleDragStart = (event: DragStartEvent) => {
    const parsed = parseStatusDragId(String(event.active.id));
    if (parsed) {
      const st = workspaceStatuses.find((s) => s.id === parsed.statusId);
      setActiveDrag({ statusId: parsed.statusId, label: st?.name || parsed.statusId });
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDrag(null);
    const { active, over } = event;
    if (!over) return;

    const parsed = parseStatusDragId(String(active.id));
    if (!parsed) {
      if (sortableIds.includes(String(active.id)) && sortableIds.includes(String(over.id))) {
        const oldIndex = sortableIds.indexOf(String(active.id));
        const newIndex = sortableIds.indexOf(String(over.id));
        if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
          setColumns((prev) => {
            const reordered = arrayMove(prev, oldIndex, newIndex);
            return reordered.map((c, i) => ({ ...c, orderIndex: i }));
          });
        }
      }
      return;
    }

    const overId = String(over.id);
    if (overId === 'drop-pool') {
      if (parsed.source !== 'pool') moveStatus(parsed.statusId, parsed.source, 'pool');
      return;
    }
    const colDrop = overId.match(/^drop-col-(\d+)$/);
    if (colDrop) {
      const targetIdx = parseInt(colDrop[1], 10);
      if (parsed.source === 'pool') moveStatus(parsed.statusId, 'pool', targetIdx);
      else if (parsed.source !== targetIdx) moveStatus(parsed.statusId, parsed.source, targetIdx);
    }
  };

  const addColumn = () => {
    const localKey =
      typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `tmp-${Date.now()}`;
    setColumns((prev) => [
      ...prev,
      {
        localKey,
        name: `Column ${prev.length + 1}`,
        orderIndex: prev.length,
        statusIds: [],
        wipLimit: null,
        color: '#64748b',
      },
    ]);
  };

  const deleteColumn = (idx: number) => {
    if (columns.length <= 1) return;
    setColumns((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      return next.map((c, i) => ({ ...c, orderIndex: i }));
    });
  };

  const updateColumn = (idx: number, patch: Partial<ColumnLocal>) => {
    setColumns((prev) => {
      const next = prev.slice();
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  };

  const handleSave = async () => {
    const dsErr = validateBoardDataSourceForSubmit(dataSource);
    if (dsErr) {
      showNotice({ variant: 'warning', message: dsErr });
      return;
    }
    setSaving(true);
    try {
      const token = getToken();
      const base = getRuntimeApiBase();

      await fetch(`${base}/api/boards/${board.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: boardName,
          configuration: {
            defaultAssigneeFilterCurrentUser: defaultAssigneeFilter,
            dataSource: boardDataSourcePayload(dataSource),
            cardExtraFields: boardCardExtraFieldsPayload(cardExtraFields),
          },
        }),
      });

      const originalById = new Map(board.columns.map((c) => [c.id, c]));
      const currentIds = new Set(columns.filter((c) => c.id).map((c) => c.id as string));
      const deletedIds = board.columns.map((c) => c.id).filter((id) => !currentIds.has(id));

      for (const colId of deletedIds) {
        await fetch(`${base}/api/boards/${board.id}/columns/${colId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
      }

      for (const col of columns) {
        if (!col.id) {
          const res = await fetch(`${base}/api/boards/${board.id}/columns`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              name: col.name,
              orderIndex: col.orderIndex,
              statusMapping: col.statusIds,
              wipLimit: col.wipLimit,
              color: col.color,
            }),
          });
          if (res.ok) {
            const created = await res.json();
            col.id = created.id;
            col.localKey = created.id;
          }
        } else {
          const original = originalById.get(col.id);
          await fetch(`${base}/api/boards/${board.id}/columns/${col.id}`, {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              name: col.name !== original?.name ? col.name : undefined,
              statusMapping: col.statusIds,
              wipLimit: col.wipLimit,
              orderIndex: col.orderIndex,
              color: col.color !== undefined ? col.color : undefined,
            }),
          });
        }
      }

      const persistedIds = columns.map((c) => c.id).filter(Boolean) as string[];
      if (persistedIds.length > 0) {
        await fetch(`${base}/api/boards/${board.id}/columns/reorder`, {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ columnIds: persistedIds }),
        });
      }

      onBoardUpdated();
    } catch (error) {
      console.error('Failed to update board settings:', error);
      showNotice({ variant: 'warning', message: 'Failed to update board settings' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 2000,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'var(--ng-surface-panel, #fff)',
          borderRadius: 12,
          maxWidth: 'min(1100px, 98vw)',
          width: '96%',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 20px 50px rgba(0,0,0,0.15)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid #EAECF0',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#111827' }}>Configure columns in board</h2>
            <p style={{ margin: '6px 0 0', fontSize: 13, color: '#667085' }}>
              Drag columns to reorder · Drag statuses onto a column · Use × on a status (or drop on pool) to unassign
            </p>
          </div>
          <ActionIconButton icon={X} title="Close" onClick={onClose} size={22} />
        </div>

        <div style={{ padding: '16px 24px', overflowY: 'auto', flex: 1 }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 24,
              marginBottom: 8,
              alignItems: 'flex-start',
            }}
          >
            <div style={{ flex: '1 1 280px', minWidth: 0, maxWidth: '100%' }}>
              <label style={{ display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 600, color: '#344054' }}>
                Board name
              </label>
              <input
                type="text"
                value={boardName}
                onChange={(e) => setBoardName(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  border: '1px solid #EAECF0',
                  borderRadius: 8,
                  fontSize: 14,
                  marginBottom: 16,
                }}
              />

              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <MatrixCheckbox
                  checked={defaultAssigneeFilter}
                  onChange={setDefaultAssigneeFilter}
                  aria-label="Default assignee filter: current user"
                  title="When enabled, sidebar links open this board filtered to activities assigned to you"
                />
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: '#111827' }}>
                    Default assignee filter (myself)
                  </div>
                  <div style={{ fontSize: 12, color: '#667085', marginTop: 4, lineHeight: 1.45 }}>
                    When enabled, opening this board from the workspace sidebar includes assigneeIds=currentUser in
                    the URL. Users can still clear the filter on the board.
                  </div>
                </div>
              </div>

              <BoardCardExtraFieldsPicker
                workspaceId={board.workspaceId}
                value={cardExtraFields}
                onChange={setCardExtraFields}
              />
            </div>

            <div style={{ flex: '1 1 280px', minWidth: 0, maxWidth: '100%' }}>
              <BoardDataSourceFields
                workspaceId={board.workspaceId}
                value={dataSource}
                onChange={setDataSource}
              />
            </div>
          </div>

          <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#111827', marginBottom: 8 }}>
                Available statuses{' '}
                <span style={{ fontWeight: 400, color: '#667085' }}>({poolStatuses.length})</span>
              </div>
              <PoolDropZone>
                {poolStatuses.map((s) => (
                  <DraggableStatusChip
                    key={s.id}
                    status={s}
                    dragId={statusDragId(s.id, 'pool')}
                    dragData={{ type: 'status' as const, statusId: s.id, source: 'pool' }}
                  />
                ))}
                {poolStatuses.length === 0 ? (
                  <span style={{ fontSize: 12, color: '#9CA3AF' }}>
                    All statuses assigned to columns — drop a status here to unassign
                  </span>
                ) : null}
              </PoolDropZone>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#111827' }}>
                Columns <span style={{ fontWeight: 400, color: '#667085' }}>({columns.length})</span>
              </div>
              <ActionButton text="Add column" icon={Plus} color="gray" onClick={addColumn} />
            </div>

            <SortableContext items={sortableIds} strategy={horizontalListSortingStrategy}>
              <div style={{ display: 'flex', gap: 16, overflowX: 'auto', paddingBottom: 12 }}>
                {columns.map((col, idx) => (
                  <SortableColumnCard
                    key={sortableId(col)}
                    col={col}
                    columnIndex={idx}
                    workspaceStatuses={workspaceStatuses}
                    onUpdate={updateColumn}
                    onDelete={deleteColumn}
                    onUnassignStatus={(statusId, fromIdx) => moveStatus(statusId, fromIdx, 'pool')}
                    canDelete={columns.length > 1}
                  />
                ))}
              </div>
            </SortableContext>

            <DragOverlay dropAnimation={null}>
              {activeDrag ? (
                <div
                  style={{
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: '1px solid #3B82F6',
                    background: 'var(--ng-surface-panel, #fff)',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                    fontSize: 13,
                    fontWeight: 500,
                  }}
                >
                  {activeDrag.label}
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        </div>

        <div
          style={{
            padding: '14px 24px',
            borderTop: '1px solid #EAECF0',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 10,
            background: '#F9FAFB',
            alignItems: 'center',
          }}
        >
          <ActionButton text="Cancel" color="gray" onClick={onClose} />
          <ActionButton
            text={saving ? 'Saving…' : 'Save'}
            color="black"
            enabled={Boolean(boardName) && !saving}
            onClick={handleSave}
          />
        </div>
      </div>
    </div>
  );
}
