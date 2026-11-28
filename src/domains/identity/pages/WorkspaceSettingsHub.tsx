import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Grid2x2,
  ListTree,
  Mail,
  Mails,
  Monitor,
  Replace,
  Shield,
  SlidersHorizontal,
  Table2,
  Workflow,
} from 'lucide-react';
import SettingsDiscoveryView, {
  type SettingsDiscoveryTile,
} from '../../../shared/components/settings/SettingsDiscoveryView';
import type { EntityCardStat } from '../../../shared/components/entity-card/EntityCard';

const apiBase = () => (window as any)._env_?.REACT_APP_API_BASE_URL as string;

function authHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function stat(icon: EntityCardStat['icon'], label: string, value: string | number): EntityCardStat {
  return { icon, label, value };
}

async function countJsonArray(path: string): Promise<number | null> {
  try {
    const res = await fetch(`${apiBase()}${path}`, {
      credentials: 'include',
      headers: authHeaders(),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (Array.isArray(data)) return data.length;
    if (Array.isArray(data?.items)) return data.items.length;
    if (Array.isArray(data?.workspaces)) return data.workspaces.length;
    return null;
  } catch {
    return null;
  }
}

export default function WorkspaceSettingsHub() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const entries: Array<[string, string]> = [
        ['workspaces', '/api/workspaces'],
        ['types', '/api/workspace-settings/activity-types'],
        ['typeSchemes', '/api/workspace-settings/activity-schemes'],
        ['flows', '/api/workspace-settings/activity-flows'],
        ['flowSchemes', '/api/workspace-settings/activity-flow-schemas'],
        ['fields', '/api/workspace-settings/fields'],
        ['fieldSchemes', '/api/workspace-settings/activity-field-schemes'],
        ['screens', '/api/workspace-settings/screens'],
        ['screenSchemes', '/api/workspace-settings/screen-schemes'],
        ['statuses', '/api/workspace-settings/activity-statuses'],
        ['permissionSchemes', '/api/workspace-settings/permission-schemes'],
      ];

      // field schemes path may be /field-schemes
      const next: Record<string, string> = {};
      await Promise.all(
        entries.map(async ([key, path]) => {
          let n = await countJsonArray(path);
          if (n === null && key === 'fieldSchemes') {
            n = await countJsonArray('/api/workspace-settings/field-schemes');
          }
          if (n === null && key === 'permissionSchemes') {
            n = await countJsonArray('/api/permission-schemes');
          }
          next[key] = n === null ? '—' : String(n);
        })
      );
      if (!cancelled) {
        setCounts(next);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const tiles: SettingsDiscoveryTile[] = useMemo(
    () => [
      {
        id: 'workspaces',
        name: 'Manage workspaces',
        description: 'Create, archive, and administer workspaces.',
        path: '/settings/workspaces',
        icon: <Briefcase size={22} />,
        tabGroup: 'TYPES',
        stats: [stat(Briefcase, 'Workspaces', counts.workspaces || '—')],
      },
      {
        id: 'types',
        name: 'Activity types',
        description: 'Catalogue of activity types available to schemes.',
        path: '/settings/activity-types',
        icon: <Grid2x2 size={22} />,
        tabGroup: 'TYPES',
        stats: [stat(Grid2x2, 'Types', counts.types || '—')],
      },
      {
        id: 'type-schemes',
        name: 'Activity type schemes',
        description: 'Hierarchy levels and type assignments per scheme.',
        path: '/settings/activity-schemes',
        icon: <ListTree size={22} />,
        tabGroup: 'TYPES',
        stats: [stat(ListTree, 'Schemes', counts.typeSchemes || '—')],
      },
      {
        id: 'flows',
        name: 'Activity Flows',
        description: 'Published and draft workflow definitions.',
        path: '/settings/activity-flows',
        icon: <Replace size={22} />,
        tabGroup: 'FLOWS',
        stats: [stat(Replace, 'Flows', counts.flows || '—')],
      },
      {
        id: 'flow-schemes',
        name: 'Activity Flow Schemes',
        description: 'Map activity types to flows for workspaces.',
        path: '/settings/activity-flow-schemes',
        icon: <ListTree size={22} />,
        tabGroup: 'FLOWS',
        stats: [stat(ListTree, 'Schemes', counts.flowSchemes || '—')],
      },
      {
        id: 'fields',
        name: 'Activity Fields',
        description: 'Field definitions used on screens and schemes.',
        path: '/settings/activity-fields',
        icon: <Table2 size={22} />,
        tabGroup: 'FIELDS',
        stats: [stat(Table2, 'Fields', counts.fields || '—')],
      },
      {
        id: 'field-schemes',
        name: 'Activity Field Schemes',
        description: 'Bundles of fields assigned through screen schemes.',
        path: '/settings/activity-field-schemes',
        icon: <ListTree size={22} />,
        tabGroup: 'FIELDS',
        stats: [stat(ListTree, 'Schemes', counts.fieldSchemes || '—')],
      },
      {
        id: 'field-defaults',
        name: 'Default field settings',
        description: 'System default priority and field defaults.',
        path: '/settings/activity-fields/default',
        icon: <SlidersHorizontal size={22} />,
        tabGroup: 'FIELDS',
      },
      {
        id: 'screens',
        name: 'Activity Screens',
        description: 'Form layouts shown when creating or editing activities.',
        path: '/settings/activity-screens',
        icon: <Monitor size={22} />,
        tabGroup: 'SCREENS',
        stats: [stat(Monitor, 'Screens', counts.screens || '—')],
      },
      {
        id: 'screen-schemes',
        name: 'Activity Screen Schemes',
        description: 'Map activity types to screens.',
        path: '/settings/activity-screen-schemes',
        icon: <ListTree size={22} />,
        tabGroup: 'SCREENS',
        stats: [stat(ListTree, 'Schemes', counts.screenSchemes || '—')],
      },
      {
        id: 'notif-defaults',
        name: 'Notification defaults',
        description: 'Default workspace notification role matrix.',
        path: '/settings/notifications/default',
        icon: <Mail size={22} />,
        tabGroup: 'NOTIFY',
      },
      {
        id: 'notif-templates',
        name: 'Notification templates',
        description: 'Email and in-app notification templates.',
        path: '/settings/notifications/templates',
        icon: <Mails size={22} />,
        tabGroup: 'NOTIFY',
      },
      {
        id: 'notif-schemes',
        name: 'Notification schemes',
        description: 'Notification scheme catalogue.',
        path: '/settings/notifications/schemes',
        icon: <ListTree size={22} />,
        tabGroup: 'NOTIFY',
      },
      {
        id: 'statuses',
        name: 'Activity Statuses',
        description: 'Status catalogue used by flows.',
        path: '/settings/activity-statuses',
        icon: <Workflow size={22} />,
        tabGroup: 'STATUS',
        stats: [stat(Workflow, 'Statuses', counts.statuses || '—')],
      },
      {
        id: 'permissions',
        name: 'Permission Schemes',
        description: 'Workspace permission scheme definitions.',
        path: '/settings/permission-schemes',
        icon: <Shield size={22} />,
        tabGroup: 'STATUS',
        stats: [stat(Shield, 'Schemes', counts.permissionSchemes || '—')],
      },
    ],
    [counts]
  );

  return (
    <SettingsDiscoveryView
      title="Workspace Settings"
      description="Configuration areas that shape workspaces, schemes, flows, fields, and screens. Open a tile to manage that catalogue."
      tiles={tiles}
      loading={loading}
      searchPlaceholder="Search workspace settings…"
      tabs={[
        { value: 'ALL', label: 'All' },
        { value: 'TYPES', label: 'Types', icon: Grid2x2 },
        { value: 'FLOWS', label: 'Flows', icon: Replace },
        { value: 'FIELDS', label: 'Fields', icon: Table2 },
        { value: 'SCREENS', label: 'Screens', icon: Monitor },
        { value: 'NOTIFY', label: 'Notify', icon: Mail },
        { value: 'STATUS', label: 'Status', icon: Workflow },
      ]}
      onOpen={(path) => navigate(path)}
    />
  );
}
