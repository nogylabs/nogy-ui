import { useState, useMemo } from 'react';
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
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import ActionButton from '../../../../shared/components/ActionButton';
import ActionIconButton from '../../../../shared/components/ActionIconButton';
import DraggableStatusChip from '../../../../shared/components/DraggableStatusChip';
import { getToken } from '../../../../shared/lib/auth';

type BoardColumn = {
  id: string;
  name: string;
  orderIndex: number;
  statusMapping: string[];
  wipLimit?: number | null;
  maxLimit?: number | null;
  color?: string | null;
};

type ActivityStatus = {
  id: string;
  key: string;
  name: string;
  category: string;
  color?: string;
};

const COLOR_OPTIONS: { name: string; value: string }[] = [
  { name: 'Gray', value: '#64748b' },
  { name: 'Blue', value: '#3b82f6' },
  { name: 'Green', value: '#22c55e' },
  { name: 'Yellow', value: '#eab308' },
  { name: 'Orange', value: '#f97316' },
  { name: 'Red', value: '#ef4444' },
  { name: 'Purple', value: '#a855f7' },
  { name: 'Pink', value: '#ec4899' },
  { name: 'Indigo', value: '#6366f1' },
  { name: 'Cyan', value: '#06b6d4' },
];

function mChipId(statusId: string, zone: 'p' | 'c') {
  return zone === 'p' ? `mch:${statusId}:p` : `mch:${statusId}:c`;
}

function parseMChip(id: string): { statusId: string; zone: 'p' | 'c' } | null {
  const pool = id.match(/^mch:([^:]+):p$/);
  if (pool) return { statusId: pool[1], zone: 'p' };
  const col = id.match(/^mch:([^:]+):c$/);
  if (col) return { statusId: col[1], zone: 'c' };
  return null;
}

function DropZone({ id, label, chipRow }: { id: string; label: string; chipRow: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div style={{ marginBottom: 16 }}>
      <div
        ref={setNodeRef}
        style={{
          minHeight: 88,
          padding: 12,
          borderRadius: 8,
          border: `2px dashed ${isOver ? '#2563EB' : '#EAECF0'}`,
          background: isOver ? '#EFF6FF' : '#FAFAFA',
        }}
      >
        <div style={{ fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 8 }}>{label}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{chipRow}</div>
      </div>
    </div>
  );
}

