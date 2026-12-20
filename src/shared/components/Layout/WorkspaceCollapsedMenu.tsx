import { useEffect, useMemo, useRef, useState } from 'react';
import type { WorkspaceCapabilities } from '../../capabilities/workspace-capabilities.types';
import {
  buildWorkspaceMenu,
  type WorkspaceMenuBoard,
} from './workspaceMenu';
import WorkspaceMenuSections from './WorkspaceMenuSections';

type Props = {
  workspaceId: string;
  workspaceType?: string;
  workspaceIcon: React.ReactNode;
  boards: WorkspaceMenuBoard[];
  scrumActiveSprintMap: Map<string, boolean>;
  caps?: WorkspaceCapabilities;
  onCreateBoard: () => void;
};

const compactLinkStyle = (active: boolean): React.CSSProperties => ({
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  margin: '0 8px',
  padding: '8px 12px',
  border: 'none',
  background: active ? 'var(--ng-shell-selected, var(--ng-selected, #F2F4F7))' : 'transparent',
  textAlign: 'left',
  fontSize: 13,
  color: active
    ? 'var(--ng-shell-selected-fg, var(--ng-shell-fg, var(--ng-fg, #111827)))'
    : 'var(--ng-shell-muted, var(--ng-fg-muted, #667085))',
  textDecoration: 'none',
  cursor: 'pointer',
  borderRadius: 6,
  fontWeight: active ? 500 : 400,
});

export default function WorkspaceCollapsedMenu({
  workspaceId,
  workspaceType,
  workspaceIcon,
  boards,
  scrumActiveSprintMap,
  caps,
  onCreateBoard,
}: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const items = useMemo(
    () =>
      buildWorkspaceMenu({
        workspaceId,
        workspaceType,
        caps,
        boards,
        scrumActiveSprintMap,
        configurationRoutesEnabled: true,
      }),
    [workspaceId, workspaceType, caps, boards, scrumActiveSprintMap],
  );

  useEffect(() => {
    if (!open) return;
    const closeOnOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const closeOnEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  return (
    <div ref={rootRef} style={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
      <button
        type="button"
        title="Workspace menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 8,
          margin: '0 8px',
          borderRadius: 6,
          border: 'none',
          background: open ? 'var(--ng-shell-selected, var(--ng-selected, #F2F4F7))' : 'transparent',
          color: open
            ? 'var(--ng-shell-selected-fg, var(--ng-shell-fg, var(--ng-fg, #111827)))'
            : 'var(--ng-shell-fg, var(--ng-fg, #344054))',
          cursor: 'pointer',
        }}
      >
        {workspaceIcon}
      </button>
      {open && (
        <div
          style={{
            position: 'fixed',
            left: 64,
            top: 120,
            width: 260,
            maxHeight: 'calc(100vh - 140px)',
            overflowY: 'auto',
            background: 'var(--ng-shell-sidebar, var(--ng-surface-chrome, #fff))',
            border: '1px solid var(--ng-shell-border, var(--ng-border, #EAECF0))',
            borderRadius: 8,
            boxShadow: '0 8px 24px rgba(16, 24, 40, 0.12)',
            zIndex: 200,
            padding: '6px 0',
          }}
        >
          <WorkspaceMenuSections
            workspaceId={workspaceId}
            items={items}
            linkStyle={compactLinkStyle}
            compact
            onCreateBoard={() => {
              setOpen(false);
              onCreateBoard();
            }}
          />
        </div>
      )}
    </div>
  );
}
