import { activityHref } from '../../../shared/routing/readable-path';
import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Briefcase,
  ClipboardList,
  Filter,
  FolderCode,
  FolderClock,
  FolderDot,
  FolderGit2,
  FolderRoot,
  Plus,
  Star,
  TrendingUp,
  Users,
} from 'lucide-react';

import CreateActivityModal from '../../activities/components/CreateActivityModal';
import QuickActivitiesPanel from '../../activities/components/quick-activities/QuickActivitiesPanel';
import ActionButton from '../../../shared/components/ActionButton';
import { showToast } from '../../../shared/components/toast';
import { workspaceLandingPath } from '../lib/workspaceLandingPath';

type ApiWorkspaceRow = {
  canonicalPath?: string;
  id: string;
  name: string;
  slug: string;
  type: string;
  createdAt: string;
  activitiesCount: number;
  activeCount: number;
};

type ApiRecentActivity = {
  activityKey: string;
  title: string;
  workspaceId: string;
  workspaceName: string;
  statusName: string;
  statusColor: string | null;
  statusCategory: string;
  assignee: {
    id: string;
    email: string;
    fullName: string | null;
    avatarFileId?: string | null;
    avatarVersion?: string | null;
    avatarUrl?: string | null;
  } | null;
  updatedAtIso: string;
  completedAtIso: string | null;
};

type HomeSummary = {
  workspaceCount: number;
  totalActivities: number;
  activeActivities: number;
  activeUsers: number;
  completedThisWeek: number;
  statFooters: {
    totalActivitiesPercent: number;
    workspacesDelta: number;
    activeUsersDelta: number;
    completedWeekPercent: number;
  };
  topWorkspaces: ApiWorkspaceRow[];
  recentActivities: ApiRecentActivity[];
};

function getWorkspaceIcon(type: string, size = 18) {
  switch (type) {
    case 'DEVELOPMENT':
      return <FolderCode size={size} />;
    case 'PROGRAM':
      return <FolderGit2 size={size} />;
    case 'PORTFOLIO':
      return <FolderRoot size={size} />;
    case 'CUSTOM':
      return <FolderDot size={size} />;
    case 'SERVICE_DESK':
      return <FolderClock size={size} />;
    default:
      return <FolderCode size={size} />;
  }
}

function startOfWeekMondayLocal(d: Date) {
  const day = d.getDay(); // 0..6, Sun..Sat
  const diffFromMonday = (day + 6) % 7; // Mon=0 ... Sun=6
  const start = new Date(d);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - diffFromMonday);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return { start, end };
}

const ROLL_MS = 30 * 86_400_000;

function rollingActivityWindow(now: Date) {
  const rollCurEnd = now;
  const rollCurStart = new Date(now.getTime() - ROLL_MS);
  const rollPrevStart = new Date(rollCurStart.getTime() - ROLL_MS);
  return { rollCurStart, rollCurEnd, rollPrevStart };
}

