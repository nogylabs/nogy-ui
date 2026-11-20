import { useEffect, useMemo, useState } from 'react';
import ModalShell from '../../../identity/components/account/ModalShell';
import ResponsiveSheet from '../../../../shared/components/ResponsiveSheet';
import UserSelector, { type UserSelectorOption } from '../../../../shared/components/UserSelector';
import { createWorklogs } from '../../api/activity-time-api';
import DateRangeMonthPicker from './DateRangeMonthPicker';
import { formatMinutes, formatWorkDateLabel, parseDurationToMinutes } from './format-minutes';
import LogTimeActivityPicker, { type LogTimeActivitySelection } from './LogTimeActivityPicker';

type Props = {
  open: boolean;
  onClose: () => void;
  activityId: string;
  activityKey: string;
  activityName: string;
  workspaceId?: string;
  users: UserSelectorOption[];
  canChooseAuthor: boolean;
  currentUserId: string;
  onSaved: (activityId: string) => void;
  activityLocked?: boolean;
  /** dialog = centered ModalShell; sheet = mobile bottom ResponsiveSheet. */
  presentation?: 'dialog' | 'sheet';
  initialFrom?: string | null;
  initialTo?: string | null;
  initialValues?: Record<string, string>;
  initialStartMinute?: number | null;
  loggedByDate?: Record<string, number>;
};

