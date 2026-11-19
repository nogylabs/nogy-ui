import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import ActionButton from '../../../shared/components/ActionButton';
import StatusTagSelector, { type StatusTagOption } from '../../../shared/components/StatusTagSelector';
import { showToast } from '../../../shared/components/toast';

export type ChangeStatusActivity = {
  id: string;
  summary: string;
  activityType?: { id?: string; key: string; name: string } | null;
  currentStatus?: { id?: string; key: string; name: string; category?: string } | null;
};

type ValidStatus = StatusTagOption & { id: string };

type TypeGroup = {
  typeKey: string;
  typeName: string;
  activityIds: string[];
  statuses: ValidStatus[];
};

type Props = {
  activities: ChangeStatusActivity[];
  onCancel?: () => void;
  onChanged: () => void | Promise<void>;
  cancelLabel?: string;
  /** Fired when any status menu opens/closes so the host modal can grow (NGDEV-372-P7). */
  onStatusMenuOpenChange?: (open: boolean) => void;
};

function apiBase(): string {
  return (window as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
}

function intersectStatuses(lists: ValidStatus[][]): ValidStatus[] {
  if (lists.length === 0) return [];
  const [first, ...rest] = lists;
  return first.filter((s) => rest.every((list) => list.some((x) => x.id === s.id)));
}

export default function ActivityChangeStatusPanel({
  activities,
  onCancel,
  onChanged,
  cancelLabel = 'Cancel',
  onStatusMenuOpenChange,
}: Props) {
  const [groups, setGroups] = useState<TypeGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  /** typeKey → selected status key */
  const [picked, setPicked] = useState<Record<string, string | null>>({});
  /** Count of open status menus — modal grows while > 0 (NGDEV-372-P7). */
  const [openStatusMenus, setOpenStatusMenus] = useState(0);

  const activityIds = useMemo(() => activities.map((a) => a.id), [activities]);

  useEffect(() => {
    let cancelled = false;
    const token = localStorage.getItem('token');
    setLoading(true);
    void (async () => {
      try {
        const rows = await Promise.all(
          activityIds.map(async (id) => {
            const activity = activities.find((a) => a.id === id);
            const res = await fetch(`${apiBase()}/api/activities/${id}/valid-transitions`, {
              headers: token ? { Authorization: `Bearer ${token}` } : undefined,
              credentials: 'include',
            });
            const data = res.ok ? await res.json() : null;
            const statuses: ValidStatus[] = Array.isArray(data?.validStatuses)
              ? data.validStatuses.map(
                  (s: {
                    id: string;
                    key: string;
                    name: string;
                    category: string;
                    color?: string | null;
                  }) => ({
                    id: s.id,
                    key: s.key,
                    name: s.name,
                    category: s.category,
                    color: s.color,
                  }),
                )
              : [];
            return {
              id,
              typeKey: activity?.activityType?.key || 'UNKNOWN',
              typeName: activity?.activityType?.name || activity?.activityType?.key || 'Unknown type',
              statuses,
            };
          }),
        );
        if (cancelled) return;
        const byType = new Map<string, { typeName: string; activityIds: string[]; lists: ValidStatus[][] }>();
        for (const row of rows) {
          const cur = byType.get(row.typeKey) || {
            typeName: row.typeName,
            activityIds: [],
            lists: [],
          };
          cur.activityIds.push(row.id);
          cur.lists.push(row.statuses);
          byType.set(row.typeKey, cur);
        }
        const nextGroups: TypeGroup[] = Array.from(byType.entries()).map(([typeKey, value]) => ({
          typeKey,
          typeName: value.typeName,
          activityIds: value.activityIds,
          statuses: intersectStatuses(value.lists),
        }));
        setGroups(nextGroups);
        setPicked(Object.fromEntries(nextGroups.map((g) => [g.typeKey, null])));
      } catch {
        if (!cancelled) {
          setGroups([]);
          setPicked({});
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activityIds, activities]);

  const canSubmit =
    !busy &&
    !loading &&
    groups.length > 0 &&
    groups.every((g) => Boolean(picked[g.typeKey]) && g.statuses.length > 0);

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    const token = localStorage.getItem('token');
    let ok = 0;
    let failed = 0;
    try {
      for (const group of groups) {
        const statusKey = picked[group.typeKey];
        const status = group.statuses.find((s) => s.key === statusKey);
        if (!status) {
          failed += group.activityIds.length;
          continue;
        }
        for (const id of group.activityIds) {
          try {
            const { withDoneTimeGate } = await import('../lib/done-time-confirm-bus');
            const committed = await withDoneTimeGate({
              activityId: id,
              category: status.category,
              apply: async () => {
                const res = await fetch(`${apiBase()}/api/activities/${id}/move-to-status`, {
                  method: 'PATCH',
                  headers: {
                    Authorization: token ? `Bearer ${token}` : '',
                    'Content-Type': 'application/json',
                  },
                  credentials: 'include',
                  body: JSON.stringify({ statusId: status.id }),
                });
                if (!res.ok) throw new Error('move failed');
              },
            });
            if (committed) ok += 1;
            else failed += 1;
          } catch {
            failed += 1;
          }
        }
      }
      if (ok > 0 && failed === 0) {
        showToast({
          variant: 'green',
          message: ok === 1 ? 'Status updated' : `Updated status on ${ok} activities`,
        });
      } else if (ok > 0) {
        showToast({
          variant: 'yellow',
          message: `Updated ${ok}, failed ${failed}`,
        });
      } else {
        showToast({ variant: 'red', message: 'Could not change status' });
      }
      if (ok > 0) await onChanged();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={panelStyle}>
      {loading ? <div style={hintStyle}>Loading transitions…</div> : null}
      {!loading && groups.length === 0 ? (
        <div style={hintStyle}>No activities selected.</div>
      ) : null}
      {!loading
        ? groups.map((group, index) => (
            <div key={group.typeKey}>
              {index > 0 ? <div style={separatorStyle} role="separator" /> : null}
              <div style={fieldStyle}>
                <div style={labelStyle}>Type</div>
                <div style={readonlyStyle} aria-readonly="true">
                  {group.typeName}
                  <span style={countStyle}>
                    {group.activityIds.length} selected
                  </span>
                </div>
              </div>
              <div style={fieldStyle}>
                <div style={labelStyle}>Status</div>
                {group.statuses.length === 0 ? (
                  <div style={hintStyle}>No valid transitions for this type selection.</div>
                ) : (
                  <StatusTagSelector
                    statuses={group.statuses}
                    value={picked[group.typeKey] ?? null}
                    onChange={(key) => setPicked((prev) => ({ ...prev, [group.typeKey]: key }))}
                    placeholder="Select status"
                    allowClear
                    disabled={busy}
                    menuLayout="inline"
                    visibleMenuRows={6}
                    onOpenChange={(open) => {
                      setOpenStatusMenus((n) => {
                        const next = Math.max(0, n + (open ? 1 : -1));
                        onStatusMenuOpenChange?.(next > 0);
                        return next;
                      });
                    }}
                  />
                )}
              </div>
            </div>
          ))
        : null}

      <div style={actionsStyle}>
        {onCancel ? (
          <ActionButton text={cancelLabel} color="gray" enabled={!busy} onClick={onCancel} />
        ) : null}
        <ActionButton
          text={busy ? 'Changing…' : 'Change status'}
          color="black"
          enabled={canSubmit}
          onClick={() => void submit()}
        />
      </div>
    </div>
  );
}

const panelStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 14,
};

const fieldStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
};

const labelStyle: CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: '#344054',
};

const readonlyStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  minHeight: 40,
  padding: '8px 12px',
  borderRadius: 8,
  border: '1px solid #EAECF0',
  background: '#F9FAFB',
  color: '#101828',
  fontSize: 14,
  fontWeight: 600,
};

const countStyle: CSSProperties = {
  fontSize: 12,
  fontWeight: 500,
  color: '#667085',
};

const hintStyle: CSSProperties = {
  fontSize: 13,
  color: '#667085',
};

const separatorStyle: CSSProperties = {
  height: 1,
  background: '#EAECF0',
  margin: '4px 0 2px',
};

const actionsStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'flex-end',
  gap: 8,
  marginTop: 4,
};