export default function ColumnConfigModal({
  column,
  workspaceStatuses,
  boardId,
  onClose,
  onColumnUpdated,
}: {
  column: BoardColumn;
  workspaceStatuses: ActivityStatus[];
  boardId: string;
  onClose: () => void;
  onColumnUpdated: () => void;
}) {
  const [name, setName] = useState(column.name);
  const [selectedStatusIds, setSelectedStatusIds] = useState<string[]>(column.statusMapping);
  const [wipLimit, setWipLimit] = useState<number | null>(column.wipLimit || null);
  const [maxLimit, setMaxLimit] = useState<number | null>(column.maxLimit || null);
  const [color, setColor] = useState<string | null>(column.color ?? null);
  const [saving, setSaving] = useState(false);
  const [dragLabel, setDragLabel] = useState<string | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const byId = useMemo(() => new Map(workspaceStatuses.map((s) => [s.id, s])), [workspaceStatuses]);

  const assigned = useMemo(
    () => selectedStatusIds.map((id) => byId.get(id)).filter(Boolean) as ActivityStatus[],
    [selectedStatusIds, byId]
  );
  const pool = useMemo(
    () => workspaceStatuses.filter((s) => !selectedStatusIds.includes(s.id)),
    [workspaceStatuses, selectedStatusIds]
  );

  const handleDragStart = (e: DragStartEvent) => {
    const p = parseMChip(String(e.active.id));
    if (p) setDragLabel(byId.get(p.statusId)?.name || p.statusId);
  };

  const handleDragEnd = (e: DragEndEvent) => {
    setDragLabel(null);
    const { active, over } = e;
    if (!over) return;
    const parsed = parseMChip(String(active.id));
    if (!parsed) return;
    const overId = String(over.id);
    if (overId === 'col-drop' && parsed.zone === 'p') {
      setSelectedStatusIds((prev) => (prev.includes(parsed.statusId) ? prev : [...prev, parsed.statusId]));
    } else if (overId === 'pool-drop' && parsed.zone === 'c') {
      setSelectedStatusIds((prev) => prev.filter((id) => id !== parsed.statusId));
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const token = getToken();
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
      const response = await fetch(`${base}/api/boards/${boardId}/columns/${column.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name,
          statusMapping: selectedStatusIds,
          wipLimit: wipLimit || null,
          maxLimit: maxLimit || null,
          color: color ?? null,
        }),
      });

      if (response.ok) {
        onColumnUpdated();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to update column');
      }
    } catch (error) {
      console.error('Failed to update column:', error);
      alert('Failed to update column');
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
          background: '#fff',
          borderRadius: 12,
          padding: 24,
          maxWidth: 560,
          width: '92%',
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 20px 50px rgba(0,0,0,0.12)',
        }}
        onClick={(ev) => ev.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Configure column</h2>
          <ActionIconButton icon={X} title="Close" onClick={onClose} size={22} />
        </div>

        <label style={{ fontSize: 13, fontWeight: 600, color: '#344054' }}>Column name</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          style={{
            width: '100%',
            marginTop: 6,
            marginBottom: 16,
            padding: '10px 12px',
            border: '1px solid #EAECF0',
            borderRadius: 8,
            fontSize: 14,
          }}
        />

        <div style={{ marginBottom: 16 }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: '#344054' }}>Column color</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
            {COLOR_OPTIONS.map((c) => (
              <button
                key={c.value}
                type="button"
                title={c.name}
                onClick={() => setColor(c.value)}
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 6,
                  border: color === c.value ? '2px solid #111' : '1px solid #EAECF0',
                  background: c.value,
                  cursor: 'pointer',
                  padding: 0,
                }}
              />
            ))}
          </div>
        </div>

        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          <p style={{ fontSize: 12, color: '#667085', marginBottom: 10 }}>
            Drag statuses between pool and column (board-wide uniqueness is easiest from board settings).
          </p>
          <DropZone
            id="pool-drop"
            label="Available statuses"
            chipRow={
              <>
                {pool.map((s) => (
                  <DraggableStatusChip
                    key={s.id}
                    status={s}
                    dragId={mChipId(s.id, 'p')}
                    dragData={{ type: 'status', statusId: s.id, zone: 'p' }}
                    size="md"
                  />
                ))}
              </>
            }
          />
          <DropZone
            id="col-drop"
            label="Statuses in this column"
            chipRow={
              <>
                {assigned.map((s) => (
                  <DraggableStatusChip
                    key={s.id}
                    status={s}
                    dragId={mChipId(s.id, 'c')}
                    dragData={{ type: 'status', statusId: s.id, zone: 'c' }}
                    size="md"
                  />
                ))}
              </>
            }
          />

          <DragOverlay dropAnimation={null}>
            {dragLabel ? (
              <div
                style={{
                  padding: '8px 12px',
                  borderRadius: 8,
                  border: '1px solid #2563EB',
                  background: '#fff',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                  fontSize: 13,
                }}
              >
                {dragLabel}
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>

        <div style={{ display: 'flex', gap: 16, marginBottom: 20 }}>
          <div style={{ flex: 1 }}>
            <label style={{ fontSize: 13, fontWeight: 600 }}>WIP limit</label>
            <input
              type="number"
              min={0}
              value={wipLimit ?? ''}
              onChange={(e) => setWipLimit(e.target.value ? parseInt(e.target.value, 10) : null)}
              style={{ width: '100%', marginTop: 6, padding: '8px 10px', border: '1px solid #EAECF0', borderRadius: 8 }}
              placeholder="∞"
            />
          </div>
          <div style={{ flex: 1 }}>
            <label style={{ fontSize: 13, fontWeight: 600 }}>Max limit</label>
            <input
              type="number"
              min={0}
              value={maxLimit ?? ''}
              onChange={(e) => setMaxLimit(e.target.value ? parseInt(e.target.value, 10) : null)}
              style={{ width: '100%', marginTop: 6, padding: '8px 10px', border: '1px solid #EAECF0', borderRadius: 8 }}
              placeholder="∞"
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', alignItems: 'center' }}>
          <ActionButton text="Cancel" color="gray" onClick={onClose} />
          <ActionButton
            text={saving ? 'Saving…' : 'Save'}
            color="black"
            enabled={Boolean(name) && selectedStatusIds.length > 0 && !saving}
            onClick={handleSave}
          />
        </div>
      </div>
    </div>
  );
}
