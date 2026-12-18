import type { LucideIcon } from 'lucide-react';
import {
  Archive,
  BookOpen,
  Briefcase,
  ChartGantt,
  ClipboardList,
  CopyPlus,
  Eye,
  Globe,
  Home,
  LineChart,
  ListTodo,
  Palette,
  Presentation,
  Settings as SettingsIcon,
  Users,
} from 'lucide-react';
import type { WorkspaceCapabilities } from '../../capabilities/workspace-capabilities.types';
import { workspaceBoardNavPath } from '../../../domains/boards/scrum/lib/scrum-board-url';
import { getBoardIconComponent } from '../../../domains/boards/shared/boardTypeCatalog';

export type WorkspaceMenuBoard = {
  id: string;
  name: string;
  type: string;
};

export type WorkspaceMenuItem =
  | {
      kind: 'link';
      id: string;
      label: string;
      to: string;
      icon: LucideIcon;
      matchPrefix?: string;
    }
  | {
      kind: 'board';
      id: string;
      label: string;
      to: string;
      icon: LucideIcon;
    }
  | {
      kind: 'action';
      id: string;
      label: string;
      icon: LucideIcon;
      action: 'create-board';
    }
  | { kind: 'separator'; id: string };

export type BuildWorkspaceMenuArgs = {
  workspaceId: string;
  workspaceType: string | undefined;
  caps: WorkspaceCapabilities | undefined;
  boards: WorkspaceMenuBoard[];
  scrumActiveSprintMap: Map<string, boolean>;
  /** When false, portal configuration links are omitted (P1 before P2). */
  configurationRoutesEnabled?: boolean;
};

function configPath(workspaceId: string, kind: 'wiki' | 'support', section: string): string {
  return `/workspaces/${workspaceId}/settings/configuration/${kind}/${section}`;
}

function capsReady(caps: WorkspaceCapabilities | undefined): boolean {
  return caps != null;
}

/** Missing or loading capabilities deny management links. */
function canManagePortals(caps: WorkspaceCapabilities | undefined): boolean {
  if (!capsReady(caps)) return false;
  return caps!.canManagePortals === true;
}

function canAccessSettings(caps: WorkspaceCapabilities | undefined): boolean {
  if (!capsReady(caps)) return false;
  return caps!.canAccessWorkspaceSettings === true;
}

function appendBoards(
  items: WorkspaceMenuItem[],
  args: BuildWorkspaceMenuArgs,
): void {
  items.push({ kind: 'separator', id: 'boards-sep' });
  for (const board of args.boards) {
    items.push({
      kind: 'board',
      id: `board-${board.id}`,
      label: board.name,
      to: workspaceBoardNavPath(args.workspaceId, board, args.scrumActiveSprintMap.get(board.id)),
      icon: getBoardIconComponent(board.type),
    });
  }
  if (args.caps?.canManageBoards) {
    items.push({
      kind: 'action',
      id: 'create-board',
      label: 'Create Board',
      icon: CopyPlus,
      action: 'create-board',
    });
  }
}

function appendSettingsTail(items: WorkspaceMenuItem[], args: BuildWorkspaceMenuArgs): void {
  const showForms = canAccessSettings(args.caps);
  const showSettings = canAccessSettings(args.caps);
  const showArchive = args.caps?.canViewArchive === true;
  if (args.caps?.canManageBoards || showForms || showSettings) {
    items.push({ kind: 'separator', id: 'settings-sep' });
  }
  if (showForms) {
    items.push({
      kind: 'link',
      id: 'forms',
      label: 'Forms',
      to: `/workspaces/${args.workspaceId}/forms`,
      icon: ClipboardList,
    });
  }
  if (showSettings) {
    items.push({
      kind: 'link',
      id: 'settings',
      label: 'Settings',
      to: `/workspaces/${args.workspaceId}/settings`,
      icon: SettingsIcon,
      matchPrefix: `/workspaces/${args.workspaceId}/settings`,
    });
  }
  if (showArchive) {
    const total = args.caps?.archiveCounts?.total;
    items.push({
      kind: 'link',
      id: 'archive',
      label:
        typeof total === 'number' && total > 0 ? `Archive (${total})` : 'Archive',
      to: `/workspaces/${args.workspaceId}/archive`,
      icon: Archive,
    });
  }
}

