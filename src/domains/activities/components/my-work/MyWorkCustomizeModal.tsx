import { useCallback, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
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
import { GripVertical, X } from 'lucide-react';
import ActionButton from '../../../../shared/components/ActionButton';
import ActionIconButton from '../../../../shared/components/ActionIconButton';
import DraggableStatusChip from '../../../../shared/components/DraggableStatusChip';
import FilterOptionMultiSelector from '../../../../shared/components/FilterOptionMultiSelector';
import { showToast } from '../../../../shared/components/toast';
import { useCancelOnEscape } from '../../../../shared/hooks/useCancelOnEscape';
import { KANBAN_COLUMN_COLOR_OPTIONS } from '../../../../shared/lib/kanbanColumnColors';
import type { KanbanCardFieldKey } from '../../../../shared/components/kanban';
import type { UiPreferencesV1 } from '../../../../shared/lib/uiPreferences';
import {
  DEFAULT_RECENTLY_COMPLETED_FILTER,
  MY_WORK_EXTRA_CARD_FIELD_OPTIONS,
  MY_WORK_COLUMN_KEYS,
  mergeMyWorkUiConfig,
  normalizeCardFieldKeys,
  type MyWorkColumnKey,
  type RecentlyCompletedFilter,
} from '../../lib/myWorkColumns';
import {
  type MyWorkQuadrantId,
  type QuadrantPrefs,
  type StatusCatalogEntry,
  mergeQuadrantsWithDefaults,
  resolveEffectiveStatusKeys,
} from '../../lib/myWorkQuadrants';

type StatusMeta = StatusCatalogEntry & { name: string };

type CustomizeSavePayload = {
  quadrants: Record<MyWorkQuadrantId, QuadrantPrefs>;
  columns: NonNullable<UiPreferencesV1['myWork']>['columns'];
};

type Props = {
  statuses: StatusMeta[];
  prefs: UiPreferencesV1;
  onClose: () => void;
  onSave: (payload: CustomizeSavePayload) => void | Promise<void>;
};

type ColumnLocal = {
  key: MyWorkColumnKey;
  label: string;
  color: string;
  statusKeys: string[];
};

const QUADRANT_COLUMN_KEYS: MyWorkQuadrantId[] = ['needsAttention', 'readyToStart', 'activeWork', 'waiting'];

const CARD_FIELDS_MAX = 3;

function sortableColId(key: MyWorkColumnKey): string {
  return `mw-col-${key}`;
}

function statusDragId(statusKey: string, source: 'pool' | MyWorkColumnKey): string {
  return source === 'pool' ? `mw-sch:${statusKey}:p` : `mw-sch:${statusKey}:c:${source}`;
}

function parseStatusDragId(
  id: string | undefined,
): { statusKey: string; source: 'pool' | MyWorkColumnKey } | null {
  if (!id || !id.startsWith('mw-sch:')) return null;
  const pool = id.match(/^mw-sch:([^:]+):p$/);
  if (pool) return { statusKey: pool[1], source: 'pool' };
  const col = id.match(/^mw-sch:([^:]+):c:(.+)$/);
  if (col && MY_WORK_COLUMN_KEYS.includes(col[2] as MyWorkColumnKey)) {
    return { statusKey: col[1], source: col[2] as MyWorkColumnKey };
  }
  return null;
}

function statusByKey(statuses: StatusMeta[], key: string): StatusMeta | undefined {
  return statuses.find((s) => s.key === key);
}

function buildInitialColumns(statuses: StatusMeta[], prefs: UiPreferencesV1): ColumnLocal[] {
  const merged = mergeMyWorkUiConfig(prefs);
  const catalog: StatusCatalogEntry[] = statuses.map((s) => ({ key: s.key, category: s.category }));
  const quadrants = mergeQuadrantsWithDefaults(prefs.myWork?.quadrants);
  const assigned = new Map<MyWorkColumnKey, string[]>();
  for (const k of MY_WORK_COLUMN_KEYS) assigned.set(k, []);

  const claimed = new Set<string>();
  for (const qId of QUADRANT_COLUMN_KEYS) {
    const effective = resolveEffectiveStatusKeys(quadrants[qId], catalog);
    const list = assigned.get(qId)!;
    for (const key of effective) {
      if (!claimed.has(key)) {
        claimed.add(key);
        list.push(key);
      }
    }
  }
  for (const s of statuses) {
    if (claimed.has(s.key)) continue;
    if (s.category === 'DONE') {
      assigned.get('recentlyCompleted')!.push(s.key);
      claimed.add(s.key);
    }
  }

  return merged.order.map((key) => ({
    key,
    label: merged.columnLabels[key],
    color: merged.columnColors[key],
    statusKeys: assigned.get(key) ?? [],
  }));
}

function ColumnStatusesDropArea({
  columnKey,
  children,
}: {
  columnKey: MyWorkColumnKey;
  children: ReactNode;
}) {
  const id = `drop-col-${columnKey}`;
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
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-start', minHeight: 36 }}>
        {children}
      </div>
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

function SortableMyWorkColumnCard({
  col,
  statuses,
  onUpdate,
  onUnassignStatus,
}: {
  col: ColumnLocal;
  statuses: StatusMeta[];
  onUpdate: (key: MyWorkColumnKey, patch: Partial<ColumnLocal>) => void;
  onUnassignStatus: (statusKey: string, fromKey: MyWorkColumnKey) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: sortableColId(col.key),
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
  const assigned = col.statusKeys
    .map((k) => statusByKey(statuses, k))
    .filter(Boolean) as StatusMeta[];

  return (
    <div ref={setNodeRef} style={style}>
      <div
        style={{
          borderTop: `4px solid ${borderColor}`,
          background: 'linear-gradient(180deg, #f9fafb 0%, #fff 100%)',
          padding: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start' }}>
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
        </div>
        <input
          type="text"
          value={col.label}
          onChange={(e) => onUpdate(col.key, { label: e.target.value })}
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
        <div style={{ marginTop: 10 }}>
          <span style={{ fontSize: 11, color: '#667085', display: 'block', marginBottom: 6 }}>Column color</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {KANBAN_COLUMN_COLOR_OPTIONS.map((c) => (
              <button
                key={c.value}
                type="button"
                title={c.name}
                onClick={() => onUpdate(col.key, { color: c.value })}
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
        <ColumnStatusesDropArea columnKey={col.key}>
          {assigned.map((s) => (
            <DraggableStatusChip
              key={s.key}
              status={{ id: s.key, name: s.name, category: s.category }}
              dragId={statusDragId(s.key, col.key)}
              dragData={{ type: 'status' as const, statusKey: s.key, source: col.key }}
              onUnassign={() => onUnassignStatus(s.key, col.key)}
            />
          ))}
        </ColumnStatusesDropArea>
      </div>
    </div>
  );
}

export default function MyWorkCustomizeModal({ statuses, prefs, onClose, onSave }: Props) {
  useCancelOnEscape(true, onClose);

  const [columns, setColumns] = useState<ColumnLocal[]>(() => buildInitialColumns(statuses, prefs));
  const [cardFieldKeys, setCardFieldKeys] = useState<KanbanCardFieldKey[]>(() =>
    normalizeCardFieldKeys(prefs.myWork?.columns?.cardFieldKeys),
  );
  const [visibility] = useState<Record<string, boolean>>(() => {
    const merged = mergeMyWorkUiConfig(prefs);
    return { ...merged.visibility };
  });
  const [rcFilter] = useState<RecentlyCompletedFilter>(
    prefs.myWork?.columns?.recentlyCompletedFilter ?? DEFAULT_RECENTLY_COMPLETED_FILTER,
  );
  const [saving, setSaving] = useState(false);
  const [activeDrag, setActiveDrag] = useState<{ statusKey: string; label: string } | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const cardFieldOptions = useMemo(
    () => MY_WORK_EXTRA_CARD_FIELD_OPTIONS.map((o) => ({ id: o.key, label: o.label })),
    [],
  );

  const assignedStatusKeys = useMemo(() => new Set(columns.flatMap((c) => c.statusKeys)), [columns]);
  const poolStatuses = useMemo(
    () => statuses.filter((s) => !assignedStatusKeys.has(s.key)),
    [statuses, assignedStatusKeys],
  );

  const sortableIds = useMemo(() => columns.map((c) => sortableColId(c.key)), [columns]);

  const canAssignToColumn = useCallback(
    (statusKey: string, columnKey: MyWorkColumnKey): boolean => {
      const st = statusByKey(statuses, statusKey);
      if (!st) return false;
      if (columnKey === 'waiting' && st.category === 'BLOCKED') {
        showToast({ variant: 'yellow', message: 'Blocked statuses cannot be assigned to Waiting.' });
        return false;
      }
      if (columnKey === 'recentlyCompleted' && st.category !== 'DONE') {
        showToast({ variant: 'yellow', message: 'Only Done-category statuses belong in Recently Completed.' });
        return false;
      }
      return true;
    },
    [statuses],
  );

  const moveStatus = useCallback(
    (statusKey: string, from: 'pool' | MyWorkColumnKey, to: 'pool' | MyWorkColumnKey) => {
      if (from === to) return;
      if (to !== 'pool' && !canAssignToColumn(statusKey, to)) return;

      setColumns((prev) => {
        const next = prev.map((c) => ({ ...c, statusKeys: [...c.statusKeys] }));
        if (from !== 'pool') {
          const col = next.find((c) => c.key === from);
          if (col) col.statusKeys = col.statusKeys.filter((k) => k !== statusKey);
        }
        if (to !== 'pool') {
          const col = next.find((c) => c.key === to);
          if (col && !col.statusKeys.includes(statusKey)) col.statusKeys = [...col.statusKeys, statusKey];
        }
        return next;
      });
    },
    [canAssignToColumn],
  );

  const handleDragStart = (event: DragStartEvent) => {
    const parsed = parseStatusDragId(String(event.active.id));
    if (parsed) {
      const st = statusByKey(statuses, parsed.statusKey);
      setActiveDrag({ statusKey: parsed.statusKey, label: st?.name || parsed.statusKey });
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
          setColumns((prev) => arrayMove(prev, oldIndex, newIndex));
        }
      }
      return;
    }

    const overId = String(over.id);
    if (overId === 'drop-pool') {
      if (parsed.source !== 'pool') moveStatus(parsed.statusKey, parsed.source, 'pool');
      return;
    }
    const colDrop = overId.match(/^drop-col-(.+)$/);
    if (colDrop) {
      const targetKey = colDrop[1] as MyWorkColumnKey;
      if (!MY_WORK_COLUMN_KEYS.includes(targetKey)) return;
      if (parsed.source === 'pool') moveStatus(parsed.statusKey, 'pool', targetKey);
      else if (parsed.source !== targetKey) moveStatus(parsed.statusKey, parsed.source, targetKey);
    }
  };

  const updateColumn = (key: MyWorkColumnKey, patch: Partial<ColumnLocal>) => {
    setColumns((prev) => prev.map((c) => (c.key === key ? { ...c, ...patch } : c)));
  };

  const buildSavePayload = (): CustomizeSavePayload => {
    const quadrants = {} as Record<MyWorkQuadrantId, QuadrantPrefs>;
    for (const qId of QUADRANT_COLUMN_KEYS) {
      const col = columns.find((c) => c.key === qId);
      quadrants[qId] = { statusKeys: col?.statusKeys ?? [] };
    }

    const labels: NonNullable<NonNullable<UiPreferencesV1['myWork']>['columns']>['labels'] = {};
    const colors: NonNullable<NonNullable<UiPreferencesV1['myWork']>['columns']>['colors'] = {};
    for (const col of columns) {
      labels[col.key] = col.label;
      colors[col.key] = col.color;
    }

    return {
      quadrants,
      columns: {
        order: columns.map((c) => c.key),
        visibility,
        cardFieldKeys: normalizeCardFieldKeys(cardFieldKeys),
        recentlyCompletedFilter: rcFilter,
        labels,
        colors,
      },
    };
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
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#111827' }}>Customize My Work</h2>
            <p style={{ margin: '6px 0 0', fontSize: 13, color: '#667085' }}>
              Drag columns to reorder · Drag statuses onto a column · Use × on a status (or drop on pool) to unassign
            </p>
          </div>
          <ActionIconButton icon={X} title="Close" onClick={onClose} size={22} />
        </div>

        <div style={{ padding: '16px 24px', overflowY: 'auto', flex: 1 }}>
          <div style={{ flex: '1 1 280px', minWidth: 0, maxWidth: 480, marginBottom: 16 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#111827' }}>Extra card fields</div>
            <div style={{ fontSize: 12, color: '#667085', marginTop: 4, marginBottom: 10, lineHeight: 1.45 }}>
              Key, summary, status, priority, and due date always show on every card. Optionally add up to{' '}
              {CARD_FIELDS_MAX} extra fields (workspace, assignee, reporter, updated).
            </div>
            <FilterOptionMultiSelector
              options={cardFieldOptions}
              value={cardFieldKeys}
              onChange={(ids) => setCardFieldKeys(ids as KanbanCardFieldKey[])}
              placeholder="Select fields…"
              searchPlaceholder="Search fields by name"
              aria-label="Card fields"
              maxSelected={CARD_FIELDS_MAX}
              maxResults={80}
            />
            {cardFieldKeys.length > 0 ? (
              <div style={{ marginTop: 8, fontSize: 11, color: '#98A2B3' }}>
                {cardFieldKeys.length}/{CARD_FIELDS_MAX} selected
              </div>
            ) : null}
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
                    key={s.key}
                    status={{ id: s.key, name: s.name, category: s.category }}
                    dragId={statusDragId(s.key, 'pool')}
                    dragData={{ type: 'status' as const, statusKey: s.key, source: 'pool' }}
                  />
                ))}
                {poolStatuses.length === 0 ? (
                  <span style={{ fontSize: 12, color: '#9CA3AF' }}>
                    All statuses assigned to columns — drop a status here to unassign
                  </span>
                ) : null}
              </PoolDropZone>
            </div>

            <div style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#111827' }}>
                Columns <span style={{ fontWeight: 400, color: '#667085' }}>({columns.length})</span>
              </div>
            </div>

            <SortableContext items={sortableIds} strategy={horizontalListSortingStrategy}>
              <div style={{ display: 'flex', gap: 16, overflowX: 'auto', paddingBottom: 12 }}>
                {columns.map((col) => (
                  <SortableMyWorkColumnCard
                    key={col.key}
                    col={col}
                    statuses={statuses}
                    onUpdate={updateColumn}
                    onUnassignStatus={(statusKey, fromKey) => moveStatus(statusKey, fromKey, 'pool')}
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
            enabled={!saving}
            onClick={async () => {
              try {
                setSaving(true);
                await onSave(buildSavePayload());
              } finally {
                setSaving(false);
              }
            }}
          />
        </div>
      </div>
    </div>
  );
}
