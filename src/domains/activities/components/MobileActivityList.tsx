import type { CSSProperties } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import MobileActivityCard from './MobileActivityCard';
import type { MobileActivityCardModel } from './mobileActivityCardModel';

type MobileActivityListProps = {
  items: MobileActivityCardModel[];
  loading: boolean;
  error?: string | null;
  emptyTitle: string;
  emptyMessage: string;
  showWorkspace: boolean;
  highlightedId?: string | null;
  pageLabel: string;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onOpen: (activity: MobileActivityCardModel) => void;
};

export default function MobileActivityList({
  items,
  loading,
  error,
  emptyTitle,
  emptyMessage,
  showWorkspace,
  highlightedId,
  pageLabel,
  canPrev,
  canNext,
  onPrev,
  onNext,
  onOpen,
}: MobileActivityListProps) {
  return (
    <div style={listStyle}>
      {error ? <div style={errorStyle}>{error}</div> : null}
      {loading && items.length === 0 ? <div style={messageStyle}>Loading activities…</div> : null}
      {!loading && !error && items.length === 0 ? (
        <div style={messageStyle}>
          <div style={emptyTitleStyle}>{emptyTitle}</div>
          <div>{emptyMessage}</div>
        </div>
      ) : null}
      {items.map((activity) => (
        <MobileActivityCard
          key={activity.id}
          activity={activity}
          showWorkspace={showWorkspace}
          highlighted={activity.id === highlightedId}
          onOpen={onOpen}
        />
      ))}
      <div style={pagerStyle}>
        <button type="button" aria-label="Previous page" disabled={!canPrev} onClick={onPrev} style={pagerButtonStyle(!canPrev)}>
          <ChevronLeft size={16} />
        </button>
        <span style={pageLabelStyle}>{loading ? 'Loading…' : pageLabel}</span>
        <button type="button" aria-label="Next page" disabled={!canNext} onClick={onNext} style={pagerButtonStyle(!canNext)}>
          <ChevronRight size={16} />
        </button>
      </div>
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

const messageStyle: CSSProperties = {
  padding: '32px 12px',
  textAlign: 'center',
  color: '#667085',
  fontSize: 14,
};

const emptyTitleStyle: CSSProperties = {
  marginBottom: 6,
  color: '#101828',
  fontSize: 16,
  fontWeight: 700,
};

const errorStyle: CSSProperties = {
  padding: 12,
  color: '#B42318',
  fontSize: 13,
};

const pagerStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  marginTop: 4,
};

const pageLabelStyle: CSSProperties = {
  minWidth: 0,
  color: '#667085',
  fontSize: 13,
  textAlign: 'center',
};

function pagerButtonStyle(disabled: boolean): CSSProperties {
  return {
    width: 40,
    height: 40,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '1px solid #EAECF0',
    borderRadius: 8,
    background: '#FFFFFF',
    color: '#344054',
    opacity: disabled ? 0.45 : 1,
    cursor: disabled ? 'not-allowed' : 'pointer',
  };
}