function buildDocumentationMenu(args: BuildWorkspaceMenuArgs): WorkspaceMenuItem[] {
  const wid = args.workspaceId;
  const items: WorkspaceMenuItem[] = [
    {
      kind: 'link',
      id: 'wiki',
      label: 'Wiki',
      to: `/workspaces/${wid}/wiki`,
      icon: BookOpen,
      matchPrefix: `/workspaces/${wid}/wiki`,
    },
  ];
  if (args.configurationRoutesEnabled && canManagePortals(args.caps)) {
    items.push(
      {
        kind: 'link',
        id: 'published-content',
        label: 'Published content',
        to: configPath(wid, 'wiki', 'published-content'),
        icon: Eye,
        matchPrefix: configPath(wid, 'wiki', 'published-content'),
      },
      {
        kind: 'link',
        id: 'audience',
        label: 'Audience',
        to: configPath(wid, 'wiki', 'audience'),
        icon: Users,
        matchPrefix: configPath(wid, 'wiki', 'audience'),
      },
    );
  }
  if (args.caps?.canViewWhiteboard !== false) {
    items.push({
      kind: 'link',
      id: 'whiteboards',
      label: 'Whiteboards',
      to: `/workspaces/${wid}/whiteboards`,
      icon: Presentation,
      matchPrefix: `/workspaces/${wid}/whiteboards`,
    });
  }
  items.push({
    kind: 'link',
    id: 'activities',
    label: 'Activities',
    to: `/workspaces/${wid}/activities`,
    icon: ListTodo,
    matchPrefix: `/workspaces/${wid}/activities`,
  });
  appendBoards(items, args);
  if (args.configurationRoutesEnabled && canManagePortals(args.caps)) {
    items.push(
      {
        kind: 'link',
        id: 'appearance',
        label: 'Appearance',
        to: configPath(wid, 'wiki', 'appearance'),
        icon: Palette,
        matchPrefix: configPath(wid, 'wiki', 'appearance'),
      },
      {
        kind: 'link',
        id: 'address-domains',
        label: 'Address & domains',
        to: configPath(wid, 'wiki', 'address-domains'),
        icon: Globe,
        matchPrefix: configPath(wid, 'wiki', 'address-domains'),
      },
    );
  }
  appendSettingsTail(items, args);
  return items;
}

function buildServiceDeskMenu(args: BuildWorkspaceMenuArgs): WorkspaceMenuItem[] {
  const wid = args.workspaceId;
  const items: WorkspaceMenuItem[] = [
    {
      kind: 'link',
      id: 'activities',
      label: 'Activities',
      to: `/workspaces/${wid}/activities`,
      icon: ListTodo,
      matchPrefix: `/workspaces/${wid}/activities`,
    },
    {
      kind: 'link',
      id: 'wiki',
      label: 'Wiki',
      to: `/workspaces/${wid}/wiki`,
      icon: BookOpen,
      matchPrefix: `/workspaces/${wid}/wiki`,
    },
  ];
  if (args.caps?.canViewWhiteboard !== false) {
    items.push({
      kind: 'link',
      id: 'whiteboards',
      label: 'Whiteboards',
      to: `/workspaces/${wid}/whiteboards`,
      icon: Presentation,
      matchPrefix: `/workspaces/${wid}/whiteboards`,
    });
  }
  appendBoards(items, args);
  if (args.configurationRoutesEnabled && canManagePortals(args.caps)) {
    items.push(
      {
        kind: 'link',
        id: 'customers-access',
        label: 'Customers & access',
        to: configPath(wid, 'support', 'customers-access'),
        icon: Users,
        matchPrefix: configPath(wid, 'support', 'customers-access'),
      },
      {
        kind: 'link',
        id: 'customer-home',
        label: 'Customer home',
        to: configPath(wid, 'support', 'customer-home'),
        icon: Home,
        matchPrefix: configPath(wid, 'support', 'customer-home'),
      },
      {
        kind: 'link',
        id: 'appearance',
        label: 'Appearance',
        to: configPath(wid, 'support', 'appearance'),
        icon: Palette,
        matchPrefix: configPath(wid, 'support', 'appearance'),
      },
      {
        kind: 'link',
        id: 'overview',
        label: 'Overview',
        to: configPath(wid, 'support', 'overview'),
        icon: Eye,
        matchPrefix: configPath(wid, 'support', 'overview'),
      },
      {
        kind: 'link',
        id: 'address-domains',
        label: 'Address & domains',
        to: configPath(wid, 'support', 'address-domains'),
        icon: Globe,
        matchPrefix: configPath(wid, 'support', 'address-domains'),
      },
    );
  }
  appendSettingsTail(items, args);
  return items;
}

