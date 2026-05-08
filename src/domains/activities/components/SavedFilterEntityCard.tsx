import { Copy, FilePenLine, Filter, Star, Trash2 } from 'lucide-react';
import EntityCard from '../../../shared/components/entity-card/EntityCard';
import type { SavedFilterListItem } from '../../../shared/lib/savedFiltersApi';

function formatDateYmd(iso: string | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function SavedFilterEntityCard({
  item,
  onClick,
  isFavorite,
  onToggleFavorite,
  onDelete,
  onCopy,
  onEdit,
}: {
  item: SavedFilterListItem;
  onClick?: () => void;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  onDelete?: () => void;
  onCopy?: () => void;
  onEdit?: () => void;
}) {
  const menuItems = [];
  if (onEdit) menuItems.push({ label: 'Edit', icon: FilePenLine, onClick: () => onEdit() });
  if (onCopy) menuItems.push({ label: 'Copy', icon: Copy, onClick: () => onCopy() });
  if (onDelete) menuItems.push({ label: 'Delete', icon: Trash2, tone: 'danger' as const, onClick: () => onDelete() });

  return (
    <EntityCard
      icon={<Filter size={22} />}
      title={item.name}
      updatedLabel={`Updated ${formatDateYmd(item.updatedAt)}`}
      description={item.description || <span style={{ color: '#98A2B3' }}>No description</span>}
      stats={[
        { icon: Filter, label: 'results', value: item.resultCount === null ? '—' : item.resultCount },
      ]}
      actions={[
        {
          icon: Star,
          ariaLabel: 'Favorite saved view (mock)',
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

