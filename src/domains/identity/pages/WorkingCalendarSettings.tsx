import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Clock3, Edit, Plus, Trash2 } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import { getCurrentUser } from '../../../shared/lib/auth';
import { showConfirm } from '../../../shared/components/notice';
import { showToast } from '../../../shared/components/toast';
import {
  cardBodyStyle,
  cardHeaderStyle,
  cardShellStyle,
  cardSubtitleStyle,
  cardTitleStyle,
} from '../components/settings/settingsCardStyles';
import {
  settingsCellStyle,
  settingsCreateBtnStyle,
  settingsHeaderCellStyle,
  settingsHeaderRowStyle,
  settingsRowStyle,
  settingsTableContainerStyle,
  settingsTableStyle,
} from '../../../shared/components/settings/settingsTableStyles';
import {
  createHoliday,
  deleteHoliday,
  fetchWorkingCalendar,
  saveWorkingCalendarConfig,
  updateHoliday,
  type HolidayDto,
  type WorkingCalendarDto,
} from '../api/working-calendar-api';

const DAY_OPTIONS = [
  { label: 'Sun', value: 0 },
  { label: 'Mon', value: 1 },
  { label: 'Tue', value: 2 },
  { label: 'Wed', value: 3 },
  { label: 'Thu', value: 4 },
  { label: 'Fri', value: 5 },
  { label: 'Sat', value: 6 },
];

type Draft = {
  workingDays: number[];
  dailyHoursMinutes: number;
  workStartTime: string;
  workEndTime: string;
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 12,
  fontWeight: 600,
  color: '#344054',
  marginBottom: 6,
};

const fieldInputStyle: React.CSSProperties = {
  height: 36,
  border: '1px solid #D0D5DD',
  borderRadius: 8,
  padding: '0 10px',
  fontSize: 13,
  color: '#101828',
  background: '#fff',
};

const sectionHeaderBarStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: 12,
  padding: '16px 16px 14px',
  borderBottom: '1px solid var(--ng-border, #EAECF0)',
};

const sectionTitleRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
};

const footerBarStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'flex-end',
  gap: 8,
  padding: '12px 16px',
  borderTop: '1px solid var(--ng-border, #EAECF0)',
  background: 'var(--ng-surface-muted, #F9FAFB)',
};

const previewBoxStyle: React.CSSProperties = {
  margin: '0 16px 16px',
  padding: 14,
  borderRadius: 8,
  border: '1px solid var(--ng-border, #EAECF0)',
  background: 'var(--ng-surface-muted, #F9FAFB)',
};

function formatHolidayDate(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(y, m - 1, d),
  );
}

function workingDaySummary(days: number[]): string {
  const weekdays = [1, 2, 3, 4, 5];
  if (days.length === 5 && weekdays.every((d) => days.includes(d))) return 'Monday–Friday';
  return DAY_OPTIONS.filter((d) => days.includes(d.value))
    .map((d) => d.label)
    .join(', ');
}

function yearsFromHolidays(holidays: HolidayDto[]): string[] {
  const years = new Set<string>();
  for (const h of holidays) {
    years.add(h.startDate.slice(0, 4));
    if (h.endDate) {
      const startY = Number(h.startDate.slice(0, 4));
      const endY = Number(h.endDate.slice(0, 4));
      for (let y = startY; y <= endY; y += 1) years.add(String(y));
    }
  }
  return [...years].sort();
}

