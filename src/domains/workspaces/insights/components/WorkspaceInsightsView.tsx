import { activityHref } from '../../../../shared/routing/readable-path';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  Clock3,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import ActionButton from '../../../../shared/components/ActionButton';
import SegmentedTabs from '../../../../shared/components/SegmentedTabs';
import StatusLabel from '../../../../shared/components/StatusLabel';
import SettingsHeader from '../../../../shared/components/settings/SettingsHeader';
import { SettingsCardShell } from '../../../../shared/components/settings/SettingsCardShell';
import {
  normalizeStatusCategory,
  STATUS_CATEGORY_META,
  statusColorStyles,
} from '../../../../shared/lib/statusCategory';
import { useWorkspaceInsights } from '../hooks/useWorkspaceInsights';
import type { InsightsV1 } from '../types/insightsDto.v1';
import './workspace-insights.css';

type InsightView = 'overview' | 'flow' | 'attention';

function statusFlowBarFill(statusCategory: string): string {
  const category = normalizeStatusCategory(statusCategory);
  return statusColorStyles(STATUS_CATEGORY_META[category].color).text;
}

function InsightBadge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'danger' | 'warning';
}) {
  const colors =
    tone === 'danger'
      ? { background: '#FEF3F2', color: '#B42318' }
      : tone === 'warning'
        ? { background: '#FFFAEB', color: '#B54708' }
        : { background: '#F2F4F7', color: '#344054' };
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '2px 8px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        ...colors,
      }}
    >
      {children}
    </span>
  );
}

function SectionHeading({
  icon: Icon,
  title,
  description,
  aside,
}: {
  icon: typeof BarChart3;
  title: string;
  description: string;
  aside?: ReactNode;
}) {
  return (
    <div className="workspace-insights__section-heading">
      <div className="workspace-insights__section-title">
        <Icon size={18} aria-hidden="true" />
        <div>
          <strong>{title}</strong>
          <span>{description}</span>
        </div>
      </div>
      {aside}
    </div>
  );
}

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: typeof BarChart3;
}) {
  return (
    <SettingsCardShell>
      <div className="workspace-insights__metric">
        <div>
          <span>{label}</span>
          <strong>{value}</strong>
          <small>{detail}</small>
        </div>
        <Icon size={20} aria-hidden="true" />
      </div>
    </SettingsCardShell>
  );
}

function AttentionCard({
  label,
  count,
  description,
  examples,
  icon: Icon,
  workspaceId,
  tone,
}: {
  label: string;
  count: number;
  description: string;
  examples: { canonicalPath?: string; id: string; key: string; summary: string; dwellLabel: string }[];
  icon: typeof AlertCircle;
  workspaceId: string;
  tone: 'danger' | 'warning';
}) {
  return (
    <SettingsCardShell>
      <article className="workspace-insights__attention-card">
        <div className="workspace-insights__attention-title">
          <div>
            <InsightBadge tone={tone}>{count}</InsightBadge>
            <strong>{label}</strong>
          </div>
          <Icon size={20} aria-hidden="true" />
        </div>
        <p>{description}</p>
        <div className="workspace-insights__attention-list">
          {examples.slice(0, 3).map((item) => (
            <Link key={item.id} to={activityHref(workspaceId, item.id, item.canonicalPath)}>
              <span>{item.summary}</span>
              <small>{item.dwellLabel}</small>
            </Link>
          ))}
          {examples.length === 0 ? (
            <span className="workspace-insights__empty-line">No activities currently match this condition.</span>
          ) : null}
        </div>
      </article>
    </SettingsCardShell>
  );
}

function StatusFlow({ data }: { data: InsightsV1['statusFlow'] }) {
  const maxFlow = Math.max(1, ...data.map((row) => row.activityCount));
  return (
    <SettingsCardShell>
      <SectionHeading
        icon={BarChart3}
        title="Status flow"
        description="Where active work is accumulating and its median dwell time."
      />
      <div className="workspace-insights__flow">
        {data.map((item) => (
          <div key={item.statusId} className="workspace-insights__flow-row">
            <div>
              <StatusLabel statusName={item.statusName} statusCategory={item.statusCategory} title={item.statusName} />
              <span>
                {item.activityCount} activities · median {item.medianDwellLabel}
              </span>
            </div>
            <div className="workspace-insights__flow-track">
              <span
                style={{
                  width: `${(item.activityCount / maxFlow) * 100}%`,
                  background: statusFlowBarFill(item.statusCategory),
                }}
              />
            </div>
          </div>
        ))}
        {data.length === 0 ? (
          <div className="workspace-insights__empty">No in-flight activities have measurable dwell time yet.</div>
        ) : null}
      </div>
    </SettingsCardShell>
  );
}

