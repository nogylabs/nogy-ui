import { Layers, Presentation, Star } from 'lucide-react';
import EntityCard from '../../../shared/components/entity-card/EntityCard';

function formatDateYmd(iso: string | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export type WhiteboardEntityCardData = {
  id: string;
  title: string;
  updatedAt?: string;
  elementCount?: number;
  workspaceId: string;
  workspace: { name: string; slug: string };
};

export default function WhiteboardEntityCard({
  whiteboard,
  onClick,
  isFavorited,
  onToggleFavorite,
}: {
  whiteboard: WhiteboardEntityCardData;
  onClick?: () => void;
  isFavorited?: boolean;
  onToggleFavorite?: () => void;
}) {
  const count = whiteboard.elementCount ?? 0;
  const ws = whiteboard.workspace;

  return (
    <EntityCard
      icon={<Presentation size={22} />}
      title={whiteboard.title}
      updatedLabel={`Updated ${formatDateYmd(whiteboard.updatedAt)}`}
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
          icon: Layers,
          label: count === 1 ? 'element' : 'elements',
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
      onClick={onClick}
    />
  );
}
