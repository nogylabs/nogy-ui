import { ChevronDown, History, User } from 'lucide-react';
import { formatLocalDateTimeYmdHms } from '../../activities/lib/format-activity-date';
import { useWikiPageHistory } from '../hooks/useWikiPageHistory';

type HistoryState = ReturnType<typeof useWikiPageHistory>;

type Props = {
  pageId?: string;
  historyState?: HistoryState;
};

export default function WikiPageHistorySection({ pageId, historyState }: Props) {
  const internalState = useWikiPageHistory(historyState ? undefined : pageId);
  const { items, loading, error, hasMore, loadMore } = historyState ?? internalState;

  if (loading && items.length === 0) {
    return <p style={mutedSmallStyle}>Loading history…</p>;
  }

  return (
    <div style={historyListStyle}>
      {items.map((event) => (
        <div key={event.id} style={historyItemStyle}>
          <div style={historyIconStyle}>
            <User size={16} />
          </div>
          <div style={{ flex: 1 }}>
            <p style={historyTextStyle}>{event.message}</p>
            <p style={mutedSmallStyle}>{formatLocalDateTimeYmdHms(event.createdAt)}</p>
          </div>
        </div>
      ))}

      {!loading && items.length === 0 ? (
        <p style={emptyStyle}>
          <History size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          No history yet.
        </p>
      ) : null}

      {error ? <p style={errorTextStyle}>{error}</p> : null}

      {hasMore ? (
        <button style={loadMoreButtonStyle} type="button" onClick={loadMore} disabled={loading}>
          <ChevronDown size={16} />
          Show More
        </button>
      ) : null}
    </div>
  );
}

const historyListStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 12 };
const historyItemStyle: React.CSSProperties = { display: 'flex', gap: 12, alignItems: 'flex-start' };
const historyIconStyle: React.CSSProperties = {
  width: 32,
  height: 32,
  borderRadius: '50%',
  background: '#F2F4F7',
  color: '#344054',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};
const historyTextStyle: React.CSSProperties = { margin: 0, fontSize: 14, color: '#344054', lineHeight: 1.5 };
const mutedSmallStyle: React.CSSProperties = { margin: '4px 0 0', fontSize: 12, color: '#667085' };
const emptyStyle: React.CSSProperties = { margin: 0, fontSize: 13, color: '#667085', textAlign: 'center', padding: '8px 0' };
const loadMoreButtonStyle: React.CSSProperties = {
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  padding: '8px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #fff)',
  color: '#344054',
  cursor: 'pointer',
  fontSize: 13,
};
const errorTextStyle: React.CSSProperties = { margin: 0, color: '#b42318', fontSize: 12 };
