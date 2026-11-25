import { useEffect, useMemo } from 'react';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import {
  KanbanCard,
  KanbanColumnShell,
  type KanbanCardFieldKey,
  type KanbanDragSessionChrome,
} from '../../../../shared/components/kanban';
import {
  MY_WORK_COLUMN_COLORS,
  MY_WORK_COLUMN_LABELS,
  MY_WORK_COLUMN_SUBTITLES,
  columnDroppableId,
  filterRecentlyCompletedItems,
  type MyWorkColumnCard,
  type MyWorkColumnKey,
  type RecentlyCompletedFilter,
} from '../../lib/myWorkColumns';
import type { MyWorkColumnFetchFilters } from '../../hooks/useMyWorkColumnPage';
import { useMyWorkColumnPage } from '../../hooks/useMyWorkColumnPage';

type MyWorkColumnProps = {
  columnKey: MyWorkColumnKey;
  filters: MyWorkColumnFetchFilters;
  cardFieldKeys: KanbanCardFieldKey[];
  hidden?: boolean;
  recentlyCompletedFilter?: RecentlyCompletedFilter;
  viewerUserId?: string | null;
  onCardClick: (card: MyWorkColumnCard) => void;
  onRegisterRefresh?: (columnKey: MyWorkColumnKey, refresh: () => void) => void;
  searchQuery?: string;
  accentColor?: string;
  columnTitle?: string;
  dragSession?: KanbanDragSessionChrome;
  /** Shared My Work clock for live spent ticks. */
  nowMs?: number;
};

function matchesSearch(card: MyWorkColumnCard, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return card.activityKey.toLowerCase().includes(q) || card.title.toLowerCase().includes(q);
}

function toKanbanCard(card: MyWorkColumnCard) {
  return {
    id: card.id,
    activityKey: card.activityKey,
    title: card.title,
    workspaceName: card.workspaceName,
    statusName: card.statusName,
    statusCategory: card.statusCategory,
    activityTypeIcon: card.activityType?.icon ?? null,
    activityTypeColor: card.activityType?.color ?? null,
    priorityName: card.priorityName,
    priorityKey: card.priorityKey,
    dueDateIso: card.dueDateIso,
    updatedAtIso: card.updatedAtIso,
    assignee: card.assignee,
    reporter: card.reporter,
    spentMinutes: card.spentMinutes ?? 0,
    activeSessionStartedAt: card.activeSessionStartedAt ?? null,
  };
}

export default function MyWorkColumn({
  columnKey,
  filters,
  cardFieldKeys,
  hidden,
  recentlyCompletedFilter = 'all',
  viewerUserId,
  onCardClick,
  onRegisterRefresh,
  searchQuery = '',
  accentColor,
  columnTitle,
  dragSession,
  nowMs,
}: MyWorkColumnProps) {
  const { items, loading, loadingMore, error, hasMore, loadMore, refresh } = useMyWorkColumnPage(columnKey, filters, !hidden);

  useEffect(() => {
    onRegisterRefresh?.(columnKey, refresh);
  }, [columnKey, onRegisterRefresh, refresh]);

  const rows = useMemo(() => {
    let list = columnKey !== 'recentlyCompleted'
      ? items
      : filterRecentlyCompletedItems(items, recentlyCompletedFilter, viewerUserId ?? null);
    if (searchQuery.trim()) {
      list = list.filter((c) => matchesSearch(c, searchQuery));
    }
    return list;
  }, [columnKey, items, recentlyCompletedFilter, viewerUserId, searchQuery]);
  const sortableIds = rows.map((c) => c.id);
  const stripe = accentColor ?? MY_WORK_COLUMN_COLORS[columnKey];
  const title = columnTitle ?? MY_WORK_COLUMN_LABELS[columnKey];

  return (
    <KanbanColumnShell
      droppableId={columnDroppableId(columnKey)}
      title={title}
      subtitle={MY_WORK_COLUMN_SUBTITLES[columnKey]}
      accentColor={stripe}
      count={rows.length}
      hidden={hidden}
      isEmpty={!loading && rows.length === 0}
      emptyLabel={error ? 'Could not load' : 'No items right now.'}
      hasMore={hasMore}
      loadingMore={loadingMore}
      onLoadMore={loadMore}
      dragSession={dragSession}
    >
      {loading && rows.length === 0 ? (
        <div style={{ fontSize: 12, color: '#667085', padding: 8 }}>Loading…</div>
      ) : (
        <SortableContext items={sortableIds} strategy={verticalListSortingStrategy}>
          {rows.map((card) => (
            <KanbanCard
              key={card.id}
              sortableId={card.id}
              dragPayload={card}
              card={toKanbanCard(card)}
              fieldKeys={cardFieldKeys}
              nowMs={nowMs}
              onClick={() => onCardClick(card)}
            />
          ))}
        </SortableContext>
      )}
    </KanbanColumnShell>
  );
}
