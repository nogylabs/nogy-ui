import { Activity, Copy, Pencil, Star, Trash2 } from 'lucide-react';
import EntityCard, { type EntityCardProps } from '../../../../shared/components/entity-card/EntityCard';
import { getBoardIconComponent } from '../boardTypeCatalog';

/** Structured actions for `/home/boards` — always builds a non-empty ⋮ menu when provided. */
export type BoardEntityCardHubMenu = {
  onConfigureKanban?: () => void;
  onClone: () => void;
  onDelete: () => void;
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

export type BoardEntityCardBoard = {
  id: string;
  name: string;
  type: string;
  updatedAt?: string;
  activityCount?: number;
  workspaceId?: string;
  workspace?: { name: string; slug: string } | null;
  /** NG-046 — from `GET /api/boards`; when absent, hub menu stays enabled (legacy callers). */
  capabilities?: { canManageBoards: boolean };
};

export default function BoardEntityCard({
  board,
  onClick,
  isFavorited,
  onToggleFavorite,
  menuItems,
  hubMenu,
}: {
  board: BoardEntityCardBoard;
  onClick?: () => void;
  isFavorited?: boolean;
  onToggleFavorite?: () => void;
  menuItems?: EntityCardProps['menuItems'];
  hubMenu?: BoardEntityCardHubMenu;
}) {
  const Icon = getBoardIconComponent(board.type);
  const count = board.activityCount ?? 0;
  const ws = board.workspace;
  const canManage = board.capabilities?.canManageBoards !== false;

  const resolvedMenuItems: EntityCardProps['menuItems'] | undefined = hubMenu
    ? [
        ...(hubMenu.onConfigureKanban
          ? [
              {
                label: 'Edit',
                icon: Pencil,
                onClick: hubMenu.onConfigureKanban,
                disabled: !canManage,
              },
            ]
          : []),
        { label: 'Copy', icon: Copy, onClick: hubMenu.onClone, disabled: !canManage },
        { label: 'Delete', icon: Trash2, tone: 'danger' as const, onClick: hubMenu.onDelete, disabled: !canManage },
      ]
    : menuItems;

  return (
    <EntityCard
      icon={<Icon size={22} />}
      title={board.name}
      updatedLabel={`Updated ${formatDateYmd(board.updatedAt)}`}
      description={
        ws ? (
          <span>
            {ws.name}{' '}
            <span style={{ fontFamily: 'ui-monospace, monospace', color: '#475467' }}>({ws.slug})</span>
          </span>
        ) : (
          <span style={{ color: '#98A2B3' }}>Workspace</span>
        )
      }
      stats={[
        {
          icon: Activity,
          label: count === 1 ? 'activity' : 'activities',
          value: count,
        },
      ]}
      actions={
        onToggleFavorite
          ? [
              {
                icon: Star,
                ariaLabel: isFavorited ? 'Remove from favorites' : 'Add to favorites',
                onClick: (e) => {
                  e.stopPropagation();
                  onToggleFavorite();
                },
                tone: isFavorited ? 'warning' : 'default',
              },
            ]
          : undefined
      }
      menuItems={resolvedMenuItems}
      onClick={onClick}
    />
  );
}
