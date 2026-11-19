import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import ModalShell from '../../../identity/components/account/ModalShell';
import {
  createWorklogs,
  deleteWorklog,
  updateWorklog,
  type MyTimeEntrySlice,
} from '../../api/activity-time-api';
import { formatMinutes, formatWorkDateLabel, parseDurationToMinutes } from './format-minutes';

type DraftRow = {
  localId: string;
  entryId: string | null;
  version: number | null;
  startHm: string;
  spentDraft: string;
  description: string | null;
  removed?: boolean;
};

type Props = {
  open: boolean;
  onClose: () => void;
  activityId: string;
  activityKey: string;
  activityName: string;
  workDate: string;
  entries: MyTimeEntrySlice[];
  onSaved: () => void;
};

function minuteToHm(minute: number | null | undefined): string {
  if (minute == null || !Number.isFinite(minute)) return '09:00';
  const m = Math.max(0, Math.min(23 * 60 + 59, Math.floor(minute)));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function hmToMinute(hm: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hm.trim());
  if (!match) return 0;
  const h = Number(match[1]);
  const min = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(min) || h < 0 || h > 23 || min < 0 || min > 59) return 0;
  return h * 60 + min;
}

function toDraft(entries: MyTimeEntrySlice[]): DraftRow[] {
  if (!entries.length) {
    return [
      {
        localId: `new-${Date.now()}`,
        entryId: null,
        version: null,
        startHm: '09:00',
        spentDraft: '',
        description: null,
      },
    ];
  }
  return entries.map((e) => ({
    localId: e.id,
    entryId: e.id,
    version: e.version,
    startHm: minuteToHm(e.startMinute),
    spentDraft: formatMinutes(e.minutes),
    description: e.description,
  }));
}

