import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import type { WorkspaceCapabilities } from '../../capabilities/workspace-capabilities.types';
import {
  buildWorkspaceMenu,
  isWorkspaceMenuItemActive,
  type WorkspaceMenuBoard,
} from './workspaceMenu';

type Props = {
  workspaceId: string;
  workspaceType?: string;
  workspaceIcon: React.ReactNode;
  boards: WorkspaceMenuBoard[];
  scrumActiveSprintMap: Map<string, boolean>;
  caps?: WorkspaceCapabilities;
  onCreateBoard: () => void;
};

const menuItemStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  width: '100%',
  padding: '8px 12px',
  border: 'none',
  background: 'transparent',
  textAlign: 'left',
  fontSize: 13,
  color: '#344054',
  textDecoration: 'none',
  cursor: 'pointer',
  borderRadius: 6,
};

export default function WorkspaceCollapsedMenu({
  workspaceId,
  workspaceType,
  workspaceIcon,
  boards,
  scrumActiveSprintMap,
  caps,
  onCreateBoard,
}: Props) {
  const navigate = useNavigate();
  const location = useLocation();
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
          background: open ? '#F2F4F7' : 'transparent',
          color: '#344054',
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
            background: 'var(--ng-surface-panel, #fff)',
            border: '1px solid #EAECF0',
            borderRadius: 8,
            boxShadow: '0 8px 24px rgba(16, 24, 40, 0.12)',
            zIndex: 200,
            padding: '6px 0',
          }}
        >
          {items.map((item) => {
            if (item.kind === 'separator') {
              return <div key={item.id} style={{ height: 1, background: '#EAECF0', margin: '6px 8px' }} />;
            }
            if (item.kind === 'action') {
              return (
                <button
                  key={item.id}
                  type="button"
                  style={menuItemStyle}
                  onClick={() => {
                    setOpen(false);
                    onCreateBoard();
                  }}
                >
                  <item.icon size={16} /> {item.label}
                </button>
              );
            }
            const active = isWorkspaceMenuItemActive(item, location.pathname);
            return (
              <NavLink
                key={item.id}
                to={item.to}
                style={() => ({
                  ...menuItemStyle,
                  background: active ? '#F2F4F7' : 'transparent',
                  fontWeight: active ? 500 : 400,
                })}
                onClick={() => setOpen(false)}
              >
                <item.icon size={16} /> {item.label}
              </NavLink>
            );
          })}
        </div>
      )}
    </div>
  );
}
