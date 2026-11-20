import type { MyTimeActivityRow } from '../../../activities/api/activity-time-api';
import { formatMinutes } from '../../../activities/components/time/format-minutes';
import { formatWeekdayShort, isSameDay, toYmd } from '../../../../shared/components/time-calendar';
import { getLucideIconByName } from '../../../../shared/lib/lucideIcon';

type Props = {
  activities: MyTimeActivityRow[];
  days: Date[];
  today: Date;
  period: 'week' | 'month';
  dailyHoursMinutes: number;
  minutesForCell: (activityId: string, ymd: string) => number;
  dayTotal: (day: Date) => number;
  activityTotal: (activityId: string) => number;
  onOpenLog: (activityId: string, ymd: string, existingMinutes: number) => void;
  onOpenActivity: (activity: MyTimeActivityRow) => void;
};

export default function MyTimeTimesheetTable({
  activities,
  days,
  today,
  period,
  dailyHoursMinutes,
  minutesForCell,
  dayTotal,
  activityTotal,
  onOpenLog,
  onOpenActivity,
}: Props) {
  const compactDays = period === 'month' ? days : days.slice(0, 7);

  return (
    <div style={{ overflowX: 'auto', border: '1px solid #EAECF0', borderRadius: 10, background: '#fff', boxShadow: '0 1px 0 rgba(0,0,0,0.02)' }}>
      <table style={{ width: '100%', minWidth: 980, borderCollapse: 'collapse', textAlign: 'left' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #EAECF0', background: '#F9FAFB' }}>
            <th
              style={{
                position: 'sticky',
                left: 0,
                zIndex: 2,
                minWidth: 288,
                background: '#F9FAFB',
                padding: '12px 16px',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              Activity
            </th>
            {compactDays.map((day) => (
              <th key={toYmd(day)} style={{ minWidth: 96, borderLeft: '1px solid #EAECF0', padding: '8px 4px', textAlign: 'center' }}>
                <span style={{ display: 'block', fontSize: 10, fontWeight: 600, textTransform: 'uppercase', color: '#667085' }}>
                  {formatWeekdayShort(day)}
                </span>
                <span
                  style={{
                    display: 'inline-grid',
                    marginTop: 4,
                    width: 28,
                    height: 28,
                    placeItems: 'center',
                    borderRadius: '50%',
                    fontSize: 12,
                    fontWeight: 600,
                    background: isSameDay(day, today) ? '#111827' : 'transparent',
                    color: isSameDay(day, today) ? '#fff' : '#111827',
                  }}
                >
                  {day.getDate()}
                </span>
              </th>
            ))}
            <th style={{ minWidth: 96, borderLeft: '1px solid #EAECF0', padding: '0 12px', textAlign: 'right', fontSize: 12, fontWeight: 600 }}>Total</th>
          </tr>
        </thead>
        <tbody>
          {activities.map((activity) => {
            const TypeIcon = getLucideIconByName(activity.activityTypeIcon);
            return (
              <tr key={activity.id} style={{ borderBottom: '1px solid #EAECF0' }}>
                <td style={{ position: 'sticky', left: 0, zIndex: 1, background: '#fff', padding: '12px 16px' }}>
                  <button
                    type="button"
                    onClick={() => onOpenActivity(activity)}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 12,
                      width: '100%',
                      border: 'none',
                      background: 'transparent',
                      padding: 0,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <span style={{ marginTop: 2, flexShrink: 0, color: activity.activityTypeColor || '#667085' }}>
                      {TypeIcon ? <TypeIcon size={16} /> : <span style={{ display: 'inline-block', width: 16, height: 16, borderRadius: 4, background: activity.activityTypeColor || '#94A3B8' }} />}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: '#2563EB' }}>{activity.key}</p>
                      <p style={{ margin: '2px 0 0', fontSize: 14, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {activity.summary}
                      </p>
                      <p style={{ margin: '2px 0 0', fontSize: 10, color: '#667085' }}>{activity.workspaceName}</p>
                    </div>
                  </button>
                </td>
                {compactDays.map((day) => {
                  const ymd = toYmd(day);
                  const value = minutesForCell(activity.id, ymd);
                  return (
                    <td key={ymd} style={{ borderLeft: '1px solid #EAECF0', padding: 6, textAlign: 'center' }}>
                      <button
                        type="button"
                        onClick={() => onOpenLog(activity.id, ymd, value)}
                        style={{
                          width: '100%',
                          height: 32,
                          border: 'none',
                          borderRadius: 8,
                          fontSize: 12,
                          fontWeight: 500,
                          cursor: 'pointer',
                          background: value ? 'rgba(17,24,39,0.05)' : 'transparent',
                          color: value ? '#111827' : '#98A2B3',
                        }}
                      >
                        {value ? formatMinutes(value, { dailyHoursMinutes }) : '+'}
                      </button>
                    </td>
                  );
                })}
                <td style={{ borderLeft: '1px solid #EAECF0', padding: '0 12px', textAlign: 'right', fontSize: 14, fontWeight: 600 }}>
                  {formatMinutes(activityTotal(activity.id), { dailyHoursMinutes })}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr style={{ background: '#F9FAFB' }}>
            <td style={{ position: 'sticky', left: 0, background: '#F9FAFB', padding: '12px 16px', fontSize: 12, fontWeight: 600 }}>Daily total</td>
            {compactDays.map((day) => (
              <td key={toYmd(day)} style={{ borderLeft: '1px solid #EAECF0', padding: '8px 4px', textAlign: 'center', fontSize: 12, fontWeight: 600 }}>
                {dayTotal(day) ? formatMinutes(dayTotal(day), { dailyHoursMinutes }) : '—'}
              </td>
            ))}
            <td style={{ borderLeft: '1px solid #EAECF0', padding: '0 12px', textAlign: 'right', fontSize: 14, fontWeight: 600 }}>
              {formatMinutes(compactDays.reduce((s, d) => s + dayTotal(d), 0), { dailyHoursMinutes })}
            </td>
          </tr>
        </tfoot>
      </table>
      {!activities.length && (
        <p style={{ margin: 0, padding: 24, textAlign: 'center', fontSize: 13, color: '#667085' }}>No time logged in this range.</p>
      )}
    </div>
  );
}