export default function DayWorklogsModal({
  open,
  onClose,
  activityId,
  activityKey,
  activityName,
  workDate,
  entries,
  onSaved,
}: Props) {
  const [rows, setRows] = useState<DraftRow[]>([]);
  const [sumAll, setSumAll] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setRows(toDraft(entries));
    setSumAll(false);
    setError(null);
  }, [open, entries, workDate]);

  const visibleRows = useMemo(() => rows.filter((r) => !r.removed), [rows]);
  const canSumAll = visibleRows.length > 1;

  const total = visibleRows.reduce((sum, r) => sum + parseDurationToMinutes(r.spentDraft || ''), 0);
  const invalid = visibleRows.some((r) => {
    const m = parseDurationToMinutes(r.spentDraft || '');
    return m <= 0 || m > 1440;
  });

  const applySumAll = (checked: boolean) => {
    if (!checked || !canSumAll) {
      setSumAll(false);
      return;
    }
    setSumAll(true);
    setRows((cur) => {
      const alive = cur.filter((r) => !r.removed);
      if (alive.length <= 1) return cur;
      const sorted = [...alive].sort((a, b) => hmToMinute(a.startHm) - hmToMinute(b.startHm));
      const survivor = sorted[0];
      const minutes = alive.reduce((s, r) => s + parseDurationToMinutes(r.spentDraft || ''), 0);
      const desc =
        alive.map((r) => r.description?.trim()).find(Boolean) ||
        alive
          .map((r) => r.description?.trim())
          .filter(Boolean)
          .join(' · ') ||
        null;
      return cur.map((r) => {
        if (r.localId === survivor.localId) {
          return {
            ...r,
            startHm: survivor.startHm,
            spentDraft: formatMinutes(minutes),
            description: desc,
            removed: false,
          };
        }
        if (alive.some((a) => a.localId === r.localId)) {
          return { ...r, removed: true };
        }
        return r;
      });
    });
  };

  const submit = async () => {
    if (invalid || saving || visibleRows.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      const removed = rows.filter((r) => r.removed && r.entryId && r.version != null);
      for (const r of removed) {
        await deleteWorklog(activityId, r.entryId!, r.version!);
      }

      for (const r of visibleRows) {
        const minutes = parseDurationToMinutes(r.spentDraft || '');
        const startMinute = hmToMinute(r.startHm);
        if (r.entryId && r.version != null) {
          await updateWorklog(activityId, r.entryId, {
            minutes,
            startMinute,
            description: r.description,
            version: r.version,
          });
        } else if (minutes > 0) {
          await createWorklogs(activityId, {
            days: [{ workDate, minutes, startMinute }],
            description: r.description || undefined,
          });
        }
      }

      onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save worklogs');
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <ModalShell
      title="Edit day time"
      onClose={onClose}
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
          <span style={{ fontSize: 13 }}>
            Total <b>{formatMinutes(total)}</b>
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={onClose} style={ghostBtn}>
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void submit()}
              disabled={invalid || saving || visibleRows.length === 0}
              style={primaryBtn}
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      }
    >
      <div style={{ display: 'grid', gap: 12 }}>
        <p style={{ margin: 0, fontSize: 12, color: '#667085' }}>
          {activityKey} — {activityName}
        </p>
        <div>
          <label style={fieldLabel}>Date</label>
          <div style={lockedDateStyle}>{formatWorkDateLabel(workDate)}</div>
        </div>

        <div style={{ border: '1px solid #EAECF0', borderRadius: 8, overflow: 'hidden' }}>
          <div style={rowHead}>
            <span style={{ textAlign: 'center' }}>Time</span>
            <span>Spent</span>
            <span style={{ textAlign: 'center' }} />
          </div>
          {visibleRows.map((r) => {
            const mins = parseDurationToMinutes(r.spentDraft || '');
            return (
              <div key={r.localId} style={rowBody}>
                <div>
                  <input
                    type="time"
                    step={60}
                    value={r.startHm}
                    onChange={(e) => {
                      const v = e.target.value;
                      setRows((cur) => cur.map((x) => (x.localId === r.localId ? { ...x, startHm: v } : x)));
                      setSumAll(false);
                    }}
                    style={inputStyle}
                    aria-label="Start time"
                  />
                </div>
                <div>
                  <input
                    value={r.spentDraft}
                    placeholder="—"
                    onChange={(e) => {
                      const v = e.target.value;
                      setRows((cur) => cur.map((x) => (x.localId === r.localId ? { ...x, spentDraft: v } : x)));
                      setSumAll(false);
                    }}
                    style={{
                      ...inputStyle,
                      borderColor: mins <= 0 || mins > 1440 ? '#F04438' : '#D0D5DD',
                    }}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <button
                    type="button"
                    title="Delete"
                    aria-label="Delete row"
                    style={iconBtn}
                    onClick={() => {
                      setRows((cur) => {
                        const next = cur.map((x) =>
                          x.localId === r.localId
                            ? x.entryId
                              ? { ...x, removed: true }
                              : { ...x, removed: true }
                            : x,
                        );
                        const still = next.filter((x) => !x.removed);
                        if (still.length === 0) {
                          return [
                            ...next.filter((x) => x.removed && x.entryId),
                            {
                              localId: `new-${Date.now()}`,
                              entryId: null,
                              version: null,
                              startHm: '09:00',
                              spentDraft: '',
                              description: null,
                            },
                          ];
                        }
                        return next;
                      });
                      setSumAll(false);
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
          <div style={{ padding: '8px 12px', borderTop: '1px solid #EAECF0' }}>
            <button
              type="button"
              style={addRowBtn}
              onClick={() => {
                setRows((cur) => [
                  ...cur,
                  {
                    localId: `new-${Date.now()}`,
                    entryId: null,
                    version: null,
                    startHm: formatHm(new Date()),
                    spentDraft: '',
                    description: null,
                  },
                ]);
                setSumAll(false);
              }}
            >
              <Plus size={14} /> Add entry
            </button>
          </div>
        </div>

        <label
          style={{
            display: 'flex',
            gap: 8,
            alignItems: 'center',
            fontSize: 12,
            opacity: canSumAll ? 1 : 0.5,
            cursor: canSumAll ? 'pointer' : 'not-allowed',
          }}
        >
          <input
            type="checkbox"
            checked={sumAll && canSumAll}
            disabled={!canSumAll}
            onChange={(e) => applySumAll(e.target.checked)}
          />
          Sum all in one
        </label>

        {error && <p style={{ margin: 0, color: '#B42318', fontSize: 12 }}>{error}</p>}
      </div>
    </ModalShell>
  );
}

function formatHm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const fieldLabel: React.CSSProperties = { display: 'block', fontSize: 12, fontWeight: 500, marginBottom: 6 };
const lockedDateStyle: React.CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 8,
  padding: '8px 10px',
  background: '#F9FAFB',
  fontSize: 13,
  color: '#344054',
};
const rowHead: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(88px, 1fr) minmax(88px, 1.2fr) 40px',
  gap: 8,
  padding: '8px 12px',
  background: '#F9FAFB',
  fontSize: 10,
  fontWeight: 600,
  textTransform: 'uppercase',
  color: '#667085',
};
const rowBody: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(88px, 1fr) minmax(88px, 1.2fr) 40px',
  gap: 8,
  padding: '10px 12px',
  borderTop: '1px solid #EAECF0',
  alignItems: 'center',
};
const inputStyle: React.CSSProperties = {
  width: '100%',
  border: '1px solid #D0D5DD',
  borderRadius: 6,
  padding: '6px 8px',
  fontSize: 12,
};
const iconBtn: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  color: '#667085',
  display: 'inline-flex',
  padding: 4,
};
const addRowBtn: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  color: '#344054',
  fontSize: 12,
  fontWeight: 500,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: 0,
};
const ghostBtn: React.CSSProperties = {
  border: '1px solid #D0D5DD',
  background: '#fff',
  borderRadius: 8,
  padding: '8px 12px',
  cursor: 'pointer',
};
const primaryBtn: React.CSSProperties = {
  border: 'none',
  background: 'var(--ng-primary, #111827)',
  color: 'var(--ng-primary-fg, #fff)',
  borderRadius: 8,
  padding: '8px 12px',
  cursor: 'pointer',
};
