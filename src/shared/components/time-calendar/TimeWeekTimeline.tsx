import { useEffect, useMemo, useRef, useState } from 'react';
import type { TimeCalendarActivity, TimeCalendarDayEvent } from './types';
import { formatWeekdayShort, isSameDay, toYmd } from './timeCalendarDates';
import {
  layoutCalendarOverlaps,
  splitVisibleAndOverflow,
  visibleColumnCount,
  type OverlapLayoutResult,
} from './calendarOverlapLayout';

type Props = {
  days: Date[];
  selectedDay: Date;
  today: Date;
  activities: TimeCalendarActivity[];
  activityById: Map<string, TimeCalendarActivity>;
  eventsForDay: (ymd: string) => TimeCalendarDayEvent[];
  dayTotal: (day: Date) => number;
  formatDuration: (minutes: number) => string;
  workingDays: number[];
  workingStartMinute?: number;
  onSelectDay: (day: Date) => void;
  onEventClick: (event: TimeCalendarDayEvent, ymd: string) => void;
  onEmptySlotClick: (day: Date, startMinute: number, durationMinutes: number) => void;
};

const HOUR_HEIGHT = 64;
const DEFAULT_WORKING_START = 8 * 60;

export default function TimeWeekTimeline({
  days,
  selectedDay,
  today,
  activityById,
  eventsForDay,
  dayTotal,
  formatDuration,
  workingDays,
  workingStartMinute = DEFAULT_WORKING_START,
  onSelectDay,
  onEventClick,
  onEmptySlotClick,
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [overflowOpenYmd, setOverflowOpenYmd] = useState<string | null>(null);
  const hours = Array.from({ length: 24 }, (_, i) => i);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 7.5 * HOUR_HEIGHT;
  }, [days.length]);

  type DayLayoutRow = OverlapLayoutResult & { activityId: string; minutes: number };

  const layoutByDay = useMemo(() => {
    const map = new Map<string, { visible: DayLayoutRow[]; overflow: DayLayoutRow[] }>();
    for (const day of days) {
      const ymd = toYmd(day);
      const meta = new Map<string, { activityId: string; minutes: number }>();
      const raw = eventsForDay(ymd).map((ev) => {
        const start = ev.startMinute ?? workingStartMinute;
        const end = Math.min(1440, start + ev.minutes);
        meta.set(ev.entryId, { activityId: ev.activityId, minutes: ev.minutes });
        return { id: ev.entryId, startMinute: start, endMinute: end };
      });
      const laidOut = layoutCalendarOverlaps(raw).map((row) => ({
        ...row,
        activityId: meta.get(row.id)?.activityId || '',
        minutes: meta.get(row.id)?.minutes || 0,
      }));
      const split = splitVisibleAndOverflow(laidOut);
      map.set(ymd, split);
    }
    return map;
  }, [days, eventsForDay, workingStartMinute]);

  const handleEmptyClick = (e: React.MouseEvent<HTMLDivElement>, day: Date) => {
    if (e.target !== e.currentTarget) return;
    const col = e.currentTarget;
    const scrollEl = scrollRef.current;
    const scrollTop = scrollEl?.scrollTop ?? 0;
    const rect = col.getBoundingClientRect();
    const y = e.clientY - rect.top + scrollTop;
    const totalMinutes = Math.floor((y / HOUR_HEIGHT) * 60);
    const startMinute = Math.max(0, Math.min(23 * 60, Math.floor(totalMinutes / 60) * 60));
    onEmptySlotClick(day, startMinute, 60);
  };

  return (
    <div style={card}>
      <div style={{ display: 'grid', gridTemplateColumns: `64px repeat(${days.length}, minmax(120px, 1fr))`, borderBottom: '1px solid #EAECF0' }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: 8, borderRight: '1px solid #EAECF0', fontSize: 9, fontWeight: 600, textTransform: 'uppercase', color: '#667085' }}>
          GMT
        </div>
        {days.map((day) => (
          <button
            key={toYmd(day)}
            type="button"
            onClick={() => onSelectDay(day)}
            style={{
              border: 'none',
              borderRight: '1px solid #EAECF0',
              padding: '10px 8px',
              background: isSameDay(day, selectedDay) ? 'rgba(17,24,39,0.04)' : !workingDays.includes(day.getDay()) ? '#F2F4F7' : '#fff',
              cursor: 'pointer',
            }}
          >
            <span style={{ display: 'block', fontSize: 10, fontWeight: 600, textTransform: 'uppercase', color: '#667085' }}>
              {formatWeekdayShort(day)}
            </span>
            <span
              style={{
                display: 'inline-grid',
                placeItems: 'center',
                marginTop: 4,
                width: 32,
                height: 32,
                borderRadius: '50%',
                fontSize: 14,
                fontWeight: 600,
                background: isSameDay(day, today) ? 'var(--ng-primary, #111827)' : 'transparent',
                color: isSameDay(day, today) ? 'var(--ng-primary-fg, #FFFFFF)' : '#111827',
              }}
            >
              {day.getDate()}
            </span>
            <span style={{ display: 'block', marginTop: 4, fontSize: 10, color: '#667085' }}>
              {dayTotal(day) ? formatDuration(dayTotal(day)) : 'No time'}
            </span>
          </button>
        ))}
      </div>

      <div ref={scrollRef} style={{ height: 640, overflow: 'auto' }}>
        <div
          style={{
            position: 'relative',
            display: 'grid',
            gridTemplateColumns: `64px repeat(${days.length}, minmax(120px, 1fr))`,
            minWidth: 980,
            height: 24 * HOUR_HEIGHT,
          }}
        >
          <div style={{ position: 'relative', borderRight: '1px solid #EAECF0', background: '#F9FAFB' }}>
            {hours.map((hour) => (
              <div
                key={hour}
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: hour * HOUR_HEIGHT,
                  transform: 'translateY(-8px)',
                  paddingRight: 8,
                  textAlign: 'right',
                  fontSize: 10,
                  color: '#667085',
                }}
              >
                {String(hour).padStart(2, '0')}:00
              </div>
            ))}
          </div>

          {days.map((day) => {
            const ymd = toYmd(day);
            const nonWorking = !workingDays.includes(day.getDay());
            const { visible, overflow } = layoutByDay.get(ymd) || { visible: [], overflow: [] };
            const paintCols = visibleColumnCount(visible);
            return (
              <div
                key={ymd}
                onClick={(e) => handleEmptyClick(e, day)}
                style={{
                  position: 'relative',
                  borderRight: '1px solid #EAECF0',
                  background: nonWorking ? '#F2F4F7' : isSameDay(day, selectedDay) ? 'rgba(17,24,39,0.015)' : '#fff',
                }}
              >
                {hours.map((hour) => (
                  <div
                    key={hour}
                    style={{
                      pointerEvents: 'none',
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      top: hour * HOUR_HEIGHT,
                      borderTop: `1px solid ${hour >= 8 && hour < 16 && !nonWorking ? 'rgba(59,130,246,0.25)' : '#EAECF0'}`,
                    }}
                  />
                ))}

                {visible.map((ev) => {
                  const activity = activityById.get(ev.activityId);
                  if (!activity) return null;
                  const widthPct = 100 / paintCols;
                  const leftPct = (ev.columnIndex * 100) / paintCols;
                  const mins = ev.minutes;
                  const visibleMinutes = Math.min(mins, 24 * 60 - ev.startMinute);
                  const bg = activity.color || '#3B82F6';
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEventClick(
                          {
                            entryId: ev.id,
                            activityId: activity.id,
                            minutes: mins,
                            startMinute: ev.startMinute,
                          },
                          ymd,
                        );
                      }}
                      style={{
                        position: 'absolute',
                        zIndex: 10,
                        top: (ev.startMinute / 60) * HOUR_HEIGHT + 2,
                        height: Math.max(36, (visibleMinutes / 60) * HOUR_HEIGHT - 4),
                        left: `calc(4px + ${leftPct}%)`,
                        width: `calc(${widthPct}% - 6px)`,
                        border: 'none',
                        borderRadius: 8,
                        padding: 6,
                        background: bg,
                        color: '#fff',
                        boxShadow: '0 1px 2px rgba(0,0,0,0.08)',
                        overflow: 'hidden',
                        textAlign: 'left',
                        cursor: 'pointer',
                      }}
                    >
                      <span style={{ display: 'block', fontSize: 9, fontWeight: 700 }}>
                        {String(Math.floor(ev.startMinute / 60)).padStart(2, '0')}:
                        {String(ev.startMinute % 60).padStart(2, '0')} · {formatDuration(mins)}
                      </span>
                      <span style={{ display: 'block', marginTop: 2, fontSize: 11, fontWeight: 600 }}>{activity.key}</span>
                    </button>
                  );
                })}

                {overflow.length > 0 && (
                  <div style={{ position: 'absolute', right: 6, top: 8 * HOUR_HEIGHT + 4, zIndex: 20 }}>
                    <button
                      type="button"
                      onMouseEnter={() => setOverflowOpenYmd(ymd)}
                      onMouseLeave={() => setOverflowOpenYmd((cur) => (cur === ymd ? null : cur))}
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        border: '1px solid #EAECF0',
                        background: '#fff',
                        borderRadius: 6,
                        padding: '2px 6px',
                        fontSize: 10,
                        fontWeight: 600,
                        cursor: 'default',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.08)',
                      }}
                    >
                      +{overflow.length}
                    </button>
                    {overflowOpenYmd === ymd && (
                      <div
                        style={{
                          position: 'absolute',
                          right: 0,
                          top: '100%',
                          marginTop: 4,
                          width: 220,
                          padding: 8,
                          background: '#fff',
                          border: '1px solid #EAECF0',
                          borderRadius: 10,
                          boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                        }}
                      >
                        {overflow.map((ev) => {
                          const activity = activityById.get(ev.activityId);
                          if (!activity) return null;
                          const mins = ev.minutes;
                          return (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={() =>
                                onEventClick(
                                  {
                                    entryId: ev.id,
                                    activityId: activity.id,
                                    minutes: mins,
                                    startMinute: ev.startMinute,
                                  },
                                  ymd,
                                )
                              }
                              style={{
                                display: 'block',
                                width: '100%',
                                border: 'none',
                                background: 'transparent',
                                textAlign: 'left',
                                padding: '6px 4px',
                                cursor: 'pointer',
                                fontSize: 11,
                              }}
                            >
                              <b>{activity.key}</b> · {formatDuration(mins)}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          justifyContent: 'space-between',
          padding: '8px 16px',
          borderTop: '1px solid #EAECF0',
          background: '#F9FAFB',
          fontSize: 10,
          color: '#667085',
        }}
      >
        <span>Click an empty slot to log time · overlapping entries show in columns</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 8, height: 8, borderRadius: 2, background: '#F2F4F7', border: '1px solid #EAECF0' }} />
          Non-working day
        </span>
      </div>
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