function eachDay(from: string, to: string): string[] {
  const out: string[] = [];
  const cur = new Date(`${from}T00:00:00.000Z`);
  const end = new Date(`${to}T00:00:00.000Z`);
  while (cur <= end) {
    out.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

export default function LogTimeModal({
  open,
  onClose,
  activityId,
  activityKey,
  activityName,
  workspaceId,
  users,
  canChooseAuthor,
  currentUserId,
  onSaved,
  activityLocked = true,
  presentation = 'dialog',
  initialFrom,
  initialTo,
  initialValues,
  initialStartMinute,
  loggedByDate,
}: Props) {
  const [authorId, setAuthorId] = useState(currentUserId);
  const [activity, setActivity] = useState<LogTimeActivitySelection | null>(null);
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [includeNonWorking, setIncludeNonWorking] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [startTimes, setStartTimes] = useState<Record<string, string>>({});
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const defaultHm = formatHm(now);
    setAuthorId(currentUserId);
    setFrom(initialFrom ?? today);
    setTo(initialTo ?? initialFrom ?? today);
    setValues(initialValues ?? {});
    setDescription('');
    setError(null);
    setActivity(
      activityId
        ? {
            id: activityId,
            key: activityKey,
            summary: activityName,
            workspaceId: workspaceId || '',
          }
        : null,
    );
    // Seed start times after from/to settle via days effect below; stash default for first paint
    const seedDay = initialFrom ?? today;
    const seedHm =
      initialStartMinute != null && Number.isFinite(initialStartMinute)
        ? minuteToHm(initialStartMinute)
        : defaultHm;
    setStartTimes({ [seedDay]: seedHm });
  }, [
    open,
    currentUserId,
    activityId,
    activityKey,
    activityName,
    workspaceId,
    initialFrom,
    initialTo,
    initialValues,
    initialStartMinute,
  ]);

  const days = useMemo(() => {
    if (!from) return [];
    const all = eachDay(from, to || from);
    if (includeNonWorking) return all;
    return all.filter((d) => {
      const dow = new Date(`${d}T00:00:00.000Z`).getUTCDay();
      return dow !== 0 && dow !== 6;
    });
  }, [from, to, includeNonWorking]);

  useEffect(() => {
    if (!open || days.length === 0) return;
    const fallback =
      initialStartMinute != null && Number.isFinite(initialStartMinute)
        ? minuteToHm(initialStartMinute)
        : formatHm(new Date());
    setStartTimes((cur) => {
      const next = { ...cur };
      let changed = false;
      for (const d of days) {
        if (!next[d]) {
          next[d] = fallback;
          changed = true;
        }
      }
      return changed ? next : cur;
    });
  }, [open, days, initialStartMinute]);

  const total = days.reduce((sum, d) => sum + parseDurationToMinutes(values[d] || ''), 0);
  const invalid = days.some((d) => parseDurationToMinutes(values[d] || '') > 1440);
  const dateRangeLabel =
    from == null
      ? 'Select date range'
      : to && to !== from
        ? `${formatWorkDateLabel(from)} – ${formatWorkDateLabel(to)}`
        : formatWorkDateLabel(from);

  const targetActivityId = activityLocked ? activityId : activity?.id;
  const hasActivity = Boolean(targetActivityId);

  if (!open) return null;

  const submit = async () => {
    if (!total || invalid || saving || !targetActivityId) return;
    setSaving(true);
    setError(null);
    try {
      await createWorklogs(targetActivityId, {
        authorUserId: authorId,
        description: description || undefined,
        days: days
          .map((d) => {
            const minutes = parseDurationToMinutes(values[d] || '');
            const startMinute = hmToMinute(startTimes[d] || formatHm(new Date()));
            return { workDate: d, minutes, startMinute };
          })
          .filter((d) => d.minutes > 0),
      });
      onSaved(targetActivityId);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to log time');
    } finally {
      setSaving(false);
    }
  };

  const footer = (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: 8 }}>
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
          disabled={!total || invalid || saving || !hasActivity}
          style={primaryBtn}
        >
          {saving ? 'Saving…' : 'Log Time'}
        </button>
      </div>
    </div>
  );

  const isSheet = presentation === 'sheet';
  const dayHeadStyle = isSheet ? rowHeadSheet : rowHead;
  const dayBodyStyle = isSheet ? rowBodySheet : rowBody;
  const dayInputStyle = isSheet ? inputStyleSheet : inputStyle;

  const body = (
      <div style={isSheet ? sheetPanelStyle : dialogBodyStyle}>
        {!activityLocked ? (
          <div>
            <label style={fieldLabel}>Activity</label>
            <LogTimeActivityPicker
              value={activity}
              onChange={setActivity}
              placeholder="Search and select an activity…"
            />
          </div>
        ) : (
          <p style={{ margin: 0, fontSize: 12, color: '#667085' }}>
            {activityKey} — {activityName}
          </p>
        )}

        <div>
          <label style={fieldLabel}>Author</label>
          <UserSelector
            users={users}
            value={authorId}
            onChange={(v) => setAuthorId(typeof v === 'string' ? v : currentUserId)}
            placeholder="Select author"
            allowClear={false}
            disabled={!canChooseAuthor}
          />
        </div>
        <div>
          <label style={fieldLabel}>Date range</label>
          <button type="button" style={rangeBtn} onClick={() => setPickerOpen((v) => !v)}>
            {dateRangeLabel}
          </button>
          {pickerOpen && (
            <div style={{ marginTop: 8 }}>
              <DateRangeMonthPicker
                from={from}
                to={to}
                onChange={(r) => {
                  setFrom(r.from);
                  setTo(r.to);
                  setPickerOpen(false);
                  if (!initialValues) setValues({});
                }}
              />
            </div>
          )}
        </div>
        {days.length > 0 ? (
          <div style={{ border: '1px solid #EAECF0', borderRadius: 8, overflow: 'hidden' }}>
            <div style={dayHeadStyle}>
              <span>Date</span>
              {!isSheet ? <span style={{ textAlign: 'center' }}>Logged</span> : null}
              <span style={{ textAlign: 'center' }}>Time</span>
              <span>Spent</span>
            </div>
            {days.map((d) => {
              const mins = parseDurationToMinutes(values[d] || '');
              const logged = loggedByDate?.[d] ?? 0;
              return (
                <div key={d} style={dayBodyStyle}>
                  <div style={{ display: 'flex', alignItems: 'center', minHeight: isSheet ? 36 : undefined }}>
                    <div style={{ fontSize: 13, fontWeight: 500 }}>{formatWorkDateLabel(d)}</div>
                  </div>
                  {!isSheet ? (
                    <div style={{ textAlign: 'center', fontSize: 12, color: '#667085', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {logged ? formatMinutes(logged) : '—'}
                    </div>
                  ) : null}
                  <div style={isSheet ? timeCellWrapSheet : { display: 'flex', alignItems: 'center' }}>
                    <input
                      type="time"
                      step={60}
                      value={startTimes[d] || formatHm(new Date())}
                      onChange={(e) => setStartTimes((cur) => ({ ...cur, [d]: e.target.value }))}
                      style={isSheet ? { ...dayInputStyle, minWidth: 0, maxWidth: '100%', display: 'block' } : dayInputStyle}
                      aria-label={`Start time for ${formatWorkDateLabel(d)}`}
                    />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                    <input
                      value={values[d] || ''}
                      placeholder="—"
                      onChange={(e) => setValues((cur) => ({ ...cur, [d]: e.target.value }))}
                      style={{
                        ...dayInputStyle,
                        borderColor: mins > 1440 ? '#F04438' : '#D0D5DD',
                      }}
                    />
                    {mins > 1440 && <p style={{ margin: '4px 0 0', fontSize: 10, color: '#B42318' }}>Maximum 24h per day</p>}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p style={{ margin: 0, fontSize: 12, color: '#667085' }}>Select a date range to enter time.</p>
        )}
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12 }}>
          <input type="checkbox" checked={includeNonWorking} onChange={(e) => setIncludeNonWorking(e.target.checked)} />
          Include non-working days
        </label>
        <div>
          <label style={fieldLabel}>Description (optional)</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} style={textarea} rows={3} />
        </div>
        {error && <p style={{ margin: 0, color: '#B42318', fontSize: 12 }}>{error}</p>}
      </div>
  );

  if (presentation === 'sheet') {
    return (
      <ResponsiveSheet open={open} title="Log Time" onClose={onClose} placement="bottom" footer={footer} maxHeight="94vh">
        {body}
      </ResponsiveSheet>
    );
  }

  return (
    <ModalShell title="Log Time" onClose={onClose} footer={footer}>
      {body}
    </ModalShell>
  );
}

/** Match MobileActivityQuickCommentSheet panel padding. */
const sheetPanelStyle: React.CSSProperties = {
  display: 'grid',
  gap: 12,
  padding: '8px 16px 16px',
  boxSizing: 'border-box',
  width: '100%',
  maxWidth: '100%',
  overflowX: 'hidden',
};
/** iOS Safari: native time input overflows grid cell / sheet right padding. */
const timeCellWrapSheet: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  minWidth: 0,
  maxWidth: '100%',
  overflow: 'hidden',
  boxSizing: 'border-box',
};
const dialogBodyStyle: React.CSSProperties = { display: 'grid', gap: 12 };
const fieldLabel: React.CSSProperties = { display: 'block', fontSize: 12, fontWeight: 500, marginBottom: 6 };
const rangeBtn: React.CSSProperties = {
  width: '100%',
  textAlign: 'left',
  border: '1px solid #D0D5DD',
  borderRadius: 8,
  padding: '8px 10px',
  background: '#fff',
  cursor: 'pointer',
  fontSize: 13,
};
const rowHead: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1.2fr) repeat(3, minmax(72px, 1fr))',
  gap: 8,
  padding: '8px 12px',
  background: '#F9FAFB',
  fontSize: 10,
  fontWeight: 600,
  textTransform: 'uppercase',
  color: '#667085',
  alignItems: 'center',
};
const rowBody: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1.2fr) repeat(3, minmax(72px, 1fr))',
  gap: 8,
  padding: '10px 12px',
  borderTop: '1px solid #EAECF0',
  alignItems: 'center',
};
/** Mobile: Date | Time | Spent (no Logged). */
const rowHeadSheet: React.CSSProperties = {
  ...rowHead,
  gridTemplateColumns: 'minmax(0, 1.1fr) minmax(88px, 1fr) minmax(72px, 1fr)',
  padding: '8px 10px',
};
const rowBodySheet: React.CSSProperties = {
  ...rowBody,
  gridTemplateColumns: 'minmax(0, 1.1fr) minmax(88px, 1fr) minmax(72px, 1fr)',
  padding: '10px',
};

function formatHm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function minuteToHm(minute: number): string {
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
const inputStyle: React.CSSProperties = {
  width: '100%',
  border: '1px solid #D0D5DD',
  borderRadius: 6,
  padding: '6px 8px',
  fontSize: 12,
  boxSizing: 'border-box',
};
/** Matched height so native time + spent text sit on one baseline. */
const inputStyleSheet: React.CSSProperties = {
  ...inputStyle,
  height: 36,
  padding: '6px 8px',
  fontSize: 16,
  lineHeight: '22px',
};
const textarea: React.CSSProperties = {
  width: '100%',
  border: '1px solid #D0D5DD',
  borderRadius: 8,
  padding: 8,
  fontSize: 13,
  resize: 'vertical',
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