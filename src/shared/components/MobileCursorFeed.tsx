import type { CSSProperties, ReactNode, RefObject } from 'react';
import { mobilePillChipStyle } from '../lib/mobilePillChip';
import { NgLoading, type NgSkeletonLayoutId } from '../loading';

type Props = {
  rootRef: RefObject<HTMLDivElement | null>;
  sentinelRef: RefObject<HTMLDivElement | null>;
  title: string;
  draft: string;
  onDraft: (value: string) => void;
  hint: string | null;
  sort: 'updatedAt' | 'createdAt';
  onSort: (sort: 'updatedAt' | 'createdAt') => void;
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

export default function MobileCursorFeed({
  rootRef,
  sentinelRef,
  title,
  draft,
  onDraft,
  hint,
  sort,
  onSort,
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
  return (
    <div ref={rootRef} style={pageStyle}>
      <div style={{ padding: '16px 16px 0' }}>
        <h1 style={titleStyle}>{title}</h1>
        <input
          value={draft}
          onChange={(event) => onDraft(event.target.value)}
          placeholder={`Search ${title.toLowerCase()}`}
          aria-label={`Search ${title}`}
          style={inputStyle}
        />
        {hint ? <p style={hintStyle}>{hint}</p> : null}
        <div style={sortRowStyle}>
          <button type="button" onClick={() => onSort('updatedAt')} style={mobilePillChipStyle(sort === 'updatedAt')}>Last Updated</button>
          <button type="button" onClick={() => onSort('createdAt')} style={mobilePillChipStyle(sort === 'createdAt')}>Created</button>
        </div>
      </div>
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
const inputStyle: CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  marginTop: 12,
  height: 40,
  border: '1px solid #D0D5DD',
  borderRadius: 8,
  padding: '0 12px',
  fontSize: 14,
};
const hintStyle: CSSProperties = { margin: '8px 0 0', fontSize: 12, color: '#667085' };
const sortRowStyle: CSSProperties = { display: 'flex', gap: 8, marginTop: 12 };
const listStyle: CSSProperties = { display: 'flex', flexDirection: 'column', padding: '8px 16px 88px' };
const messageStyle: CSSProperties = { padding: '32px 12px', textAlign: 'center', color: '#667085', fontSize: 14 };
const emptyTitleStyle: CSSProperties = { marginBottom: 6, color: '#101828', fontSize: 16, fontWeight: 700 };
const errorStyle: CSSProperties = { padding: 12, color: '#B42318', fontSize: 13 };
const retryStyle: CSSProperties = {
  marginTop: 8,
  minHeight: 36,
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #fff)',
  color: '#175CD3',
};