export default function WorkingCalendarSettings() {
  const currentUser = getCurrentUser();
  const readOnly = currentUser?.globalRole === 'ADMIN';
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [server, setServer] = useState<WorkingCalendarDto | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [yearFilter, setYearFilter] = useState('all');
  const [holidayModal, setHolidayModal] = useState(false);
  const [editing, setEditing] = useState<HolidayDto | null>(null);
  const [hName, setHName] = useState('');
  const [hStart, setHStart] = useState('');
  const [hEnd, setHEnd] = useState('');
  const [hRange, setHRange] = useState(false);
  const [hYearly, setHYearly] = useState(false);
  const [hError, setHError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchWorkingCalendar();
      setServer(data);
      setDraft({
        workingDays: [...data.workingDays],
        dailyHoursMinutes: data.dailyHoursMinutes,
        workStartTime: data.workStartTime,
        workEndTime: data.workEndTime,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const availableYears = useMemo(() => yearsFromHolidays(server?.holidays ?? []), [server]);

  useEffect(() => {
    if (yearFilter === 'all') return;
    if (!availableYears.includes(yearFilter)) {
      setYearFilter(availableYears.length ? availableYears[availableYears.length - 1] : 'all');
    }
  }, [availableYears, yearFilter]);

  const dirty = useMemo(() => {
    if (!server || !draft) return false;
    return (
      JSON.stringify([...server.workingDays].sort()) !== JSON.stringify([...draft.workingDays].sort()) ||
      server.dailyHoursMinutes !== draft.dailyHoursMinutes ||
      server.workStartTime !== draft.workStartTime ||
      server.workEndTime !== draft.workEndTime
    );
  }, [server, draft]);

  const weeklyHours = draft ? (draft.workingDays.length * draft.dailyHoursMinutes) / 60 : 0;

  const displayHolidays = useMemo(() => {
    const holidays = server?.holidays ?? [];
    if (yearFilter === 'all') return holidays;
    return holidays.filter((h) => {
      if (h.repeatYearly) return true;
      if (h.startDate.startsWith(yearFilter)) return true;
      if (h.endDate?.startsWith(yearFilter)) return true;
      if (h.endDate) {
        const startY = Number(h.startDate.slice(0, 4));
        const endY = Number(h.endDate.slice(0, 4));
        const y = Number(yearFilter);
        return y >= startY && y <= endY;
      }
      return false;
    });
  }, [server, yearFilter]);

  const toggleDay = (day: number) => {
    if (readOnly || !draft) return;
    setDraft({
      ...draft,
      workingDays: draft.workingDays.includes(day)
        ? draft.workingDays.filter((d) => d !== day)
        : [...draft.workingDays, day].sort((a, b) => a - b),
    });
  };

  const saveConfig = async () => {
    if (!draft || readOnly) return;
    setSaving(true);
    setError('');
    try {
      const data = await saveWorkingCalendarConfig(draft);
      setServer(data);
      setDraft({
        workingDays: [...data.workingDays],
        dailyHoursMinutes: data.dailyHoursMinutes,
        workStartTime: data.workStartTime,
        workEndTime: data.workEndTime,
      });
      showToast({ variant: 'green', message: 'Working calendar saved' });
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Save failed';
      setError(msg);
      showToast({ variant: 'red', message: msg });
    } finally {
      setSaving(false);
    }
  };

  const openHoliday = (h?: HolidayDto) => {
    setEditing(h || null);
    setHName(h?.name || '');
    setHStart(h?.startDate || '');
    setHEnd(h?.endDate || '');
    setHRange(Boolean(h?.endDate));
    setHYearly(Boolean(h?.repeatYearly));
    setHError('');
    setHolidayModal(true);
  };

  const persistHoliday = async () => {
    if (readOnly) return;
    if (!hName.trim() || !hStart) {
      setHError('Name and start date are required');
      return;
    }
    if (hRange && !editing && (!hEnd || hEnd < hStart)) {
      setHError('End date must be on or after start date');
      return;
    }
    setSaving(true);
    setHError('');
    try {
      const body = {
        startDate: hStart,
        endDate: !editing && hRange && hEnd && hEnd !== hStart ? hEnd : null,
        name: hName.trim(),
        repeatYearly: !hRange && hYearly,
      };
      const data = editing
        ? await updateHoliday(editing.id, {
            startDate: hStart,
            endDate: null,
            name: hName.trim(),
            repeatYearly: hYearly,
          })
        : await createHoliday(body);
      setServer(data);
      setHolidayModal(false);
      showToast({
        variant: 'green',
        message: editing ? 'Non-working day updated' : 'Non-working day added',
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed';
      setHError(msg);
      showToast({ variant: 'red', message: msg });
    } finally {
      setSaving(false);
    }
  };

  const removeHoliday = async (id: string) => {
    if (readOnly) return;
    const ok = await showConfirm({
      variant: 'danger',
      title: 'Delete non-working day?',
      message: 'This removes the holiday from the working calendar.',
    });
    if (!ok) return;
    setSaving(true);
    try {
      const data = await deleteHoliday(id);
      setServer(data);
      showToast({ variant: 'green', message: 'Non-working day deleted', icon: { name: 'Trash2' } });
    } catch (e) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Delete failed' });
    } finally {
      setSaving(false);
    }
  };

  if (loading || !draft || !server) {
    return <div style={{ padding: 20, color: '#667085' }}>Loading working calendar…</div>;
  }

  const yearSelectDisabled = availableYears.length === 0;

  return (
    <div>
      <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>Working Calendar</h2>
      <p style={{ margin: '0 0 24px', fontSize: 13, color: '#667085', maxWidth: 720, lineHeight: 1.5 }}>
        Instance working days, hours, and non-working dates. Timezone is managed in System settings.
      </p>

      {error ? <div style={{ marginBottom: 12, color: '#B42318', fontSize: 13 }}>{error}</div> : null}
      {readOnly ? (
        <div
          style={{
            marginBottom: 16,
            padding: 12,
            background: '#F9FAFB',
            border: '1px solid #EAECF0',
            borderRadius: 8,
            fontSize: 13,
            color: '#475467',
          }}
        >
          You have read-only access. Only System Admins can change the working calendar.
        </div>
      ) : null}

      {/* Working hours */}
      <div style={cardShellStyle}>
        <div style={{ ...cardHeaderStyle, padding: 0 }}>
          <div style={sectionHeaderBarStyle}>
            <div>
              <div style={sectionTitleRowStyle}>
                <Clock3 size={16} color="var(--ng-primary, #111827)" />
                <div style={{ ...cardTitleStyle, marginBottom: 0, fontSize: 14 }}>Working hours</div>
              </div>
              <div style={{ ...cardSubtitleStyle, marginTop: 6 }}>
                Global defaults used to calculate automatic time suggestions across NoGira.
              </div>
            </div>
          </div>
        </div>
        <div style={cardBodyStyle}>
          <div
            style={{
              display: 'grid',
              gap: 24,
              gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
              alignItems: 'start',
            }}
          >
            {/* Column 1 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
              <div style={{ display: 'grid', gap: 16, gridTemplateColumns: '1fr 1fr' }}>
                <div>
                  <label style={labelStyle}>Weekly working hours</label>
                  <div
                    style={{
                      ...fieldInputStyle,
                      display: 'flex',
                      alignItems: 'center',
                      width: '100%',
                      boxSizing: 'border-box',
                      background: '#F9FAFB',
                      fontWeight: 600,
                    }}
                  >
                    {weeklyHours} hours
                  </div>
                  <p style={{ margin: '6px 0 0', fontSize: 11, color: '#667085', lineHeight: 1.4 }}>
                    {draft.workingDays.length} days × {draft.dailyHoursMinutes / 60}h = {weeklyHours}h/week.
                  </p>
                </div>
                <div>
                  <label style={labelStyle}>Daily working hours</label>
                  <input
                    type="number"
                    min={0.25}
                    max={24}
                    step={0.25}
                    disabled={readOnly}
                    style={{ ...fieldInputStyle, width: '100%', boxSizing: 'border-box' }}
                    value={draft.dailyHoursMinutes / 60}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        dailyHoursMinutes: Math.round(Number(e.target.value) * 60),
                      })
                    }
                  />
                </div>
              </div>
              <div>
                <label style={labelStyle}>Working days</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {DAY_OPTIONS.map((d) => {
                    const on = draft.workingDays.includes(d.value);
                    return (
                      <button
                        key={d.value}
                        type="button"
                        disabled={readOnly}
                        onClick={() => toggleDay(d.value)}
                        style={{
                          minWidth: 44,
                          height: 36,
                          borderRadius: 8,
                          border: on
                            ? '1px solid var(--ng-primary, #111827)'
                            : '1px solid var(--ng-border, #D0D5DD)',
                          background: on ? 'var(--ng-primary, #111827)' : '#fff',
                          color: on ? 'var(--ng-primary-fg, #fff)' : '#667085',
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: readOnly ? 'default' : 'pointer',
                        }}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Column 2 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
              <div>
                <label style={labelStyle}>Working hours</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12, color: '#667085' }}>Start</span>
                  <input
                    type="time"
                    disabled={readOnly}
                    style={{ ...fieldInputStyle, width: 128 }}
                    value={draft.workStartTime}
                    onChange={(e) => setDraft({ ...draft, workStartTime: e.target.value })}
                  />
                  <span style={{ color: '#98A2B3' }}>–</span>
                  <span style={{ fontSize: 12, color: '#667085' }}>End</span>
                  <input
                    type="time"
                    disabled={readOnly}
                    style={{ ...fieldInputStyle, width: 128 }}
                    value={draft.workEndTime}
                    onChange={(e) => setDraft({ ...draft, workEndTime: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label style={labelStyle}>System timezone</label>
                <div
                  style={{
                    ...fieldInputStyle,
                    display: 'flex',
                    alignItems: 'center',
                    width: '100%',
                    maxWidth: 320,
                    boxSizing: 'border-box',
                    background: '#F9FAFB',
                  }}
                >
                  {server.timezone}
                </div>
                <Link
                  to="/settings/system"
                  style={{
                    display: 'inline-block',
                    marginTop: 6,
                    fontSize: 12,
                    fontWeight: 500,
                    color: 'var(--ng-primary, #026AA2)',
                  }}
                >
                  Change in System Settings →
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div style={previewBoxStyle}>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#344054', marginBottom: 10 }}>Working schedule preview</div>
          <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))' }}>
            {[
              { label: 'Working days', value: workingDaySummary(draft.workingDays) },
              { label: 'Working window', value: `${draft.workStartTime}–${draft.workEndTime}` },
              { label: 'Daily hours', value: `${draft.dailyHoursMinutes / 60}h` },
              { label: 'Weekly total', value: `${weeklyHours}h` },
              { label: 'Non-working dates', value: String(server.holidays.length) },
            ].map((item) => (
              <div key={item.label}>
                <div style={{ fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#667085' }}>
                  {item.label}
                </div>
                <div style={{ marginTop: 4, fontSize: 13, fontWeight: 500, color: '#101828' }}>{item.value}</div>
              </div>
            ))}
          </div>
        </div>

        {!readOnly ? (
          <div style={footerBarStyle}>
            <ActionButton
              text="Cancel"
              color="gray"
              enabled={dirty && !saving}
              onClick={() =>
                setDraft({
                  workingDays: [...server.workingDays],
                  dailyHoursMinutes: server.dailyHoursMinutes,
                  workStartTime: server.workStartTime,
                  workEndTime: server.workEndTime,
                })
              }
            />
            <ActionButton
              text={saving ? 'Saving…' : dirty ? 'Save changes' : 'Saved'}
              color="black"
              enabled={dirty && !saving}
              onClick={() => void saveConfig()}
            />
          </div>
        ) : null}
      </div>

      {/* Non-working days */}
      <div style={cardShellStyle}>
        <div style={{ ...cardHeaderStyle, padding: 0 }}>
          <div style={sectionHeaderBarStyle}>
            <div>
              <div style={sectionTitleRowStyle}>
                <CalendarDays size={16} color="var(--ng-primary, #111827)" />
                <div style={{ ...cardTitleStyle, marginBottom: 0, fontSize: 14 }}>Non-working days</div>
              </div>
              <div style={{ ...cardSubtitleStyle, marginTop: 6 }}>
                Manage holidays and other dates excluded from automatic working-time calculations.
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
              <select
                value={yearSelectDisabled ? 'all' : yearFilter}
                disabled={yearSelectDisabled}
                onChange={(e) => setYearFilter(e.target.value)}
                style={{
                  ...fieldInputStyle,
                  height: 34,
                  opacity: yearSelectDisabled ? 0.55 : 1,
                  cursor: yearSelectDisabled ? 'not-allowed' : 'pointer',
                }}
                title={yearSelectDisabled ? 'No non-working days configured yet' : undefined}
              >
                <option value="all">All years</option>
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              {!readOnly ? (
                <button type="button" style={settingsCreateBtnStyle} disabled={saving} onClick={() => openHoliday()}>
                  <Plus size={16} />
                  Add non-working day
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <div style={{ ...cardBodyStyle, paddingTop: 12 }}>
          {displayHolidays.length === 0 ? (
            <div style={{ padding: '32px 12px', textAlign: 'center', color: '#667085' }}>
              <CalendarDays size={24} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
              <div style={{ fontSize: 14, fontWeight: 500, color: '#344054' }}>
                No non-working days for {yearFilter === 'all' ? 'the current configuration' : yearFilter}
              </div>
              <div style={{ fontSize: 12, marginTop: 4 }}>Add holidays or choose another year.</div>
              {!readOnly ? (
                <button
                  type="button"
                  style={{ ...settingsCreateBtnStyle, margin: '16px auto 0' }}
                  onClick={() => openHoliday()}
                >
                  <Plus size={16} />
                  Add non-working day
                </button>
              ) : null}
            </div>
          ) : (
            <div style={{ ...settingsTableContainerStyle, marginTop: 0 }}>
              <table style={settingsTableStyle}>
                <thead>
                  <tr style={settingsHeaderRowStyle}>
                    <th style={settingsHeaderCellStyle}>Date</th>
                    <th style={settingsHeaderCellStyle}>Name</th>
                    {!readOnly ? (
                      <th style={{ ...settingsHeaderCellStyle, textAlign: 'right' }}>Actions</th>
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {displayHolidays.map((h) => (
                    <tr key={h.id} style={settingsRowStyle}>
                      <td style={settingsCellStyle}>
                        <div style={{ fontWeight: 500, color: '#111827' }}>
                          {formatHolidayDate(h.startDate)}
                          {h.endDate ? ` – ${formatHolidayDate(h.endDate)}` : ''}
                        </div>
                        {h.repeatYearly ? (
                          <div style={{ fontSize: 11, color: '#667085', marginTop: 2 }}>Repeats yearly</div>
                        ) : null}
                      </td>
                      <td style={settingsCellStyle}>{h.name}</td>
                      {!readOnly ? (
                        <td style={{ ...settingsCellStyle, textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                            <ActionIconButton icon={Edit} title="Edit" onClick={() => openHoliday(h)} />
                            <ActionIconButton
                              icon={Trash2}
                              title="Delete"
                              color="#B42318"
                              onClick={() => void removeHoliday(h.id)}
                            />
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {holidayModal ? (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(16,24,40,0.45)',
            display: 'grid',
            placeItems: 'center',
            zIndex: 50,
            padding: 16,
          }}
        >
          <div style={{ background: '#fff', borderRadius: 12, padding: 20, width: '100%', maxWidth: 420 }}>
            <h3 style={{ margin: '0 0 16px', fontSize: 16 }}>
              {editing ? 'Edit non-working day' : 'Add non-working day'}
            </h3>
            {hError ? <div style={{ color: '#B42318', fontSize: 13, marginBottom: 8 }}>{hError}</div> : null}
            {!editing ? (
              <div
                style={{
                  display: 'flex',
                  gap: 4,
                  padding: 4,
                  marginBottom: 14,
                  border: '1px solid #EAECF0',
                  borderRadius: 8,
                }}
              >
                {(
                  [
                    { key: 'single', label: 'Single day' },
                    { key: 'range', label: 'Date range' },
                  ] as const
                ).map((mode) => {
                  const active = mode.key === 'range' ? hRange : !hRange;
                  return (
                    <button
                      key={mode.key}
                      type="button"
                      onClick={() => {
                        setHRange(mode.key === 'range');
                        if (mode.key === 'range') setHYearly(false);
                      }}
                      style={{
                        flex: 1,
                        height: 32,
                        borderRadius: 6,
                        border: 'none',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: 'pointer',
                        background: active ? 'var(--ng-primary, #111827)' : 'transparent',
                        color: active ? 'var(--ng-primary-fg, #fff)' : '#667085',
                      }}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            ) : null}
            <label style={labelStyle}>Name</label>
            <input
              style={{ ...fieldInputStyle, width: '100%', marginBottom: 12 }}
              value={hName}
              onChange={(e) => setHName(e.target.value)}
              placeholder="Company Holiday"
            />
            <label style={labelStyle}>{hRange && !editing ? 'Start date' : 'Date'}</label>
            <input
              type="date"
              style={{ ...fieldInputStyle, width: '100%', marginBottom: 12 }}
              value={hStart}
              onChange={(e) => setHStart(e.target.value)}
            />
            {hRange && !editing ? (
              <>
                <label style={labelStyle}>End date</label>
                <input
                  type="date"
                  style={{ ...fieldInputStyle, width: '100%', marginBottom: 12 }}
                  value={hEnd}
                  onChange={(e) => setHEnd(e.target.value)}
                />
                <p style={{ margin: '0 0 12px', fontSize: 11, color: '#667085' }}>
                  Each day is saved individually as Name (1), Name (2), …
                </p>
              </>
            ) : (
              <label style={{ ...labelStyle, display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, fontWeight: 500 }}>
                <input type="checkbox" checked={hYearly} onChange={(e) => setHYearly(e.target.checked)} />
                Repeat every year
              </label>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <ActionButton text="Cancel" color="gray" enabled={!saving} onClick={() => setHolidayModal(false)} />
              <ActionButton
                text={saving ? 'Saving…' : editing ? 'Save changes' : hRange ? 'Add range' : 'Add day'}
                color="black"
                enabled={!saving}
                onClick={() => void persistHoliday()}
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
