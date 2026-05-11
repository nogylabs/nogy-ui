import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, AlertTriangle, Minus, ShieldAlert, TrendingDown, TrendingUp } from 'lucide-react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useWorkspaceInsights } from '../hooks/useWorkspaceInsights';
import type { InsightsV1 } from '../types/insightsDto.v1';
import StatusLabel from '../../../../shared/components/StatusLabel';
import { normalizeStatusCategory, STATUS_CATEGORY_META, statusColorStyles } from '../../../../shared/lib/statusCategory';

/** Status flow bar fill = category **text** color (darker), aligned with `StatusLabel` / `statusCategory.ts`. */
function statusFlowBarFill(statusCategory: string): string {
  const cat = normalizeStatusCategory(statusCategory);
  const meta = STATUS_CATEGORY_META[cat];
  return statusColorStyles(meta.color).text;
}

const card: CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 12,
  background: '#FFFFFF',
  boxShadow: '0 1px 2px rgba(16, 24, 40, 0.06)',
};

const pageInner: CSSProperties = {
  maxWidth: 1280,
  margin: '0 auto',
  padding: 24,
  display: 'flex',
  flexDirection: 'column',
  gap: 24,
};

function daysColor(days: number): string {
  if (days > 7) return '#B42318';
  if (days > 3) return '#B54708';
  return '#101828';
}

