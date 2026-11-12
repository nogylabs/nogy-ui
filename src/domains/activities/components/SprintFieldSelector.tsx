import { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, X } from 'lucide-react';

export type SprintFieldMembership = {
  sprintId: string;
  sprintName: string;
  sprintStatus: string;
  boardId: string;
  boardName: string;
  locked: boolean;
};

export type SprintFieldAddable = {
  sprintId: string;
  sprintName: string;
  sprintStatus: string;
  boardId: string;
  boardName: string;
};

export type SprintFieldValue = {
  hasScrumBoard: boolean;
  memberships: SprintFieldMembership[];
  addableSprints: SprintFieldAddable[];
};

export type SprintFieldChangePayload = {
  addSprintIds: string[];
  removeSprintIds: string[];
};

type Props = {
  value: SprintFieldValue | null | undefined;
  disabled?: boolean;
  onChange: (payload: SprintFieldChangePayload) => void;
};

function emptyValue(): SprintFieldValue {
  return { hasScrumBoard: false, memberships: [], addableSprints: [] };
}

export default function SprintFieldSelector({ value, disabled = false, onChange }: Props) {
  const ctx = value && typeof value === 'object' && 'memberships' in value ? value : emptyValue();
  const initialIds = useMemo(
    () => new Set(ctx.memberships.map((m) => m.sprintId)),
    [ctx.memberships],
  );
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set(initialIds));
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const membershipKey = ctx.memberships.map((m) => m.sprintId).join(',');
  useEffect(() => {
    setSelectedIds(new Set(ctx.memberships.map((m) => m.sprintId)));
  }, [membershipKey]);

  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [open]);

  const lockedById = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const m of ctx.memberships) map.set(m.sprintId, m.locked);
    return map;
  }, [ctx.memberships]);

  const labelById = useMemo(() => {
    const map = new Map<string, { name: string; boardName: string; status: string }>();
    for (const m of ctx.memberships) {
      map.set(m.sprintId, { name: m.sprintName, boardName: m.boardName, status: m.sprintStatus });
    }
    for (const s of ctx.addableSprints) {
      if (!map.has(s.sprintId)) {
        map.set(s.sprintId, { name: s.sprintName, boardName: s.boardName, status: s.sprintStatus });
      }
    }
    return map;
  }, [ctx.memberships, ctx.addableSprints]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = ctx.addableSprints.filter((s) => !selectedIds.has(s.sprintId));
    if (!q) return pool.slice(0, 20);
    return pool
      .filter(
        (s) =>
          s.sprintName.toLowerCase().includes(q) ||
          s.boardName.toLowerCase().includes(q),
      )
      .slice(0, 20);
  }, [ctx.addableSprints, query, selectedIds]);

  const emitChange = (next: Set<string>) => {
    const addSprintIds: string[] = [];
    const removeSprintIds: string[] = [];
    for (const id of next) {
      if (!initialIds.has(id)) addSprintIds.push(id);
    }
    for (const id of initialIds) {
      if (!next.has(id) && !lockedById.get(id)) removeSprintIds.push(id);
    }
    if (addSprintIds.length === 0 && removeSprintIds.length === 0) return;
    onChange({ addSprintIds, removeSprintIds });
  };

  const addSprint = (sprintId: string) => {
    if (disabled || selectedIds.has(sprintId)) return;
    const next = new Set(selectedIds);
    next.add(sprintId);
    setSelectedIds(next);
    setQuery('');
    setOpen(false);
    emitChange(next);
  };

  const removeSprint = (sprintId: string) => {
    if (disabled || lockedById.get(sprintId)) return;
    const next = new Set(selectedIds);
    next.delete(sprintId);
    setSelectedIds(next);
    emitChange(next);
  };

  if (!ctx.hasScrumBoard) {
    return (
      <div style={{ fontSize: 13, color: '#667085', padding: '8px 0' }}>
        No Scrum board in this workspace. Create a Scrum board to assign sprints.
      </div>
    );
  }

  const chips = [...selectedIds].map((id) => {
    const meta = labelById.get(id);
    const locked = lockedById.get(id) ?? false;
    return (
      <span
        key={id}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: '4px 8px',
          borderRadius: 999,
          background: locked ? '#F2F4F7' : '#EFF8FF',
          color: '#344054',
          fontSize: 12,
          fontWeight: 500,
        }}
      >
        {locked ? <Lock size={12} color="#667085" /> : null}
        <span>
          {meta?.name ?? id}
          {meta?.boardName ? ` · ${meta.boardName}` : ''}
        </span>
        {!locked && !disabled ? (
          <button
            type="button"
            onClick={() => removeSprint(id)}
            style={{
              border: 'none',
              background: 'transparent',
              padding: 0,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
            }}
            aria-label={`Remove ${meta?.name ?? 'sprint'}`}
          >
            <X size={14} color="#667085" />
          </button>
        ) : null}
      </span>
    );
  });

  return (
    <div ref={rootRef} style={{ width: '100%' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
        {chips.length > 0 ? chips : <span style={{ fontSize: 13, color: '#98A2B3' }}>No sprints</span>}
      </div>
      {!disabled && (
        <div style={{ position: 'relative' }}>
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            placeholder="Search sprints to add…"
            style={{
              width: '100%',
              minHeight: 38,
              padding: '8px 10px',
              border: '1px solid #EAECF0',
              borderRadius: 8,
              fontSize: 13,
              outline: 'none',
            }}
          />
          {open && suggestions.length > 0 && (
            <div
              style={{
                position: 'absolute',
                top: 'calc(100% + 4px)',
                left: 0,
                right: 0,
                background: 'var(--ng-surface-panel, #fff)',
                border: '1px solid #EAECF0',
                borderRadius: 8,
                boxShadow: '0 8px 20px rgba(0,0,0,0.08)',
                zIndex: 50,
                maxHeight: 220,
                overflowY: 'auto',
              }}
            >
              {suggestions.map((s) => (
                <button
                  key={s.sprintId}
                  type="button"
                  onClick={() => addSprint(s.sprintId)}
                  style={{
                    width: '100%',
                    border: 'none',
                    background: 'var(--ng-surface-panel, #fff)',
                    padding: '10px 12px',
                    textAlign: 'left',
                    cursor: 'pointer',
                    fontSize: 13,
                    color: '#344054',
                  }}
                >
                  <div style={{ fontWeight: 500 }}>{s.sprintName}</div>
                  <div style={{ fontSize: 11, color: '#667085' }}>
                    {s.boardName} · {s.sprintStatus}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
