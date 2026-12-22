import { activityHref } from '../../../shared/routing/readable-path';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import AccountPageFrame from '../components/account/AccountPageFrame';
import MyTimeToolbar from '../components/my-time/MyTimeToolbar';
import MyTimeSummaryCards from '../components/my-time/MyTimeSummaryCards';
import MyTimeTimesheetTable from '../components/my-time/MyTimeTimesheetTable';
import {
  fetchMyTime,
  type MyTimeActivityRow,
  type MyTimeEntrySlice,
  type MyTimeResponse,
  type WorklogDto,
} from '../../activities/api/activity-time-api';
import {
  TimeCalendarView,
  addMonths,
  addWeeks,
  computeVisibleRange,
  formatMonthYear,
  formatRangeLabel,
  isSameMonth,
  toYmd,
  type TimeCalendarActivity,
  type TimeCalendarDayEvent,
  type TimeCalendarPeriod,
  type TimeCalendarViewMode,
} from '../../../shared/components/time-calendar';
import {
  formatMinutes,
  setDailyHoursMinutes,
} from '../../activities/components/time/format-minutes';
import LogTimeModal from '../../activities/components/time/LogTimeModal';
import DayWorklogsModal from '../../activities/components/time/DayWorklogsModal';
import EditWorklogModal from '../../activities/components/time/EditWorklogModal';
import { getCurrentUser } from '../../../shared/lib/auth';
import ActionButton from '../../../shared/components/ActionButton';

const LAST_ACTIVITY_KEY = 'nogy.myTime.lastActivityId';

type LogModalState = {
  activityId: string;
  activityKey: string;
  activityName: string;
  workspaceId: string;
  activityLocked: boolean;
  initialFrom: string | null;
  initialTo: string | null;
  initialValues?: Record<string, string>;
  initialStartMinute?: number | null;
  loggedByDate?: Record<string, number>;
};

type DayModalState = {
  activityId: string;
  activityKey: string;
  activityName: string;
  workDate: string;
  entries: MyTimeEntrySlice[];
};

type EditModalState = {
  activityId: string;
  entry: WorklogDto;
};

