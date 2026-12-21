import type { LucideIcon } from 'lucide-react';
import {
  Archive,
  BookOpen,
  Briefcase,
  ChartGantt,
  ClipboardList,
  CopyPlus,
  Eye,
  LineChart,
  ListTodo,
  Presentation,
  Settings as SettingsIcon,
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
  | { kind: 'separator'; id: string }
  | { kind: 'section'; id: string; label: string; defaultCollapsed: boolean };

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

function canAccessDeskCustomers(caps: WorkspaceCapabilities | undefined): boolean {
  if (!capsReady(caps)) return false;
  return caps!.canAccessDeskCustomers === true;
}

function canViewPortalSettings(caps: WorkspaceCapabilities | undefined): boolean {
  if (!capsReady(caps)) return false;
  return caps!.canViewPortalSettings === true;
}

function canAccessSettings(caps: WorkspaceCapabilities | undefined): boolean {
  if (!capsReady(caps)) return false;
  return caps!.canAccessWorkspaceSettings === true;
}

function section(id: string, label: string, defaultCollapsed = false): WorkspaceMenuItem {
  return { kind: 'section', id, label, defaultCollapsed };
}

function boardItems(args: BuildWorkspaceMenuArgs, includeCreate: boolean): WorkspaceMenuItem[] {
  const items: WorkspaceMenuItem[] = [];
  for (const board of args.boards) {
    items.push({
      kind: 'board',
      id: `board-${board.id}`,
      label: board.name,
      to: workspaceBoardNavPath(args.workspaceId, board, args.scrumActiveSprintMap.get(board.id)),
      icon: getBoardIconComponent(board.type),
    });
  }
  if (includeCreate && args.caps?.canManageBoards) {
    items.push({
      kind: 'action',
      id: 'create-board',
      label: 'Create Board',
      icon: CopyPlus,
      action: 'create-board',
    });
  }
  return items;
}

function administrationItems(args: BuildWorkspaceMenuArgs): WorkspaceMenuItem[] {
  const items: WorkspaceMenuItem[] = [];
  if (canAccessSettings(args.caps)) {
    items.push({
      kind: 'link',
      id: 'forms',
      label: 'Forms',
      to: `/workspaces/${args.workspaceId}/forms`,
      icon: ClipboardList,
    });
    items.push({
      kind: 'link',
      id: 'settings',
      label: 'Workspace settings',
      to: `/workspaces/${args.workspaceId}/settings`,
      icon: SettingsIcon,
      matchPrefix: `/workspaces/${args.workspaceId}/settings`,
    });
  }
  if (args.caps?.canViewArchive === true) {
    const total = args.caps?.archiveCounts?.total;
    items.push({
      kind: 'link',
      id: 'archive',
      label: typeof total === 'number' && total > 0 ? `Archive (${total})` : 'Archive',
      to: `/workspaces/${args.workspaceId}/archive`,
      icon: Archive,
    });
  }
  return items;
}

function appendSection(items: WorkspaceMenuItem[], heading: WorkspaceMenuItem, children: WorkspaceMenuItem[]) {
  if (!children.length) return;
  items.push(heading, ...children);
}

function operationsItems(args: BuildWorkspaceMenuArgs, includeInsights: boolean): WorkspaceMenuItem[] {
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
  ];
  if (includeInsights) {
    items.push(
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
    );
  }
  items.push({
    kind: 'link',
    id: 'wiki',
    label: 'Wiki',
    to: `/workspaces/${wid}/wiki`,
    icon: BookOpen,
    matchPrefix: `/workspaces/${wid}/wiki`,
  });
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
  return items;
}

function planningItems(args: BuildWorkspaceMenuArgs): WorkspaceMenuItem[] {
  const wid = args.workspaceId;
  return [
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
  ];
}

function buildDocumentationMenu(args: BuildWorkspaceMenuArgs): WorkspaceMenuItem[] {
  const wid = args.workspaceId;
  const items: WorkspaceMenuItem[] = [];
  const docs: WorkspaceMenuItem[] = [
    {
      kind: 'link',
      id: 'wiki',
      label: 'Wiki',
      to: `/workspaces/${wid}/wiki`,
      icon: BookOpen,
      matchPrefix: `/workspaces/${wid}/wiki`,
    },
  ];
  if (args.configurationRoutesEnabled && canViewPortalSettings(args.caps)) {
    docs.push({
      kind: 'link',
      id: 'published-content',
      label: 'Published content',
      to: configPath(wid, 'wiki', 'published-content'),
      icon: Eye,
      matchPrefix: configPath(wid, 'wiki', 'published-content'),
    });
  }
  if (args.caps?.canViewWhiteboard !== false) {
    docs.push({
      kind: 'link',
      id: 'whiteboards',
      label: 'Whiteboards',
      to: `/workspaces/${wid}/whiteboards`,
      icon: Presentation,
      matchPrefix: `/workspaces/${wid}/whiteboards`,
    });
  }
  docs.push({
    kind: 'link',
    id: 'activities',
    label: 'Activities',
    to: `/workspaces/${wid}/activities`,
    icon: ListTodo,
    matchPrefix: `/workspaces/${wid}/activities`,
  });
  appendSection(items, section('documentation', 'Documentation'), docs);
  if (args.configurationRoutesEnabled && canViewPortalSettings(args.caps)) {
    appendSection(items, section('portal', 'Portal'), [
      {
        kind: 'link',
        id: 'portal-settings',
        label: 'Portal settings',
        to: configPath(wid, 'wiki', 'general'),
        icon: SettingsIcon,
        matchPrefix: `/workspaces/${wid}/settings/configuration`,
      },
    ]);
  }
  appendSection(items, section('administration', 'Administration', true), administrationItems(args));
  return items;
}