function AgingTable({ rows, workspaceId }: { rows: InsightsV1['agingActivities']; workspaceId: string }) {
  return (
    <SettingsCardShell>
      <SectionHeading
        icon={Clock3}
        title="Aging activities"
        description="Active work ordered by time spent in its current status."
        aside={<InsightBadge>{rows.length} activities</InsightBadge>}
      />
      <div className="workspace-insights__table-wrap">
        <table className="workspace-insights__table">
          <thead>
            <tr>
              <th>Activity</th>
              <th>Status</th>
              <th>Days in status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((activity) => (
              <tr key={activity.id}>
                <td>
                  <Link to={activityHref(workspaceId, activity.id, activity.canonicalPath)}>
                    <strong>{activity.summary}</strong>
                    <small>{activity.key}</small>
                  </Link>
                </td>
                <td>
                  <StatusLabel
                    statusName={activity.statusName}
                    statusCategory={activity.statusCategory}
                    color={activity.statusColor}
                    title={activity.statusName}
                  />
                </td>
                <td>
                  <InsightBadge
                    tone={activity.daysInStatus > 7 ? 'danger' : activity.daysInStatus > 3 ? 'warning' : 'neutral'}
                  >
                    {activity.daysInStatus} days
                  </InsightBadge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 ? (
          <div className="workspace-insights__empty">No aging activities in active categories.</div>
        ) : null}
      </div>
    </SettingsCardShell>
  );
}

export default function WorkspaceInsightsView({
  workspaceId,
  workspaceName,
}: {
  workspaceId: string;
  workspaceName?: string;
}) {
  const { state, reload } = useWorkspaceInsights(workspaceId);
  const [view, setView] = useState<InsightView>('overview');

  if (state.status === 'loading' || state.status === 'idle') {
    return (
      <main className="workspace-insights">
        <SettingsCardShell>
          <div className="workspace-insights__state" role="status">
            <RefreshCw size={20} className="workspace-insights__spinner" />
            <strong>Loading workspace insights</strong>
            <span>Calculating delivery health and attention signals…</span>
          </div>
        </SettingsCardShell>
      </main>
    );
  }

  if (state.status === 'error') {
    return (
      <main className="workspace-insights">
        <SettingsCardShell>
          <div className="workspace-insights__state" role="alert">
            <AlertCircle size={22} />
            <strong>Insights could not be loaded</strong>
            <span>{state.message}</span>
            <ActionButton text="Try again" icon={RefreshCw} color="black" onClick={() => void reload()} />
          </div>
        </SettingsCardShell>
      </main>
    );
  }

  if (state.status !== 'ok') return null;
  const data = state.data;

  return (
    <main className="workspace-insights">
      <SettingsHeader
        title="Workspace insights"
        description={`Delivery health, flow and attention signals for ${workspaceName || 'this workspace'}.`}
        extra={
          <div className="workspace-insights__context">
            <InsightBadge>{data.aggregationTimezone}</InsightBadge>
            <span>Last {data.deliveryHealth.windowDays} days</span>
          </div>
        }
      >
        <ActionButton text="Refresh" icon={RefreshCw} onClick={() => void reload()} />
      </SettingsHeader>

      {(data.dataQualityWarnings.length > 0 || data.excludedActivitiesCount > 0) && (
        <div className="workspace-insights__quality" role="status">
          <AlertTriangle size={17} aria-hidden="true" />
          <div>
            <strong>Data quality notice</strong>
            <span>
              {data.dataQualityWarnings.join(' · ') || 'Some records are incomplete.'}
              {data.excludedActivitiesCount > 0
                ? ` ${data.excludedActivitiesCount} activities were excluded from dwell metrics.`
                : ''}
            </span>
          </div>
        </div>
      )}

      <SegmentedTabs<InsightView>
        aria-label="Insight views"
        value={view}
        onChange={setView}
        items={[
          { value: 'overview', label: 'Overview' },
          { value: 'flow', label: 'Flow' },
          { value: 'attention', label: 'Attention' },
        ]}
      />

      <section className="workspace-insights__metrics" aria-label="Delivery health">
        <MetricCard
          label="Median cycle time"
          value={data.deliveryHealth.medianCycleTime.label}
          detail={`Active → done · ${data.deliveryHealth.windowDays}-day window`}
          icon={Clock3}
        />
        <MetricCard
          label="Throughput"
          value={data.deliveryHealth.throughput}
          detail={`Activities completed in ${data.deliveryHealth.windowDays} days`}
          icon={TrendingUp}
        />
        <MetricCard
          label="Median lead time"
          value={data.deliveryHealth.medianLeadTime.label}
          detail={`Created → done · ${data.deliveryHealth.windowDays}-day window`}
          icon={BarChart3}
        />
      </section>

      {view === 'overview' ? (
        <>
          <section className="workspace-insights__attention-grid" aria-label="Attention required">
            <AttentionCard
              label="Blocked"
              count={data.attention.blocked.count}
              description="Activities currently blocked from progressing."
              examples={data.attention.blocked.examples}
              icon={AlertCircle}
              workspaceId={workspaceId}
              tone="danger"
            />
            <AttentionCard
              label="Aging"
              count={data.attention.aging.count}
              description="Active work dwelling longer than the expected threshold."
              examples={data.attention.aging.examples}
              icon={AlertTriangle}
              workspaceId={workspaceId}
              tone="warning"
            />
            <AttentionCard
              label="High priority at risk"
              count={data.attention.highPriorityAtRisk.count}
              description="Important work matching current delivery-risk rules."
              examples={data.attention.highPriorityAtRisk.examples}
              icon={ShieldAlert}
              workspaceId={workspaceId}
              tone="warning"
            />
          </section>

          <section className="workspace-insights__overview-grid">
            <SettingsCardShell>
              <SectionHeading icon={TrendingUp} title="Completion trend" description="Completed activities by day." />
              <div className="workspace-insights__chart">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={data.completionTrend.map((row) => ({
                      day: row.day.slice(5),
                      completed: row.completed,
                    }))}
                  >
                    <CartesianGrid stroke="var(--ng-border)" vertical={false} />
                    <XAxis dataKey="day" stroke="var(--ng-fg-muted)" tickLine={false} />
                    <YAxis stroke="var(--ng-fg-muted)" tickLine={false} allowDecimals={false} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="completed"
                      stroke="var(--ng-primary)"
                      strokeWidth={2}
                      dot={{ fill: 'var(--ng-primary)', r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </SettingsCardShell>
            <StatusFlow data={data.statusFlow} />
          </section>
        </>
      ) : null}

      {view === 'flow' ? (
        <section className="workspace-insights__stack">
          <StatusFlow data={data.statusFlow} />
          <AgingTable rows={data.agingActivities} workspaceId={workspaceId} />
        </section>
      ) : null}

      {view === 'attention' ? (
        <section className="workspace-insights__stack">
          <AgingTable rows={data.agingActivities} workspaceId={workspaceId} />
          <SettingsCardShell>
            <SectionHeading
              icon={ShieldAlert}
              title="High-priority activities"
              description="Important work that may require intervention."
              aside={<InsightBadge tone="warning">{data.highPriorityActivities.length} activities</InsightBadge>}
            />
            <div className="workspace-insights__priority-list">
              {data.highPriorityActivities.map((activity) => (
                <Link key={activity.id} to={activityHref(workspaceId, activity.id, activity.canonicalPath)}>
                  <div>
                    <strong>{activity.summary}</strong>
                    <small>{activity.key}</small>
                  </div>
                  <StatusLabel
                    statusName={activity.statusName}
                    statusCategory={activity.category}
                    title={activity.statusName}
                  />
                </Link>
              ))}
              {data.highPriorityActivities.length === 0 ? (
                <div className="workspace-insights__empty">No high-priority activities currently need attention.</div>
              ) : null}
            </div>
          </SettingsCardShell>
        </section>
      ) : null}
    </main>
  );
}