function buildDefaultMenu(args: BuildWorkspaceMenuArgs): WorkspaceMenuItem[] {
  const wid = args.workspaceId;
  const items: WorkspaceMenuItem[] = [
    {
      kind: 'link',
      id: 'activities',
      label: 'Activities',
      to: `/workspaces/${wid}/activities`,
      icon: ListTodo,
      matchPrefix: `/workspaces/${wid}/activities`,
    },
    {
      kind: 'link',
      id: 'insights',
      label: 'Insights',
      to: `/workspaces/${wid}/insights`,
      icon: LineChart,
      matchPrefix: `/workspaces/${wid}/insights`,
    },
    {
      kind: 'link',
      id: 'plan',
      label: 'Plan',
      to: `/workspaces/${wid}/plan`,
      icon: ChartGantt,
      matchPrefix: `/workspaces/${wid}/plan`,
    },
    {
      kind: 'link',
      id: 'wiki',
      label: 'Wiki',
      to: `/workspaces/${wid}/wiki`,
      icon: BookOpen,
      matchPrefix: `/workspaces/${wid}/wiki`,
    },
  ];
  if (args.caps?.canViewWhiteboard !== false) {
    items.push({
      kind: 'link',
      id: 'whiteboards',
      label: 'Whiteboards',
      to: `/workspaces/${wid}/whiteboards`,
      icon: Presentation,
      matchPrefix: `/workspaces/${wid}/whiteboards`,
    });
  }
  if (args.workspaceType === 'PORTFOLIO') {
    items.push({
      kind: 'link',
      id: 'child-workspaces',
      label: 'Child Workspaces',
      to: `/workspaces/${wid}/child-workspaces`,
      icon: Briefcase,
      matchPrefix: `/workspaces/${wid}/child-workspaces`,
    });
  }
  appendBoards(items, args);
  appendSettingsTail(items, args);
  return items;
}

export function buildWorkspaceMenu(args: BuildWorkspaceMenuArgs): WorkspaceMenuItem[] {
  const type = args.workspaceType;
  if (type === 'DOCUMENTATION') return buildDocumentationMenu(args);
  if (type === 'SERVICE_DESK') return buildServiceDeskMenu(args);
  return buildDefaultMenu(args);
}

export function isWorkspaceMenuItemActive(
  item: WorkspaceMenuItem,
  pathname: string,
): boolean {
  if (item.kind === 'separator' || item.kind === 'action') return false;
  const prefix = item.kind === 'link' ? item.matchPrefix || item.to : item.to;
  if (pathname === prefix || pathname === item.to) return true;
  if (prefix && pathname.startsWith(prefix + '/')) return true;
  // Settings must not stay active on configuration routes when a portal section is selected
  if (item.id === 'settings') {
    return (
      pathname.startsWith(`/workspaces/`) &&
      pathname.includes('/settings') &&
      !pathname.includes('/settings/configuration')
    );
  }
  return false;
}