export default function WorkspaceInsightsView({
  workspaceId,
  workspaceName,
}: {
  workspaceId: string;
  workspaceName?: string;
}) {
  const { state, reload } = useWorkspaceInsights(workspaceId);

  if (state.status === 'loading' || state.status === 'idle') {
    return (
      <div style={{ height: '100%', overflow: 'auto', background: '#FCFCFD', padding: 24 }}>
        <p style={{ color: '#667085' }}>Loading insights…</p>
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div style={{ height: '100%', overflow: 'auto', background: '#FCFCFD', padding: 24 }}>
        <p style={{ color: '#B42318' }}>{state.message}</p>
        <button type="button" style={{ marginTop: 12 }} onClick={() => void reload()}>
          Retry
        </button>
      </div>
    );
  }

  if (state.status !== 'ok') {
    return null;
  }

  const d: InsightsV1 = state.data;
  const maxFlow = Math.max(1, ...d.statusFlow.map((s: InsightsV1['statusFlow'][number]) => s.activityCount));

  return (
    <div style={{ height: '100%', overflow: 'auto', background: '#FCFCFD' }}>
      <div style={pageInner}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 600, color: '#101828', margin: 0 }}>Insights</h1>
          <p style={{ fontSize: 14, color: '#667085', marginTop: 6, marginBottom: 0 }}>
            {workspaceName || 'This workspace'}
          </p>
          {(d.dataQualityWarnings.length > 0 || d.excludedActivitiesCount > 0) && (
            <p style={{ fontSize: 12, color: '#667085', marginTop: 8, marginBottom: 0 }}>
              {d.dataQualityWarnings.join(', ')}
              {d.excludedActivitiesCount > 0 ? ` · ${d.excludedActivitiesCount} activities excluded from dwell metrics` : null}
              {` · TZ: ${d.aggregationTimezone}`}
            </p>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
          <div style={{ ...card, borderColor: '#FECDCA', background: 'rgba(254, 205, 202, 0.25)' }}>
            <div style={{ padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: 36, fontWeight: 800, color: '#B42318', lineHeight: 1 }}>
                    {d.attention.blocked.count}
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#7A271A', marginTop: 8 }}>Blocked Activities</div>
                </div>
                <AlertCircle size={32} color="#D92D20" />
              </div>
              <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
                {d.attention.blocked.examples.map((t: InsightsV1['attention']['blocked']['examples'][number]) => (
                  <div key={t.key} style={{ fontSize: 12, color: '#912018' }}>
                    •{' '}
                    <Link to={`/workspaces/${workspaceId}/activities/${t.key}`} style={{ color: '#912018' }}>
                      {t.summary}
                    </Link>{' '}
                    <span style={{ opacity: 0.85 }}>({t.dwellLabel})</span>
                  </div>
                ))}
                {d.attention.blocked.examples.length === 0 ? (
                  <div style={{ fontSize: 12, color: '#912018' }}>No blocked activities</div>
                ) : null}
              </div>
            </div>
          </div>
          <div style={{ ...card, borderColor: '#FEDF89', background: 'rgba(254, 223, 137, 0.25)' }}>
            <div style={{ padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: 36, fontWeight: 800, color: '#B54708', lineHeight: 1 }}>
                    {d.attention.aging.count}
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#7A2E0E', marginTop: 8 }}>Aging Activities</div>
                </div>
                <AlertTriangle size={32} color="#DC6803" />
              </div>
              <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
                {d.attention.aging.examples.map((t: InsightsV1['attention']['aging']['examples'][number]) => (
                  <div key={t.key} style={{ fontSize: 12, color: '#7A2E0E' }}>
                    •{' '}
                    <Link to={`/workspaces/${workspaceId}/activities/${t.key}`} style={{ color: '#7A2E0E' }}>
                      {t.summary}
                    </Link>{' '}
                    <span style={{ opacity: 0.85 }}>({t.dwellLabel})</span>
                  </div>
                ))}
                {d.attention.aging.examples.length === 0 ? (
                  <div style={{ fontSize: 12, color: '#7A2E0E' }}>None over 5d in active categories</div>
                ) : null}
              </div>
            </div>
          </div>
          <div style={{ ...card, borderColor: '#FEDF89', background: 'rgba(254, 223, 137, 0.25)' }}>
            <div style={{ padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: 36, fontWeight: 800, color: '#B54708', lineHeight: 1 }}>
                    {d.attention.highPriorityAtRisk.count}
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#7A2E0E', marginTop: 8 }}>High Priority at Risk</div>
                </div>
                <ShieldAlert size={32} color="#DC6803" />
              </div>
              <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
                {d.attention.highPriorityAtRisk.examples.map((t: InsightsV1['attention']['highPriorityAtRisk']['examples'][number]) => (
                  <div key={t.key} style={{ fontSize: 12, color: '#7A2E0E' }}>
                    •{' '}
                    <Link to={`/workspaces/${workspaceId}/activities/${t.key}`} style={{ color: '#7A2E0E' }}>
                      {t.summary}
                    </Link>{' '}
                    <span style={{ opacity: 0.85 }}>({t.dwellLabel})</span>
                  </div>
                ))}
                {d.attention.highPriorityAtRisk.examples.length === 0 ? (
                  <div style={{ fontSize: 12, color: '#7A2E0E' }}>No high-priority items match risk rules</div>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
          <div style={{ ...card, padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: '#101828' }}>{d.deliveryHealth.medianCycleTime.label}</div>
              <TrendingDown size={20} color="#079455" />
            </div>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#101828' }}>Median Cycle Time</div>
            <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>
              Last {d.deliveryHealth.windowDays} days (UTC calendar)
            </div>
          </div>
          <div style={{ ...card, padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: '#101828' }}>{d.deliveryHealth.throughput}</div>
              <Minus size={20} color="#667085" />
            </div>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#101828' }}>Throughput</div>
            <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>Completed last {d.deliveryHealth.windowDays} days</div>
          </div>
          <div style={{ ...card, padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: '#101828' }}>{d.deliveryHealth.medianLeadTime.label}</div>
              <TrendingUp size={20} color="#DC6803" />
            </div>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#101828' }}>Median Lead Time</div>
            <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>Creation → done · Last {d.deliveryHealth.windowDays} days</div>
          </div>
        </div>

        <div style={card}>
          <div
            style={{
              padding: '16px 20px',
              borderBottom: '1px solid #EAECF0',
              fontSize: 16,
              fontWeight: 700,
              color: '#101828',
            }}
          >
            Aging Activities
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead>
                <tr style={{ background: '#F9FAFB' }}>
                  <th style={{ textAlign: 'left', padding: '12px 20px', borderBottom: '1px solid #EAECF0', color: '#667085', fontWeight: 600 }}>
                    Activity
                  </th>
                  <th style={{ textAlign: 'left', padding: '12px 20px', borderBottom: '1px solid #EAECF0', color: '#667085', fontWeight: 600 }}>
                    Status
                  </th>
                  <th style={{ textAlign: 'right', padding: '12px 20px', borderBottom: '1px solid #EAECF0', color: '#667085', fontWeight: 600 }}>
                    Days in Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {d.agingActivities.map((a: InsightsV1['agingActivities'][number]) => (
                  <tr key={a.key}>
                    <td style={{ padding: '12px 20px', borderBottom: '1px solid #EAECF0', fontWeight: 600, color: '#101828' }}>
                      <Link to={`/workspaces/${workspaceId}/activities/${a.key}`} style={{ color: '#101828' }}>
                        {a.summary}
                      </Link>
                    </td>
                    <td style={{ padding: '12px 20px', borderBottom: '1px solid #EAECF0', verticalAlign: 'middle' }}>
                      <StatusLabel
                        statusName={a.statusName}
                        statusCategory={a.statusCategory}
                        color={a.statusColor}
                        title={a.statusName}
                      />
                    </td>
                    <td
                      style={{
                        padding: '12px 20px',
                        borderBottom: '1px solid #EAECF0',
                        textAlign: 'right',
                        fontWeight: 600,
                        color: daysColor(a.daysInStatus),
                      }}
                    >
                      {a.daysInStatus}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {d.agingActivities.length === 0 ? (
              <div style={{ padding: 20, fontSize: 14, color: '#667085' }}>No aging activities in active categories.</div>
            ) : null}
          </div>
        </div>

        <div style={card}>
          <div
            style={{
              padding: '16px 20px',
              borderBottom: '1px solid #EAECF0',
              fontSize: 16,
              fontWeight: 700,
              color: '#101828',
            }}
          >
            Status flow
          </div>
          <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
            {d.statusFlow.length === 0 ? (
              <div style={{ fontSize: 14, color: '#667085' }}>No in-flight activities with measurable dwell.</div>
            ) : (
              d.statusFlow.map((item: InsightsV1['statusFlow'][number]) => {
                const pct = (item.activityCount / maxFlow) * 100;
                const barColor = statusFlowBarFill(item.statusCategory);
                return (
                  <div key={item.statusId}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 14, fontWeight: 600, minWidth: 100 }}>{item.statusName}</span>
                      <span style={{ fontSize: 13, color: '#667085' }}>
                        median {item.medianDwellLabel} · {item.activityCount} activities
                      </span>
                    </div>
                    <div style={{ width: '100%', height: 12, background: '#E4E7EC', borderRadius: 999, overflow: 'hidden' }}>
                      <div
                        style={{
                          height: '100%',
                          width: `${pct}%`,
                          background: barColor,
                          borderRadius: 999,
                          transition: 'width 0.2s ease',
                        }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 24 }}>
          <div style={card}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #EAECF0', fontSize: 16, fontWeight: 700, color: '#101828' }}>
              High Priority Activities
            </div>
            <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              {d.highPriorityActivities.map((a: InsightsV1['highPriorityActivities'][number]) => (
                <div
                  key={a.key}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: 12,
                    borderRadius: 10,
                    border: '1px solid #EAECF0',
                    gap: 12,
                  }}
                >
                  <Link
                    to={`/workspaces/${workspaceId}/activities/${a.key}`}
                    style={{ fontSize: 14, fontWeight: 600, color: '#101828', flex: 1, minWidth: 0 }}
                  >
                    {a.summary}
                  </Link>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: 6,
                      border: '1px solid',
                      ...(a.blocked
                        ? { borderColor: '#FDA29B', background: '#FEF3F2', color: '#B42318' }
                        : { borderColor: '#FEC84B', background: '#FFFAEB', color: '#B54708' }),
                    }}
                  >
                    {a.statusName}
                  </span>
                </div>
              ))}
              {d.highPriorityActivities.length === 0 ? (
                <div style={{ fontSize: 14, color: '#667085' }}>No high-priority activities in this workspace.</div>
              ) : null}
            </div>
          </div>
          <div style={card}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #EAECF0', fontSize: 16, fontWeight: 700, color: '#101828' }}>
              Completion Trend
            </div>
            <div style={{ padding: 16, height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={d.completionTrend.map((row: InsightsV1['completionTrend'][number]) => ({
                    day: row.day.slice(5),
                    completed: row.completed,
                  }))}
                >
                  <XAxis dataKey="day" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 12 }} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="completed" stroke="#8b5cf6" strokeWidth={2} dot={{ fill: '#8b5cf6', r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
