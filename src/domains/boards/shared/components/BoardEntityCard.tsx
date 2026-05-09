import { Activity } from 'lucide-react';
import EntityCard from '../../../../shared/components/entity-card/EntityCard';
import { getBoardIconComponent } from '../boardTypeCatalog';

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
  workspace?: { name: string; slug: string } | null;
};

export default function BoardEntityCard({
  board,
  onClick,
}: {
  board: BoardEntityCardBoard;
  onClick?: () => void;
}) {
  const Icon = getBoardIconComponent(board.type);
  const count = board.activityCount ?? 0;
  const ws = board.workspace;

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
      onClick={onClick}
    />
  );
}