function formatFooterPercent(pct: number) {
  if (pct === 0) return '+0%';
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct}%`;
}

function formatFooterInt(n: number) {
  if (n === 0) return '+0';
  const sign = n > 0 ? '+' : '';
  return `${sign}${n}`;
}

function CardShell({
  children,
  style,
}: {
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        border: '1px solid #EAECF0',
        background: 'var(--ng-surface-panel, #fff)',
        borderRadius: 10,
        boxShadow: '0 1px 0 rgba(0,0,0,0.02)',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const [createOpen, setCreateOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<HomeSummary | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
        const now = new Date();
        const { start, end } = startOfWeekMondayLocal(now);
        const { rollCurStart, rollCurEnd, rollPrevStart } = rollingActivityWindow(now);
        const params = new URLSearchParams({
          completedWeekStart: start.toISOString(),
          completedWeekEnd: end.toISOString(),
          rollCurStart: rollCurStart.toISOString(),
          rollCurEnd: rollCurEnd.toISOString(),
          rollPrevStart: rollPrevStart.toISOString(),
        });

        const response = await fetch(`${base}/api/home/summary?${params}`, {
          credentials: 'include',
        });

        if (!response.ok) {
          throw new Error(`Failed to load home summary (${response.status})`);
        }

        const data = (await response.json()) as HomeSummary;
        if (!cancelled) setSummary(data);
      } catch (e: any) {
        console.error(e);
        if (!cancelled) setError(e?.message || 'Failed to load home summary');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = useMemo(() => {
    const s = summary;
    const activeUsers =
      s?.activeUsers ??
      (s as HomeSummary & { teamMembers?: number } | null)?.teamMembers ??
      0;
    const activeUsersDelta =
      s?.statFooters.activeUsersDelta ??
      (s?.statFooters as { teamDelta?: number } | undefined)?.teamDelta ??
      0;
    const StatsIcon = {
      Activity,
      Users,
      Briefcase,
      TrendingUp,
    };

    const foot = s?.statFooters;

    return [
      {
        title: 'Total Activities',
        value: s ? String(s.totalActivities) : '—',
        extraHint: null as string | null,
        deltaText: foot ? formatFooterPercent(foot.totalActivitiesPercent) : '—',
        deltaNonNegative: foot ? foot.totalActivitiesPercent >= 0 : false,
        icon: StatsIcon.Activity,
        color: '#1D4ED8',
      },
      {
        title: 'Active Workspaces',
        value: s ? String(s.workspaceCount) : '—',
        extraHint: null as string | null,
        deltaText: foot ? formatFooterInt(foot.workspacesDelta) : '—',
        deltaNonNegative: foot ? foot.workspacesDelta >= 0 : false,
        icon: StatsIcon.Briefcase,
        color: '#6D28D9',
      },
      {
        title: 'Active Users',
        value: s ? String(activeUsers) : '—',
        extraHint: null as string | null,
        deltaText: foot ? formatFooterInt(activeUsersDelta) : '—',
        deltaNonNegative: foot ? activeUsersDelta >= 0 : false,
        icon: StatsIcon.Users,
        color: '#027A48',
      },
      {
        title: 'Completed This Week',
        value: s ? String(s.completedThisWeek) : '—',
        extraHint: null as string | null,
        deltaText: foot ? formatFooterPercent(foot.completedWeekPercent) : '—',
        deltaNonNegative: foot ? foot.completedWeekPercent >= 0 : false,
        icon: StatsIcon.TrendingUp,
        color: '#B54708',
      },
    ];
  }, [summary]);

  const buttonStyle: CSSProperties = {
    background: 'transparent',
    border: '1px solid #EAECF0',
    borderRadius: 8,
    padding: '10px 12px',
    cursor: 'pointer',
    color: '#111827',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 13,
    fontWeight: 600,
  };

  const sectionTitleStyle: CSSProperties = {
    fontSize: 14,
    fontWeight: 700,
    color: '#111827',
    marginBottom: 2,
  };

  const sectionSubtitleStyle: CSSProperties = {
    fontSize: 12,
    color: '#667085',
    marginBottom: 10,
  };

  const pageStyle: CSSProperties = {
    padding: '24px 32px',
    height: '100%',
    overflow: 'auto',
  };

  const iconTileStyle: CSSProperties = {
    width: 40,
    height: 40,
    borderRadius: 10,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    border: '1px solid rgba(17,24,39,0.05)',
    background: '#F8FAFC',
  };

  if (loading) {
    return <div style={{ ...pageStyle }}>Loading home…</div>;
  }

  if (error || !summary) {
    return (
      <div style={{ ...pageStyle }}>
        <div style={{ fontWeight: 800, color: '#111827', marginBottom: 6 }}>Couldn’t load Home</div>
        <div style={{ color: '#667085', fontSize: 13 }}>{error || 'Unknown error'}</div>
      </div>
    );
  }

  return (
    <div style={pageStyle}>
      <div style={{ padding: 0, maxWidth: 1180, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 700, color: '#111827', marginBottom: 2 }}>Welcome back!</div>
          <div style={{ fontSize: 13, color: '#667085' }}>Here's what's happening with your projects today.</div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12 }}>
          {stats.map((s) => {
            const Icon = s.icon;
            return (
              <CardShell key={s.title} style={{ padding: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#344054' }}>{s.title}</div>
                  <Icon size={18} color={s.color} />
                </div>
                <div style={{ fontSize: 24, fontWeight: 800, color: '#111827', lineHeight: '28px' }}>{s.value}</div>
                {s.extraHint ? (
                  <div style={{ marginTop: 6, fontSize: 12, color: '#667085' }}>{s.extraHint}</div>
                ) : null}
                <div style={{ marginTop: s.extraHint ? 4 : 6, fontSize: 12, color: '#667085' }}>
                  <span
                    style={{
                      color: s.deltaNonNegative ? '#16A34A' : '#667085',
                      fontWeight: 700,
                    }}
                  >
                    {s.deltaText}
                  </span>{' '}
                  from last month
                </div>
              </CardShell>
            );
          })}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
          <CardShell>
            <div style={{ padding: 16 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={sectionTitleStyle}>My Workspaces</div>
                  <div style={sectionSubtitleStyle}>Quick access to your workspaces</div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/home/workspaces')}
                  style={{
                    border: '1px solid #D0D5DD',
                    background: 'var(--ng-surface-panel, #fff)',
                    borderRadius: 8,
                    padding: '8px 10px',
                    fontSize: 12,
                    fontWeight: 800,
                    color: '#344054',
                    cursor: 'pointer',
                    flexShrink: 0,
                    whiteSpace: 'nowrap',
                  }}
                >
                  View all
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {summary.topWorkspaces.length === 0 ? (
                  <div style={{ fontSize: 13, color: '#667085' }}>No workspaces yet.</div>
                ) : (
                  summary.topWorkspaces.map((ws) => {
                    return (
                      <div
                        key={ws.id}
                        onClick={() => navigate(workspaceLandingPath(ws.id, ws.type, ws.canonicalPath))}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: 12,
                          border: '1px solid #EAECF0',
                          borderRadius: 10,
                          cursor: 'pointer',
                          background: 'var(--ng-surface-panel, #fff)',
                        }}
                        role="button"
                        tabIndex={0}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                          <div style={iconTileStyle}>{getWorkspaceIcon(ws.type, 18)}</div>
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: 14,
                                fontWeight: 700,
                                color: '#111827',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {ws.name}
                            </div>
                            <div style={{ fontSize: 12, color: '#667085' }}>{ws.activitiesCount} activities</div>
                          </div>
                        </div>
                        <div
                          style={{
                            border: '1px solid #D0D5DD',
                            borderRadius: 999,
                            padding: '6px 10px',
                            fontSize: 12,
                            fontWeight: 700,
                            color: '#344054',
                            background: '#F8FAFC',
                            flexShrink: 0,
                          }}
                        >
                          {ws.activeCount} active
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </CardShell>

          <QuickActivitiesPanel
            title="Recent Activities"
            subtitle="Latest updates across your workspaces"
            viewAllHref="/home/search?sort=updatedAt%3Adesc"
            maxRows={3}
            activities={summary.recentActivities}
          />
        </div>

        <CardShell>
          <div style={{ padding: 16 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
                marginBottom: 2,
              }}
            >
              <div style={{ ...sectionTitleStyle, marginBottom: 0 }}>Quick Actions</div>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 10,
                  justifyContent: 'flex-end',
                  flex: '1 1 240px',
                }}
              >
                <ActionButton text="Create Activity" icon={Plus} color="gray" enabled onClick={() => setCreateOpen(true)} />

                <ActionButton text="Workspaces" icon={Briefcase} color="gray" enabled onClick={() => navigate('/home/workspaces')} />

                <ActionButton text="My Work" icon={ClipboardList} color="gray" enabled onClick={() => navigate('/home/my-work')} />

                <ActionButton text="Favorites" icon={Star} color="gray" enabled onClick={() => navigate('/home/favorites')} />

                <ActionButton text="Filters" icon={Filter} color="gray" enabled onClick={() => navigate('/home/filters')} />
              </div>
            </div>
            <div style={{ ...sectionSubtitleStyle, marginTop: 6, marginBottom: 0 }}>
              Shortcuts to common tasks
            </div>
          </div>
        </CardShell>
      </div>

      <CreateActivityModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSuccess={(payload) => {
          setCreateOpen(false);
          showToast({
            variant: 'green',
            durationMs: 120000,
            icon: payload.activityTypeIcon ? { name: payload.activityTypeIcon } : { name: 'CircleCheck' },
            title: payload.key,
            message: payload.summary,
            reporter: payload.reporter,
            navigateTo: activityHref(payload.workspaceId, payload.activityId, payload.canonicalPath),
          });
        }}
      />
    </div>
  );
}
