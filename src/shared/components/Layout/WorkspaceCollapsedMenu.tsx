import { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Archive,
  BookOpen,
  Briefcase,
  ChartGantt,
  CopyPlus,
  LineChart,
  ClipboardList,
  ListTodo,
  Presentation,
  Settings as SettingsIcon,
} from 'lucide-react';
import { getBoardIconComponent } from '../../../domains/boards/shared/boardTypeCatalog';
import { workspaceBoardNavPath } from '../../../domains/boards/scrum/lib/scrum-board-url';

type Board = {
  id: string;
  name: string;
  type: string;
};

type WorkspaceCaps = {
  canViewWhiteboard?: boolean;
  canManageBoards?: boolean;
  canAccessWorkspaceSettings?: boolean;
  canViewArchive?: boolean;
  archiveCounts?: { total?: number };
};

type Props = {
  workspaceId: string;
  workspaceIcon: React.ReactNode;
  boards: Board[];
  scrumActiveSprintMap: Map<string, boolean>;
  caps?: WorkspaceCaps;
  isPortfolio: boolean;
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

const sectionLabelStyle: React.CSSProperties = {
  fontSize: 11,
  color: '#667085',
  padding: '8px 12px 4px',
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: 0.4,
};

export default function WorkspaceCollapsedMenu({
  workspaceId,
  workspaceIcon,
  boards,
  scrumActiveSprintMap,
  caps,
  isPortfolio,
  onCreateBoard,
}: Props) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOnOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const closeOnEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', closeOnOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  const go = (path: string) => {
    setOpen(false);
    navigate(path);
  };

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
          <NavLink
            to={`/workspaces/${workspaceId}/activities`}
            style={({ isActive }) => ({ ...menuItemStyle, background: isActive ? '#F2F4F7' : 'transparent', fontWeight: isActive ? 500 : 400 })}
            onClick={() => setOpen(false)}
          >
            <ListTodo size={16} /> Activities
          </NavLink>
          <NavLink
            to={`/workspaces/${workspaceId}/insights`}
            style={({ isActive }) => ({ ...menuItemStyle, background: isActive ? '#F2F4F7' : 'transparent', fontWeight: isActive ? 500 : 400 })}
            onClick={() => setOpen(false)}
          >
            <LineChart size={16} /> Insights
          </NavLink>
          <NavLink
            to={`/workspaces/${workspaceId}/plan`}
            style={({ isActive }) => ({ ...menuItemStyle, background: isActive ? '#F2F4F7' : 'transparent', fontWeight: isActive ? 500 : 400 })}
            onClick={() => setOpen(false)}
          >
            <ChartGantt size={16} /> Plan
          </NavLink>
          <NavLink
            to={`/workspaces/${workspaceId}/wiki`}
            style={({ isActive }) => ({ ...menuItemStyle, background: isActive ? '#F2F4F7' : 'transparent', fontWeight: isActive ? 500 : 400 })}
            onClick={() => setOpen(false)}
          >
            <BookOpen size={16} /> Wiki
          </NavLink>
          {caps?.canViewWhiteboard !== false ? (
            <NavLink
              to={`/workspaces/${workspaceId}/whiteboards`}
              style={({ isActive }) => ({ ...menuItemStyle, background: isActive ? '#F2F4F7' : 'transparent', fontWeight: isActive ? 500 : 400 })}
              onClick={() => setOpen(false)}
            >
              <Presentation size={16} /> Whiteboards
            </NavLink>
          ) : null}
          {isPortfolio ? (
            <NavLink
              to={`/workspaces/${workspaceId}/child-workspaces`}
              style={({ isActive }) => ({ ...menuItemStyle, background: isActive ? '#F2F4F7' : 'transparent', fontWeight: isActive ? 500 : 400 })}
              onClick={() => setOpen(false)}
            >
              <Briefcase size={16} /> Child Workspaces
            </NavLink>
          ) : null}
          <div style={{ height: 1, background: '#EAECF0', margin: '6px 8px' }} />
          <div style={sectionLabelStyle}>Boards</div>
          {boards.map((board) => {
            const IconComponent = getBoardIconComponent(board.type);
            return (
              <button
                key={board.id}
                type="button"
                style={menuItemStyle}
                onClick={() =>
                  go(workspaceBoardNavPath(workspaceId, board, scrumActiveSprintMap.get(board.id)))
                }
              >
                <IconComponent size={16} /> {board.name}
              </button>
            );
          })}
          {caps?.canManageBoards ? (
            <button type="button" style={menuItemStyle} onClick={() => { setOpen(false); onCreateBoard(); }}>
              <CopyPlus size={16} /> Create Board
            </button>
          ) : null}
          {(caps?.canManageBoards || caps?.canAccessWorkspaceSettings) ? (
            <div style={{ height: 1, background: '#EAECF0', margin: '6px 8px' }} />
          ) : null}
          {caps?.canAccessWorkspaceSettings ? (
            <NavLink
              to={`/workspaces/${workspaceId}/forms`}
              style={({ isActive }) => ({ ...menuItemStyle, background: isActive ? '#F2F4F7' : 'transparent', fontWeight: isActive ? 500 : 400 })}
              onClick={() => setOpen(false)}
            >
              <ClipboardList size={16} /> Forms
            </NavLink>
          ) : null}
          {caps?.canAccessWorkspaceSettings ? (
            <NavLink
              to={`/workspaces/${workspaceId}/settings`}
              style={({ isActive }) => ({ ...menuItemStyle, background: isActive ? '#F2F4F7' : 'transparent', fontWeight: isActive ? 500 : 400 })}
              onClick={() => setOpen(false)}
            >
              <SettingsIcon size={16} /> Settings
            </NavLink>
          ) : null}
          {caps?.canViewArchive ? (
            <NavLink
              to={`/workspaces/${workspaceId}/archive`}
              style={({ isActive }) => ({ ...menuItemStyle, background: isActive ? '#F2F4F7' : 'transparent', fontWeight: isActive ? 500 : 400 })}
              onClick={() => setOpen(false)}
            >
              <Archive size={16} /> Archive
              {typeof caps.archiveCounts?.total === 'number' && caps.archiveCounts.total > 0
                ? ` (${caps.archiveCounts.total})`
                : ''}
            </NavLink>
          ) : null}
        </div>
      )}
    </div>
  );
}
