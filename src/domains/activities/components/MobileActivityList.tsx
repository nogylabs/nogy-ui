import { useEffect, useRef, type CSSProperties } from 'react';
import { NgLoading } from '../../../shared/loading';
import MobileActivityCard from './MobileActivityCard';
import type { MobileActivityCardModel } from './mobileActivityCardModel';

type Props = {
  items: MobileActivityCardModel[];
  loading: boolean;
  error?: string | null;
  emptyTitle: string;
  emptyMessage: string;
  showWorkspace: boolean;
  highlightedId?: string | null;
  selecting?: boolean;
  selectedIds?: string[];
  revealedId?: string | null;
  newActivityAvailable?: boolean;
  canLoadMore?: boolean;
  onLoadMore?: () => void;
  onRefreshLatest?: () => void;
  onOpen: (activity: MobileActivityCardModel) => void;
  onToggleSelect?: (activity: MobileActivityCardModel) => void;
  onLongPress?: (activity: MobileActivityCardModel) => void;
  onActions: (activity: MobileActivityCardModel) => void;
  onSelectAll?: () => void;
  onClearSelection?: () => void;
  onArchiveSelected?: () => void;
};

export default function MobileActivityList({
  items,
  loading,
  error,
  emptyTitle,
  emptyMessage,
  showWorkspace,
  highlightedId,
  selecting = false,
  selectedIds = [],
  revealedId,
  newActivityAvailable = false,
  canLoadMore = false,
  onLoadMore,
  onRefreshLatest,
  onOpen,
  onToggleSelect,
  onLongPress,
  onActions,
  onSelectAll,
  onClearSelection,
  onArchiveSelected,
}: Props) {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const requestedRef = useRef(false);

  useEffect(() => {
    if (!loading) requestedRef.current = false;
  }, [loading]);

  useEffect(() => {
    const target = sentinelRef.current;
    if (!target || !canLoadMore || !onLoadMore || loading) return;
    const root = scrollParent(target);
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting) || requestedRef.current) return;
      requestedRef.current = true;
      onLoadMore();
    }, { root: root ?? undefined, rootMargin: '240px' });
    observer.observe(target);
    return () => observer.disconnect();
  }, [canLoadMore, items.length, loading, onLoadMore]);

  return (
    <div style={listStyle}>
      {newActivityAvailable ? (
        <button type="button" style={bannerStyle} onClick={onRefreshLatest}>New activity available</button>
      ) : null}
      {selecting ? (
        <div style={selectionStyle}>
          <span>{selectedIds.length} selected</span>
          <button type="button" style={textButtonStyle} onClick={onSelectAll}>Select page</button>
          <button type="button" style={textButtonStyle} onClick={onClearSelection}>Clear</button>
          <button type="button" style={textButtonStyle} disabled={selectedIds.length === 0} onClick={onArchiveSelected}>Archive</button>
        </div>
      ) : null}
      {error ? <div style={errorStyle}>{error}</div> : null}
      {loading && items.length === 0 ? (
        <NgLoading variant="skeleton" layout="activity-mobile" label="Loading activities…" />
      ) : null}
      {!loading && !error && items.length === 0 ? (
        <div style={messageStyle}>
          <div style={emptyTitleStyle}>{emptyTitle}</div>
          <div>{emptyMessage}</div>
        </div>
      ) : null}
      {/* Replace-nav clears items so skeletons show; append/load-more keeps cards with no circle overlay (NG-751 follow-up). */}
      {items.map((activity) => (
        <MobileActivityCard
          key={activity.id}
          activity={activity}
          showWorkspace={showWorkspace}
          highlighted={activity.id === highlightedId}
          selecting={selecting}
          selected={selectedIds.includes(activity.id)}
          revealed={activity.id === revealedId}
          onOpen={onOpen}
          onToggleSelect={onToggleSelect}
          onLongPress={onLongPress}
          onActions={onActions}
        />
      ))}
      {canLoadMore ? <div ref={sentinelRef} style={sentinelStyle} /> : null}
    </div>
  );
}

const listStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  minWidth: 0,
  padding: '12px 12px 88px',
  boxSizing: 'border-box',
};
const messageStyle: CSSProperties = { padding: '32px 12px', textAlign: 'center', color: '#667085', fontSize: 14 };
const emptyTitleStyle: CSSProperties = { marginBottom: 6, color: '#101828', fontSize: 16, fontWeight: 700 };
const errorStyle: CSSProperties = { padding: 12, color: '#B42318', fontSize: 13 };
const bannerStyle: CSSProperties = {
  minHeight: 44,
  border: 0,
  borderRadius: 10,
  background: '#111827',
  color: '#fff',
};
const selectionStyle: CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, minHeight: 44 };
const textButtonStyle: CSSProperties = { border: 0, background: 'transparent', color: '#175CD3', minHeight: 44 };
const sentinelStyle: CSSProperties = { height: 1 };

function scrollParent(node: HTMLElement | null): HTMLElement | null {
  let el = node?.parentElement ?? null;
  while (el) {
    const overflow = getComputedStyle(el).overflowY;
    if (overflow === 'auto' || overflow === 'scroll') return el;
    el = el.parentElement;
  }
  return null;
}
