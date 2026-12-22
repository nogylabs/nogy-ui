import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarClock,
  ClipboardList,
  Gauge,
  HeartPulse,
  Package,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import SettingsDiscoveryView, {
  type SettingsDiscoveryTile,
} from '../../../shared/components/settings/SettingsDiscoveryView';
import { listForms } from '../../forms/api/forms.api';
import type { EntityCardStat } from '../../../shared/components/entity-card/EntityCard';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

const apiBase = () => getRuntimeApiBase();

function authHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function stat(icon: EntityCardStat['icon'], label: string, value: string | number): EntityCardStat {
  return { icon, label, value };
}

export default function GlobalSettingsHub() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState({
    usersActive: '—',
    usersTotal: '—',
    challengesTotal: '—',
    challengesRunning: '—',
    challengesDraft: '—',
    accessPending: '—',
    formsTotal: '—',
    workerStatus: '—',
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [usersRes, challengesRes, accessRes, formsRes, healthRes] = await Promise.all([
          fetch(`${apiBase()}/api/system/users?lifecycle=all`, {
            credentials: 'include',
            headers: authHeaders(),
          }),
          fetch(`${apiBase()}/api/admin/challenges`, {
            credentials: 'include',
            headers: authHeaders(),
          }),
          fetch(`${apiBase()}/api/access-requests/admin`, {
            credentials: 'include',
            headers: authHeaders(),
          }),
          listForms().catch(() => ({ forms: [] as Array<Record<string, unknown>> })),
          fetch(`${apiBase()}/api/system/worker-health`, {
            credentials: 'include',
            headers: authHeaders(),
          }),
        ]);

        const users = usersRes.ok ? await usersRes.json().catch(() => []) : [];
        const userList = Array.isArray(users) ? users : users?.users || [];
        const active = userList.filter((u: any) => (u.lifecycleStatus || 'ACTIVE') === 'ACTIVE').length;

        const challengesData = challengesRes.ok ? await challengesRes.json().catch(() => ({})) : {};
        const challenges = Array.isArray(challengesData?.challenges) ? challengesData.challenges : [];
        const running = challenges.filter((c: any) => c.status === 'RUNNING').length;
        const draft = challenges.filter((c: any) => c.status === 'DRAFT').length;

        const accessData = accessRes.ok ? await accessRes.json().catch(() => ({})) : {};
        const accessList = Array.isArray(accessData)
          ? accessData
          : accessData?.requests || accessData?.items || [];
        const pending = accessList.filter(
          (r: any) => String(r.status || r.state || '').toUpperCase() === 'PENDING'
        ).length;

        const forms = Array.isArray(formsRes?.forms) ? formsRes.forms : [];

        let workerStatus: string | number = '—';
        if (healthRes.ok) {
          const health = await healthRes.json().catch(() => ({}));
          workerStatus =
            health?.overall ||
            health?.status ||
            (health?.workers ? `${Object.keys(health.workers).length} workers` : 'OK');
        }

        if (!cancelled) {
          setCounts({
            usersActive: String(active),
            usersTotal: String(userList.length),
            challengesTotal: String(challenges.length),
            challengesRunning: String(running),
            challengesDraft: String(draft),
            accessPending: String(pending),
            formsTotal: String(forms.length),
            workerStatus: String(workerStatus),
          });
        }
      } catch {
        /* keep placeholders */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const tiles: SettingsDiscoveryTile[] = useMemo(
    () => [
      {
        id: 'system',
        name: 'System settings',
        description: 'Instance branding, registration, and workspace creation policy.',
        path: '/settings/system',
        icon: <Gauge size={22} />,
        tabGroup: 'SYSTEM',
      },
      {
        id: 'help-centre',
        name: 'Help Centre',
        description: 'Public brand, welcome text, directories and homepage sections.',
        path: '/settings/help-centre',
        icon: <Gauge size={22} />,
        tabGroup: 'SYSTEM',
      },
      {
        id: 'calendar',
        name: 'Working Calendar',
        description: 'Business days and working hours for planning and time tracking.',
        path: '/settings/working-calendar',
        icon: <CalendarClock size={22} />,
        tabGroup: 'SYSTEM',
      },
      {
        id: 'notifications',
        name: 'Notifications & email',
        description: 'Outbound email and notification delivery settings.',
        path: '/settings/notifications',
        icon: <Bell size={22} />,
        tabGroup: 'SYSTEM',
      },
      {
        id: 'worker',
        name: 'Worker health',
        description: 'Background worker status and lease health.',
        path: '/settings/worker-health',
        icon: <HeartPulse size={22} />,
        tabGroup: 'SYSTEM',
        stats: [stat(HeartPulse, 'Status', counts.workerStatus)],
      },
      {
        id: 'users',
        name: 'Manage Users',
        description: 'Active accounts, archive, and anonymization.',
        path: '/settings/users',
        icon: <Users size={22} />,
        tabGroup: 'USERS',
        stats: [
          stat(Users, 'Active', counts.usersActive),
          stat(Users, 'Total', counts.usersTotal),
        ],
      },
      {
        id: 'forms',
        name: 'Forms',
        description: 'Admin forms catalogue and publish state.',
        path: '/settings/forms',
        icon: <ClipboardList size={22} />,
        tabGroup: 'SYSTEM',
        stats: [stat(ClipboardList, 'Forms', counts.formsTotal)],
      },
      {
        id: 'challenges',
        name: 'Challenges',
        description: 'Event challenges and presenter sessions.',
        path: '/settings/challenges',
        icon: <Trophy size={22} />,
        tabGroup: 'USERS',
        stats: [
          stat(Trophy, 'Total', counts.challengesTotal),
          stat(Trophy, 'Running', counts.challengesRunning),
          stat(Trophy, 'Draft', counts.challengesDraft),
        ],
      },
      {
        id: 'access',
        name: 'Access Requests',
        description: 'Pending signup and access approvals.',
        path: '/settings/access-requests',
        icon: <UserPlus size={22} />,
        tabGroup: 'USERS',
        stats: [stat(UserPlus, 'Pending', counts.accessPending)],
      },
      {
        id: 'apps',
        name: 'Manage apps',
        description: 'Installed apps and marketplace connectors.',
        path: '/settings/apps',
        icon: <Package size={22} />,
        tabGroup: 'SYSTEM',
      },
    ],
    [counts]
  );

  return (
    <SettingsDiscoveryView
      title="Global Settings"
      description="Browse instance-wide administration areas. Open a tile to configure that area."
      tiles={tiles}
      loading={loading}
      tabs={[
        { value: 'ALL', label: 'All' },
        { value: 'SYSTEM', label: 'System', icon: Gauge },
        { value: 'USERS', label: 'Users', icon: Users },
      ]}
      onOpen={(path) => navigate(path)}
    />
  );
}
