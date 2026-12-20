import { useEffect, useId, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { useResolvedWorkspaceRoute } from '../../routing/workspace-route';
import { getActiveWorkspaceMenuItem, type WorkspaceMenuItem } from './workspaceMenu';

type Props = {
  workspaceId: string;
  items: WorkspaceMenuItem[];
  linkStyle: (active: boolean) => React.CSSProperties;
  onCreateBoard: () => void;
  compact?: boolean;
};

function storageKey(workspaceId: string) {
  return `nogy.workspaceMenu.collapsed.${workspaceId}`;
}

function readCollapsed(workspaceId: string): Record<string, boolean> {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey(workspaceId)) || '{}');
    return stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
  } catch {
    return {};
  }
}

export default function WorkspaceMenuSections(props: Props) {
  return <WorkspaceMenuSectionsContent key={props.workspaceId} {...props} />;
}

function WorkspaceMenuSectionsContent({
  workspaceId,
  items,
  linkStyle,
  onCreateBoard,
  compact = false,
}: Props) {
  const { pathname } = useLocation();
  const route = useResolvedWorkspaceRoute();
  const idPrefix = useId();
  // Menu URLs use UUIDs even when the browser displays workspace keys and board aliases.
  let activePath = pathname.replace(/\/+$/, '');
  if (route) {
    activePath = activePath.replace(/^\/workspaces\/[^/]+/, `/workspaces/${route.workspaceId}`);
    if (route.kind === 'board' && route.resourceId) {
      activePath = activePath.replace(/\/boards\/[^/]+$/, `/boards/${route.resourceId}`);
    }
  }
  const activeItem = getActiveWorkspaceMenuItem(items, activePath);
  const sections = useMemo(() => {
    const groups: { heading: Extract<WorkspaceMenuItem, { kind: 'section' }>; children: WorkspaceMenuItem[] }[] = [];
    for (const item of items) {
      if (item.kind === 'section') groups.push({ heading: item, children: [] });
      else if (groups.length) groups[groups.length - 1].children.push(item);
    }
    return groups;
  }, [items]);

  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() => readCollapsed(workspaceId));
  const [dismissedActiveSection, setDismissedActiveSection] = useState<string | null>(null);

  useEffect(() => {
    setDismissedActiveSection(null);
  }, [activePath]);

  const toggle = (id: string, open: boolean, containsActive: boolean) => {
    const next = { ...collapsed, [id]: open };
    setCollapsed(next);
    if (containsActive) setDismissedActiveSection(open ? id : null);
    try {
      localStorage.setItem(storageKey(workspaceId), JSON.stringify(next));
    } catch {
      // The control still works if browser storage is unavailable.
    }
  };

  return (
    <div>
      {sections.map((group) => {
        const { id, label, defaultCollapsed } = group.heading;
        const containsActive = activeItem !== undefined && group.children.includes(activeItem);
        const closed = collapsed[id] ?? defaultCollapsed;
        const open = !closed || (containsActive && dismissedActiveSection !== id);
        const contentId = `${idPrefix}-${id}`;
        return (
          <div key={id} style={{ marginBottom: compact ? 6 : 10 }}>
            <button
              type="button"
              aria-expanded={open}
              aria-controls={contentId}
              onClick={() => toggle(id, open, containsActive)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                width: 'calc(100% - 16px)',
                margin: '0 8px 2px',
                padding: compact ? '10px 8px' : '7px 8px',
                minHeight: compact ? 44 : undefined,
                border: 0,
                borderRadius: 6,
                background: 'transparent',
                color: 'var(--ng-shell-fg, var(--ng-fg, #344054))',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <ChevronDown aria-hidden="true" size={14} style={{ flexShrink: 0, transform: open ? undefined : 'rotate(-90deg)' }} />
              {label}
            </button>
            <div id={contentId} hidden={!open}>
              {group.children.map((item) => {
                if (item.kind === 'action') {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={onCreateBoard}
                      style={{ ...linkStyle(false), width: 'calc(100% - 16px)', textAlign: 'left', cursor: 'pointer', border: 'none' }}
                    >
                      <item.icon size={16} aria-hidden="true" /> {item.label}
                    </button>
                  );
                }
                if (item.kind !== 'link' && item.kind !== 'board') return null;
                const active = item === activeItem;
                return (
                  <Link
                    key={item.id}
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    style={linkStyle(active)}
                  >
                    <item.icon size={16} aria-hidden="true" /> {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
