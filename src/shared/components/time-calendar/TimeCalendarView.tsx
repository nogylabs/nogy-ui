import { useMemo } from 'react';
import type { TimeCalendarActivity, TimeCalendarDayEvent, TimeCalendarPeriod } from './types';
import { formatSelectedDayLabel, isSameDay, isSameMonth, toYmd } from './timeCalendarDates';
import TimeWeekTimeline from './TimeWeekTimeline';
import { getLucideIconByName } from '../../lib/lucideIcon';

type Props = {
  days: Date[];
  cursor: Date;
  period: TimeCalendarPeriod;
  selectedDay: Date;
  today: Date;
  activities: TimeCalendarActivity[];
  eventsForDay: (ymd: string) => TimeCalendarDayEvent[];
  dayTotal: (day: Date) => number;
  formatDuration: (minutes: number) => string;
  workingDays: number[];
  onSelectDay: (day: Date) => void;
  onOpenLog: (activityId: string, ymd: string, existingMinutes: number) => void;
  onEventClick?: (event: TimeCalendarDayEvent, ymd: string) => void;
  onEmptySlotClick: (day: Date, startMinute: number, durationMinutes: number) => void;
};

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function TimeCalendarView(props: Props) {
  const { period, days } = props;
  const shown = period === 'week' ? days.slice(0, 7) : days;

  const activityById = useMemo(() => new Map(props.activities.map((a) => [a.id, a])), [props.activities]);

  if (period === 'week') {
    return (
      <TimeWeekTimeline
        days={shown}
        selectedDay={props.selectedDay}
        today={props.today}
        activities={props.activities}
        activityById={activityById}
        eventsForDay={props.eventsForDay}
        dayTotal={props.dayTotal}
        formatDuration={props.formatDuration}
        workingDays={props.workingDays}
        onSelectDay={props.onSelectDay}
        onEventClick={(event, ymd) => {
          if (props.onEventClick) props.onEventClick(event, ymd);
          else props.onOpenLog(event.activityId, ymd, event.minutes);
        }}
        onEmptySlotClick={props.onEmptySlotClick}
      />
    );
  }

  const selectedYmd = toYmd(props.selectedDay);
  const minutesForCell = (activityId: string, ymd: string) => {
    let total = 0;
    for (const ev of props.eventsForDay(ymd)) {
      if (ev.activityId === activityId) total += ev.minutes;
    }
    return total;
  };

  const selectedActivities = props.activities.filter((a) => minutesForCell(a.id, selectedYmd) > 0);

  return (
    <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'minmax(0, 1fr) 320px' }}>
      <div style={card}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', borderBottom: '1px solid #EAECF0', background: '#F9FAFB' }}>
          {WEEKDAYS.map((d) => (
            <div key={d} style={{ padding: '8px 4px', textAlign: 'center', fontSize: 10, fontWeight: 600, textTransform: 'uppercase', color: '#667085' }}>
              {d}
            </div>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)' }}>
          {shown.map((day) => {
            const total = props.dayTotal(day);
            const selected = isSameDay(day, props.selectedDay);
            const ymd = toYmd(day);
            const inMonth = isSameMonth(day, props.cursor);
            const nonWorking = !props.workingDays.includes(day.getDay());
            return (
              <button
                key={ymd}
                type="button"
                onClick={() => props.onSelectDay(day)}
                style={{
                  minHeight: 112,
                  border: 'none',
                  borderBottom: '1px solid #EAECF0',
                  borderRight: '1px solid #EAECF0',
                  padding: 8,
                  textAlign: 'left',
                  background: selected ? 'rgba(17,24,39,0.04)' : nonWorking ? '#F2F4F7' : inMonth ? '#fff' : '#F9FAFB',
                  color: inMonth ? '#111827' : '#98A2B3',
                  cursor: 'pointer',
                  boxShadow: selected ? 'inset 0 0 0 2px rgba(17,24,39,0.15)' : undefined,
                }}
              >
                <span
                  style={{
                    display: 'inline-grid',
                    placeItems: 'center',
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    fontSize: 12,
                    fontWeight: 600,
                    background: isSameDay(day, props.today) ? 'var(--ng-primary, #111827)' : 'transparent',
                    color: isSameDay(day, props.today) ? 'var(--ng-primary-fg, #FFFFFF)' : 'inherit',
                  }}
                >
                  {day.getDate()}
                </span>
                {total > 0 && (
                  <>
                    <p style={{ margin: '8px 0 0', fontSize: 14, fontWeight: 600 }}>{props.formatDuration(total)}</p>
                    <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
                      {props.activities
                        .filter((a) => minutesForCell(a.id, ymd) > 0)
                        .slice(0, 4)
                        .map((a) => (
                          <span
                            key={a.id}
                            style={{
                              flex: 1,
                              height: 6,
                              borderRadius: 3,
                              background: a.color || '#94A3B8',
                            }}
                          />
                        ))}
                    </div>
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <aside style={{ ...card, padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
          <div>
            <p style={{ margin: 0, fontSize: 10, fontWeight: 600, textTransform: 'uppercase', color: '#667085' }}>Selected day</p>
            <h3 style={{ margin: '4px 0 0', fontSize: 15, fontWeight: 600 }}>{formatSelectedDayLabel(props.selectedDay)}</h3>
          </div>
          <span style={{ fontSize: 12, fontWeight: 600, padding: '4px 10px', borderRadius: 8, background: '#F2F4F7', color: '#344054' }}>
            {props.formatDuration(props.dayTotal(props.selectedDay))}
          </span>
        </div>
        <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {selectedActivities.length ? (
            selectedActivities.map((activity) => {
              const TypeIcon = getLucideIconByName(activity.icon);
              const typeColor = activity.color || '#667085';
              return (
              <button
                key={activity.id}
                type="button"
                onClick={() => props.onOpenLog(activity.id, selectedYmd, minutesForCell(activity.id, selectedYmd))}
                style={{
                  display: 'flex',
                  gap: 12,
                  padding: 12,
                  border: '1px solid #EAECF0',
                  borderRadius: 10,
                  background: '#fff',
                  cursor: 'pointer',
                  textAlign: 'left',
                  width: '100%',
                }}
              >
                <span style={{ marginTop: 2, flexShrink: 0, color: typeColor, display: 'inline-flex' }}>
                  {TypeIcon ? (
                    <TypeIcon size={16} />
                  ) : (
                    <span
                      style={{
                        display: 'inline-block',
                        width: 16,
                        height: 16,
                        borderRadius: 4,
                        background: activity.color || '#94A3B8',
                      }}
                    />
                  )}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: '#2563EB' }}>{activity.key}</p>
                  <p style={{ margin: '2px 0 0', fontSize: 13, fontWeight: 500 }}>{activity.title}</p>
                  <p style={{ margin: '2px 0 0', fontSize: 10, color: '#667085' }}>{activity.workspace}</p>
                </div>
                <span style={{ fontSize: 12, fontWeight: 600, alignSelf: 'center' }}>
                  {props.formatDuration(minutesForCell(activity.id, selectedYmd))}
                </span>
              </button>
              );
            })
          ) : (
            <MotionEmpty onLog={() => props.onEmptySlotClick(props.selectedDay, 8 * 60, 60)} />
          )}
        </div>
      </aside>
    </div>
  );
}

function MotionEmpty({ onLog }: { onLog: () => void }) {
  return (
    <div style={{ padding: '32px 0', textAlign: 'center' }}>
      <p style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>No time logged</p>
      <button type="button" onClick={onLog} style={{ marginTop: 8, border: 'none', background: 'transparent', color: '#2563EB', fontSize: 12, cursor: 'pointer' }}>
        Log time for this day
      </button>
    </div>
  );
}

const card: React.CSSProperties = {
  overflow: 'hidden',
  border: '1px solid #EAECF0',
  borderRadius: 10,
  background: '#fff',
  boxShadow: '0 1px 0 rgba(0,0,0,0.02)',
};