import { ChevronDown } from 'lucide-react';
import type { CSSProperties } from 'react';

export type LoadMoreButtonProps = {
  visibleCount: number;
  totalCount: number;
  loading?: boolean;
  disabled?: boolean;
  onLoadMore: () => void;
};

export default function LoadMoreButton({
  visibleCount,
  totalCount,
  loading = false,
  disabled = false,
  onLoadMore,
}: LoadMoreButtonProps) {
  if (totalCount <= 0) return null;
  const showButton = visibleCount < totalCount;

  return (
    <div style={wrapStyle}>
      <p style={countStyle}>
        Showing {visibleCount} of {totalCount}
      </p>
      {showButton && (
        <button
          type="button"
          style={buttonStyle}
          onClick={onLoadMore}
          disabled={disabled || loading}
          aria-busy={loading}
        >
          <ChevronDown size={16} />
          {loading ? 'Loading…' : 'See More'}
        </button>
      )}
    </div>
  );
}

const wrapStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  paddingTop: 12,
};

const countStyle: CSSProperties = {
  margin: 0,
  fontSize: 12,
  color: '#667085',
  textAlign: 'center',
};

const buttonStyle: CSSProperties = {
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
