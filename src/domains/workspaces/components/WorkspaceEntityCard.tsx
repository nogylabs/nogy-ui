import { Activity, FileText, Presentation, Users } from 'lucide-react';
import {
  FilePenLine,
  FolderClock,
  FolderCode,
  FolderDot,
  FolderGit2,
  FolderRoot,
  Star,
  Trash2,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import EntityCard from '../../../shared/components/entity-card/EntityCard';

type Workspace = {
  id: string;
  name: string;
  slug: string;
  type: string;
  parent?: { id: string; name: string };
  description?: string | null;
  updatedAt?: string;
  visibility?: 'OPEN' | 'PRIVATE';
  lifecycleStatus?: 'ACTIVE' | 'ARCHIVED';
  _count?: {
    activities: number;
    memberships: number;
    wikiPages?: number;
    whiteboards?: number;
  };
};

function formatDateYmd(iso: string | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const pillStyle: CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  padding: '2px 8px',
  borderRadius: 6,
  lineHeight: 1.4,
};

function workspaceTitleBlock(workspace: Workspace) {
  const pills: Array<{ key: string; label: string; style: CSSProperties }> = [];
  if (workspace.lifecycleStatus === 'ARCHIVED') {
    pills.push({
      key: 'arch',
      label: 'Archived',
      style: { ...pillStyle, background: '#F2F4F7', color: '#475467' },
    });
  }
  if (workspace.visibility === 'PRIVATE') {
    pills.push({
      key: 'priv',
      label: 'Private',
      style: { ...pillStyle, background: '#FEF3F2', color: '#B42318' },
    });
  } else if (workspace.visibility === 'OPEN') {
    pills.push({
      key: 'open',
      label: 'Open',
      style: { ...pillStyle, background: '#ECFDF3', color: '#027A48' },
    });
  }

  return (
    <div style={{ minWidth: 0 }}>
      <div
        style={{
          fontSize: 16,
          fontWeight: 800,
          color: '#111827',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {workspace.name}
      </div>
      {workspace.parent?.name ? (
        <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>Parent: {workspace.parent.name}</div>
      ) : null}
      {pills.length ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
          {pills.map((p) => (
            <span key={p.key} style={p.style}>
              {p.label}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function getWorkspaceIcon(type: string, size = 22) {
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

export default function WorkspaceEntityCard({
  workspace,
  isFavorite,
  onToggleFavorite,
  canManage,
  onEdit,
  onDelete,
  onClick,
}: {
  workspace: Workspace;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  canManage?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
  onClick?: () => void;
}) {
  const menuItems = [];
  if (canManage && onEdit) menuItems.push({ label: 'Edit', icon: FilePenLine, onClick: () => onEdit() });
  if (canManage && onDelete) menuItems.push({ label: 'Delete', icon: Trash2, tone: 'danger' as const, onClick: () => onDelete() });

  return (
    <EntityCard
      icon={getWorkspaceIcon(workspace.type, 22)}
      title={workspaceTitleBlock(workspace)}
      updatedLabel={`Updated ${formatDateYmd(workspace.updatedAt)}`}
      description={workspace.description || <span style={{ color: '#98A2B3' }}>No description</span>}
      stats={[
        {
          icon: Users,
          label: (workspace._count?.memberships ?? 0) === 1 ? 'member' : 'members',
          value: workspace._count?.memberships ?? 0,
        },
        {
          icon: Activity,
          label: (workspace._count?.activities ?? 0) === 1 ? 'activity' : 'activities',
          value: workspace._count?.activities ?? 0,
        },
        {
          icon: FileText,
          label: (workspace._count?.wikiPages ?? 0) === 1 ? 'wiki page' : 'wiki pages',
          value: workspace._count?.wikiPages ?? 0,
        },
        {
          icon: Presentation,
          label: (workspace._count?.whiteboards ?? 0) === 1 ? 'whiteboard' : 'whiteboards',
          value: workspace._count?.whiteboards ?? 0,
        },
      ]}
      actions={[
        {
          icon: Star,
          ariaLabel: 'Favorite workspace (mock)',
          onClick: () => onToggleFavorite?.(),
          tone: isFavorite ? 'warning' : 'default',
          disabled: false,
        },
      ]}
      menuItems={menuItems}
      onClick={onClick}
    />
  );
}