function buildServiceDeskMenu(args: BuildWorkspaceMenuArgs): WorkspaceMenuItem[] {
  const wid = args.workspaceId;
  const items: WorkspaceMenuItem[] = [];
  const queues = args.boards.filter((board) => board.type === 'QUEUE');
  const otherBoards = args.boards.filter((board) => board.type !== 'QUEUE');
  const queueItems: WorkspaceMenuItem[] = queues.map((board) => ({
    kind: 'board' as const,
    id: `board-${board.id}`,
    label: board.name === 'Queue' ? 'All requests' : board.name,
    to: workspaceBoardNavPath(wid, board, args.scrumActiveSprintMap.get(board.id)),
    icon: getBoardIconComponent(board.type),
  }));
  appendSection(items, section('queues', 'Queues'), queueItems);
  appendSection(items, section('operations', 'Workspace Operations'), [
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
    ...(args.caps?.canViewWhiteboard !== false
      ? [{
          kind: 'link' as const,
          id: 'whiteboards',
          label: 'Whiteboards',
          to: `/workspaces/${wid}/whiteboards`,
          icon: Presentation,
          matchPrefix: `/workspaces/${wid}/whiteboards`,
        }]
      : []),
  ]);
  appendSection(items, section('boards', 'Boards'), boardItems({ ...args, boards: otherBoards }, true));
  if (args.configurationRoutesEnabled && (canViewPortalSettings(args.caps) || canAccessDeskCustomers(args.caps))) {
    appendSection(items, section('portal', 'Portal'), [
      {
        kind: 'link',
        id: 'portal-settings',
        label: 'Portal settings',
        to: configPath(wid, 'support', 'general'),
        icon: SettingsIcon,
        matchPrefix: configPath(wid,'support','general'),
      },
      ...(canViewPortalSettings(args.caps)?[{
        kind:'link' as const,id:'request-types',label:'Request types',icon:ClipboardList,
        to:configPath(wid,'support','request-types'),matchPrefix:configPath(wid,'support','request-types'),
      }]:[]),
    ]);
    if(canViewPortalSettings(args.caps))appendSection(items,section('service-configuration','Service configuration'),[{
        kind:'link',id:'desk-offerings',label:'Offerings',icon:Briefcase,
        to:configPath(wid,'support','offerings'),matchPrefix:configPath(wid,'support','offerings'),
      },
    ]);
  }
  appendSection(items, section('administration', 'Administration', true), administrationItems(args).filter(item=>item.id!=='forms'));
  return items;
}

function buildDefaultMenu(args: BuildWorkspaceMenuArgs): WorkspaceMenuItem[] {
  const items: WorkspaceMenuItem[] = [];
  const boards = boardItems(args, true);
  const operations = operationsItems(args, args.workspaceType !== 'PORTFOLIO' && args.workspaceType !== 'DEVELOPMENT');
  const planning = planningItems(args);
  const admin = administrationItems(args);
  if (args.workspaceType === 'DEVELOPMENT') {
    appendSection(items, section('boards', 'Boards'), boards);
    appendSection(items, section('operations', 'Workspace Operations'), operationsItems(args, false));
    appendSection(items, section('planning', 'Planning & Insights'), planning);
  } else if (args.workspaceType === 'PORTFOLIO') {
    appendSection(items, section('planning', 'Planning & Insights'), planning);
    appendSection(items, section('operations', 'Workspace Operations'), operations);
    appendSection(items, section('boards', 'Boards'), boards);
  } else {
    appendSection(items, section('operations', 'Workspace Operations'), operationsItems(args, true));
    appendSection(items, section('boards', 'Boards'), boards);
    appendSection(items, section('planning', 'Planning & Insights'), planningItems(args));
  }
  appendSection(items, section('administration', 'Administration', true), admin);
  return items;
}

export function buildWorkspaceMenu(args: BuildWorkspaceMenuArgs): WorkspaceMenuItem[] {
  const type = args.workspaceType;
  if (type === 'DOCUMENTATION') return buildDocumentationMenu(args);
  if (type === 'SERVICE_DESK') return buildServiceDeskMenu(args);
  return buildDefaultMenu(args);
}

export function getActiveWorkspaceMenuItem(
  items: WorkspaceMenuItem[],
  pathname: string,
): WorkspaceMenuItem | undefined {
  let best: WorkspaceMenuItem | undefined;
  let bestLength = 0;
  for (const item of items) {
    const length = workspaceMenuMatchLength(item, pathname);
    if (length > bestLength) {
      bestLength = length;
      best = item;
    }
  }
  return best;
}

function workspaceMenuMatchLength(
  item: WorkspaceMenuItem,
  pathname: string,
): number {
  if (item.kind !== 'link' && item.kind !== 'board') return 0;
  const to = item.to.split('?')[0];
  if (pathname === to) return to.length;
  const prefix = (item.kind === 'link' && item.matchPrefix) || to;
  if (item.id === 'settings' && (pathname === `${prefix}/configuration` || pathname.startsWith(`${prefix}/configuration/`))) {
    return 0;
  }
  return pathname === prefix || pathname.startsWith(`${prefix}/`) ? prefix.length : 0;
}
