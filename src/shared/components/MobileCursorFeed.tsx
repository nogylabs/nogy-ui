import { useEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { RefreshCw } from 'lucide-react';
import SegmentedTabs from './SegmentedTabs';
import useMobilePullToRefresh from '../hooks/useMobilePullToRefresh';
import { NgLoading, type NgSkeletonLayoutId } from '../loading';

type SortKey = 'updatedAt' | 'createdAt';

type Props = {
  rootRef: RefObject<HTMLDivElement | null>;
  sentinelRef: RefObject<HTMLDivElement | null>;
  title: string;
  draft: string;
  onDraft: (value: string) => void;
  hint: string | null;
  sort: SortKey;
  onSort: (sort: SortKey) => void;
  /** Feed total for the active sort tab only (NG-726-P18). */
  totalCount?: number | null;
  /** Optional sync control (NG-726-P19). */
  onRefresh?: () => void;
  refreshing?: boolean;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  empty: boolean;
  emptyTitle: string;
  emptyMessage: string;
  canLoadMore: boolean;
  onRetry: () => void;
  /** When set, empty loading uses this skeleton layout instead of plain text. */
  skeletonLayout?: NgSkeletonLayoutId;
  children: ReactNode;
};

function resolveScrollParent(node: HTMLElement | null): HTMLElement | null {
  let el = node?.parentElement ?? null;
  while (el) {
    const overflow = getComputedStyle(el).overflowY;
    if (overflow === 'auto' || overflow === 'scroll') return el;
    el = el.parentElement;
  }
  return null;
}

export default function MobileCursorFeed({
  rootRef,
  sentinelRef,
  title,
  draft,
  onDraft,
  hint,
  sort,
  onSort,
  totalCount,
  onRefresh,
  refreshing = false,
  loading,
  loadingMore,
  error,
  empty,
  emptyTitle,
  emptyMessage,
  canLoadMore,
  onRetry,
  skeletonLayout,
  children,
}: Props) {
  const activeCount = typeof totalCount === 'number' ? totalCount : undefined;
  const scrollRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    scrollRef.current = resolveScrollParent(rootRef.current);
  }, [rootRef, children, loading]);

  const { indicatorStyle: pullIndicatorStyle, indicatorLabel: pullIndicatorLabel } = useMobilePullToRefresh({
    enabled: Boolean(onRefresh),
    refreshing: refreshing || loading,
    onRefresh: onRefresh || (() => undefined),
    scrollRef,
  });

  return (
    <div ref={rootRef} style={pageStyle}>
      <div style={{ padding: '16px 16px 0' }}>
        <h1 style={titleStyle}>{title}</h1>
        <div style={searchRowStyle}>
          <input
            value={draft}
            onChange={(event) => onDraft(event.target.value)}
            placeholder={`Search ${title.toLowerCase()}`}
            aria-label={`Search ${title}`}
            style={inputStyle}
          />
          {onRefresh ? (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing || loading}
              aria-label="Refresh results"
              style={{
                ...iconButtonStyle,
                opacity: refreshing || loading ? 0.6 : 1,
                cursor: refreshing || loading ? 'wait' : 'pointer',
              }}
            >
              <RefreshCw
                size={14}
                aria-hidden
                style={refreshing || loading ? { animation: 'nogira-spin 0.8s linear infinite' } : undefined}
              />
            </button>
          ) : null}
        </div>
        {hint ? <p style={hintStyle}>{hint}</p> : null}
        <div style={sortRowStyle}>
          <SegmentedTabs<SortKey>
            aria-label="Sort by"
            showIcons={false}
            showCounts
            value={sort}
            onChange={onSort}
            items={[
              {
                value: 'updatedAt',
                label: 'Last Updated',
                count: sort === 'updatedAt' ? activeCount : undefined,
              },
              {
                value: 'createdAt',
                label: 'Created',
                count: sort === 'createdAt' ? activeCount : undefined,
              },
            ]}
            style={{ width: '100%' }}
          />
        </div>
      </div>
      {onRefresh ? (
        <div style={pullIndicatorStyle} aria-live="polite">
          {pullIndicatorLabel}
        </div>
      ) : null}
      <div style={listStyle}>
        {error ? (
          <div style={errorStyle}>
            <div>{error}</div>
            <button type="button" onClick={onRetry} style={retryStyle}>Try again</button>
          </div>
        ) : null}
        {loading && empty ? (
          skeletonLayout ? (
            <NgLoading variant="skeleton" layout={skeletonLayout} label="Loading…" />
          ) : (
            <p style={messageStyle}>Loading…</p>
          )
        ) : null}
        {!loading && !error && empty ? (
          <div style={messageStyle}>
            <div style={emptyTitleStyle}>{emptyTitle}</div>
            <div>{emptyMessage}</div>
          </div>
        ) : null}
        {children}
        {canLoadMore ? <div ref={sentinelRef} style={{ height: 1 }} /> : null}
        {loadingMore ? <p style={messageStyle}>Loading more…</p> : null}
      </div>
      <style>{`@keyframes nogira-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

export function formatFeedTime(iso: string): string {
  const then = new Date(iso).getTime();
  const mins = Math.floor((Date.now() - then) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(iso).toLocaleDateString();
}

const pageStyle: CSSProperties = { minHeight: '100%', background: '#FFFFFF' };
const titleStyle: CSSProperties = { margin: 0, fontSize: 20, fontWeight: 700, color: '#101828' };
const searchRowStyle: CSSProperties = { display: 'flex', gap: 8, marginTop: 12, alignItems: 'center' };
const inputStyle: CSSProperties = {
  flex: 1,
  minWidth: 0,
  boxSizing: 'border-box',
  height: 40,
  border: '1px solid #D0D5DD',
  borderRadius: 8,
  padding: '0 12px',
  fontSize: 14,
};
const iconButtonStyle: CSSProperties = {
  width: 40,
  height: 40,
  flexShrink: 0,
  border: '1px solid #D0D5DD',
  borderRadius: 8,
  background: '#FFFFFF',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#344054',
};
const hintStyle: CSSProperties = { margin: '8px 0 0', fontSize: 12, color: '#667085' };
const sortRowStyle: CSSProperties = { display: 'flex', gap: 8, marginTop: 12 };
const listStyle: CSSProperties = { display: 'flex', flexDirection: 'column', padding: '8px 16px 88px' };
const messageStyle: CSSProperties = { padding: '32px 12px', textAlign: 'center', color: '#667085', fontSize: 14 };
const emptyTitleStyle: CSSProperties = { fontWeight: 600, color: '#344054', marginBottom: 4 };
const errorStyle: CSSProperties = { padding: 16, color: '#B42318', fontSize: 14 };
const retryStyle: CSSProperties = {
  marginTop: 8,
  border: '1px solid #D0D5DD',
  borderRadius: 8,
  background: '#fff',
  padding: '6px 12px',
  cursor: 'pointer',
};