export default function MyTimePage() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState<TimeCalendarPeriod>('week');
  const [view, setView] = useState<TimeCalendarViewMode>('table');
  const [cursor, setCursor] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState(() => new Date());
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [data, setData] = useState<MyTimeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [logModal, setLogModal] = useState<LogModalState | null>(null);
  const [dayModal, setDayModal] = useState<DayModalState | null>(null);
  const [editModal, setEditModal] = useState<EditModalState | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const today = useMemo(() => new Date(), []);

  const range = useMemo(() => computeVisibleRange(period, cursor), [period, cursor]);
  const days = useMemo(() => {
    const all: Date[] = [];
    const cur = new Date(range.start);
    while (cur <= range.end) {
      all.push(new Date(cur));
      cur.setDate(cur.getDate() + 1);
    }
    return all;
  }, [range]);

  const fetchFrom = toYmd(range.start);
  const fetchTo = toYmd(range.end);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchMyTime(fetchFrom, fetchTo, workspaceId);
      setData(res);
      if (res.dailyHoursMinutes) setDailyHoursMinutes(res.dailyHoursMinutes);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load time');
    } finally {
      setLoading(false);
    }
  }, [fetchFrom, fetchTo, workspaceId, refreshKey]);

  useEffect(() => {
    void load();
  }, [load]);

  const dailyHoursMinutes = data?.dailyHoursMinutes ?? 480;
  const workingDays = data?.workingDays ?? [1, 2, 3, 4, 5];

  const visibleMonthDays = useMemo(() => {
    if (period === 'week') return days.slice(0, 7);
    return days.filter((d) => isSameMonth(d, cursor));
  }, [days, period, cursor]);

  const calendarActivities: TimeCalendarActivity[] = useMemo(
    () =>
      (data?.activities || []).map((a) => ({
        id: a.id,
        key: a.key,
        title: a.summary,
        workspace: a.workspaceName,
        color: a.activityTypeColor,
        icon: a.activityTypeIcon,
      })),
    [data?.activities],
  );

  const activityById = useMemo(() => {
    const m = new Map<string, MyTimeActivityRow>();
    for (const a of data?.activities || []) m.set(a.id, a);
    return m;
  }, [data?.activities]);

  const minutesForCell = useCallback(
    (activityId: string, ymd: string) => data?.activities.find((a) => a.id === activityId)?.days[ymd]?.totalMinutes ?? 0,
    [data],
  );

  const eventsForDay = useCallback(
    (ymd: string): TimeCalendarDayEvent[] => {
      const events: TimeCalendarDayEvent[] = [];
      for (const a of data?.activities || []) {
        const day = a.days[ymd];
        if (!day) continue;
        for (const e of day.entries) {
          events.push({
            entryId: e.id,
            activityId: a.id,
            minutes: e.minutes,
            startMinute: e.startMinute,
          });
        }
      }
      return events;
    },
    [data],
  );

  const loggedByDateForActivity = useCallback(
    (activityId: string, fromYmd: string, toYmdValue: string): Record<string, number> => {
      const act = data?.activities.find((a) => a.id === activityId);
      if (!act) return {};
      const out: Record<string, number> = {};
      for (const ymd of Object.keys(act.days)) {
        if (ymd >= fromYmd && ymd <= toYmdValue) {
          out[ymd] = act.days[ymd].totalMinutes;
        }
      }
      return out;
    },
    [data],
  );

  const dayTotal = useCallback((day: Date) => data?.dayTotals[toYmd(day)] ?? 0, [data]);

  const activityTotal = useCallback(
    (activityId: string) => {
      const act = data?.activities.find((a) => a.id === activityId);
      if (!act) return 0;
      return visibleMonthDays.reduce((s, d) => s + (act.days[toYmd(d)]?.totalMinutes || 0), 0);
    },
    [data, visibleMonthDays],
  );

  const periodTotal = visibleMonthDays.reduce((s, d) => s + dayTotal(d), 0);

  const expectedMinutes = useMemo(() => {
    if (period === 'week') {
      const weekDays = days.slice(0, 7).filter((d) => workingDays.includes(d.getDay()));
      return weekDays.length * dailyHoursMinutes;
    }
    const monthWorking = visibleMonthDays.filter((d) => workingDays.includes(d.getDay()));
    return monthWorking.length * dailyHoursMinutes;
  }, [period, days, visibleMonthDays, workingDays, dailyHoursMinutes]);

  const loggedDays = visibleMonthDays.filter((d) => dayTotal(d) > 0).length;

  const rangeLabel =
    period === 'week' ? formatRangeLabel(days[0] || cursor, days[6] || cursor) : formatMonthYear(cursor);

  const bumpRefresh = () => setRefreshKey((k) => k + 1);

  const resolveActivityFields = (activityId: string) => {
    const fromData = activityById.get(activityId);
    if (fromData) {
      return {
        activityId: fromData.id,
        activityKey: fromData.key,
        activityName: fromData.summary,
        workspaceId: fromData.workspaceId,
      };
    }
    return { activityId, activityKey: activityId, activityName: '', workspaceId: '' };
  };

  const openLogFromHeader = () => {
    const lastId = sessionStorage.getItem(LAST_ACTIVITY_KEY);
    const prefill = lastId ? resolveActivityFields(lastId) : { activityId: '', activityKey: '', activityName: '', workspaceId: '' };
    const todayYmd = toYmd(new Date());
    setLogModal({
      ...prefill,
      activityLocked: false,
      initialFrom: todayYmd,
      initialTo: todayYmd,
      loggedByDate: prefill.activityId ? loggedByDateForActivity(prefill.activityId, todayYmd, todayYmd) : {},
    });
  };

  const openLogForCell = (activityId: string, ymd: string, existingMinutes: number) => {
    const fields = resolveActivityFields(activityId);
    if (existingMinutes > 0) {
      const entries = activityById.get(activityId)?.days[ymd]?.entries || [];
      setDayModal({
        activityId: fields.activityId,
        activityKey: fields.activityKey,
        activityName: fields.activityName,
        workDate: ymd,
        entries,
      });
      return;
    }
    setLogModal({
      ...fields,
      activityLocked: true,
      initialFrom: ymd,
      initialTo: ymd,
      loggedByDate: loggedByDateForActivity(activityId, ymd, ymd),
    });
  };

  const openEditForCalendarEvent = (event: TimeCalendarDayEvent, ymd: string) => {
    const fields = resolveActivityFields(event.activityId);
    const slice = activityById.get(event.activityId)?.days[ymd]?.entries.find((e) => e.id === event.entryId);
    const user = getCurrentUser();
    setEditModal({
      activityId: fields.activityId,
      entry: {
        id: event.entryId,
        workDate: ymd,
        minutes: slice?.minutes ?? event.minutes,
        startMinute: slice?.startMinute ?? event.startMinute,
        description: slice?.description ?? null,
        source: 'MANUAL',
        version: slice?.version ?? 1,
        author: {
          id: user?.id || '',
          fullName: user?.fullName || null,
          email: user?.email || null,
        },
        createdAt: '',
      },
    });
  };

  const openLogFromEmptySlot = (day: Date, startMinute: number, durationMinutes: number) => {
    const ymd = toYmd(day);
    const lastId = sessionStorage.getItem(LAST_ACTIVITY_KEY);
    const prefill = lastId ? resolveActivityFields(lastId) : { activityId: '', activityKey: '', activityName: '', workspaceId: '' };
    const hours = Math.floor(durationMinutes / 60);
    const hLabel = hours === 1 ? '1h' : `${hours}h`;
    setLogModal({
      ...prefill,
      activityLocked: false,
      initialFrom: ymd,
      initialTo: ymd,
      initialValues: { [ymd]: hLabel },
      initialStartMinute: startMinute,
      loggedByDate: prefill.activityId ? loggedByDateForActivity(prefill.activityId, ymd, ymd) : {},
    });
  };

  const onOpenActivity = (activity: MyTimeActivityRow) => {
    navigate(activityHref(activity.workspaceId, activity.id, activity.canonicalPath));
  };

  const user = getCurrentUser();
  const tableDays = period === 'week' ? days.slice(0, 7) : days;
  const balance = periodTotal - expectedMinutes;

  return (
    <AccountPageFrame
      title="My Time"
      subtitle="Review and log time across your activities"
      actions={<ActionButton text="Log time" icon={Plus} onClick={openLogFromHeader} color="black" />}
    >
      <MyTimeToolbar
        workspaces={data?.workspaces || []}
        workspaceId={workspaceId}
        onWorkspaceChange={setWorkspaceId}
        period={period}
        onPeriodChange={setPeriod}
        view={view}
        onViewChange={setView}
        rangeLabel={rangeLabel}
        onPrev={() => setCursor((c) => (period === 'week' ? addWeeks(c, -1) : addMonths(c, -1)))}
        onNext={() => setCursor((c) => (period === 'week' ? addWeeks(c, 1) : addMonths(c, 1)))}
        onToday={() => {
          const now = new Date();
          setCursor(now);
          setSelectedDay(now);
        }}
      />

      <MyTimeSummaryCards
        loggedLabel={formatMinutes(periodTotal, { dailyHoursMinutes })}
        loggedDetail={`${loggedDays} active day${loggedDays === 1 ? '' : 's'}`}
        expectedLabel={formatMinutes(expectedMinutes, { dailyHoursMinutes })}
        expectedDetail={period === 'week' ? `${workingDays.length} working weekdays` : formatMonthYear(cursor)}
        balanceLabel={`${balance >= 0 ? '+' : '−'}${formatMinutes(Math.abs(balance), { dailyHoursMinutes })}`}
        balanceDetail={balance >= 0 ? 'Above expected' : 'Remaining'}
        balancePositive={balance >= 0}
      />

      {error && <p style={{ margin: 0, color: '#B42318', fontSize: 13 }}>{error}</p>}
      {loading && !data && <p style={{ margin: 0, color: '#667085', fontSize: 13 }}>Loading your time…</p>}

      {data && view === 'table' && (
        <MyTimeTimesheetTable
          activities={data.activities}
          days={tableDays}
          today={today}
          period={period}
          dailyHoursMinutes={dailyHoursMinutes}
          minutesForCell={minutesForCell}
          dayTotal={dayTotal}
          activityTotal={activityTotal}
          onOpenLog={openLogForCell}
          onOpenActivity={onOpenActivity}
        />
      )}

      {data && view === 'calendar' && (
        <TimeCalendarView
          days={days}
          cursor={cursor}
          period={period}
          selectedDay={selectedDay}
          today={today}
          activities={calendarActivities}
          eventsForDay={eventsForDay}
          dayTotal={dayTotal}
          formatDuration={(m) => formatMinutes(m, { dailyHoursMinutes })}
          workingDays={workingDays}
          onSelectDay={setSelectedDay}
          onOpenLog={openLogForCell}
          onEventClick={openEditForCalendarEvent}
          onEmptySlotClick={openLogFromEmptySlot}
        />
      )}

      {logModal && user && (
        <LogTimeModal
          open
          onClose={() => setLogModal(null)}
          activityId={logModal.activityId}
          activityKey={logModal.activityKey}
          activityName={logModal.activityName}
          workspaceId={logModal.workspaceId}
          activityLocked={logModal.activityLocked}
          initialFrom={logModal.initialFrom}
          initialTo={logModal.initialTo}
          initialValues={logModal.initialValues}
          initialStartMinute={logModal.initialStartMinute}
          loggedByDate={logModal.loggedByDate}
          users={[{ id: user.id, email: user.email || '', fullName: user.fullName }]}
          canChooseAuthor={false}
          currentUserId={user.id}
          onSaved={(savedActivityId) => {
            sessionStorage.setItem(LAST_ACTIVITY_KEY, savedActivityId);
            bumpRefresh();
          }}
        />
      )}

      {dayModal && (
        <DayWorklogsModal
          open
          onClose={() => setDayModal(null)}
          activityId={dayModal.activityId}
          activityKey={dayModal.activityKey}
          activityName={dayModal.activityName}
          workDate={dayModal.workDate}
          entries={dayModal.entries}
          onSaved={bumpRefresh}
        />
      )}

      {editModal && (
        <EditWorklogModal
          open
          onClose={() => setEditModal(null)}
          activityId={editModal.activityId}
          entry={editModal.entry}
          onSaved={bumpRefresh}
        />
      )}
    </AccountPageFrame>
  );
}