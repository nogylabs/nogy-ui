import { Activity, Users } from 'lucide-react';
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
import EntityCard from '../../../shared/components/entity-card/EntityCard';

type Workspace = {
  id: string;
  name: string;
  slug: string;
  type: string;
  description?: string | null;
  updatedAt?: string;
  _count?: { activities: number; memberships: number };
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
      title={workspace.name}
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

