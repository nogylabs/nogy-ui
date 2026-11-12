import type { CSSProperties } from 'react';
import { ChevronRight, FileText } from 'lucide-react';
import { useActivityCardGesture } from '../../activities/components/useActivityCardGesture';
import { formatFeedTime } from '../../../shared/components/MobileCursorFeed';
import type { WikiSearchFeedItem } from '../../search/api/knowledge-search-api';

type Props = {
  item: WikiSearchFeedItem & { id: string };
  sortBy: 'updatedAt' | 'createdAt';
  onOpen: () => void;
  onActions: () => void;
};

export default function MobileWikiFeedRow({ item, sortBy, onOpen, onActions }: Props) {
  const gesture = useActivityCardGesture({
    onOpen,
    onLongPress: onActions,
    onRevealActions: onActions,
  });

  return (
    <button
      type="button"
      style={{
        ...rowStyle,
        transform: gesture.offsetX ? `translateX(${gesture.offsetX}px)` : undefined,
      }}
      {...gesture.handlers}
    >
      <FileText size={18} color="#344054" style={{ flexShrink: 0 }} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={itemTitleStyle}>{item.title}</span>
        <span style={metaStyle}>
          {item.workspace.name} · {sortBy === 'createdAt' ? 'Created' : 'Updated'}{' '}
          {formatFeedTime(sortBy === 'createdAt' ? item.createdAt : item.updatedAt)}
        </span>
        {item.snippet ? <span style={snippetStyle}>{item.snippet}</span> : null}
      </span>
      <ChevronRight size={16} color="#98A2B3" />
    </button>
  );
}

const rowStyle: CSSProperties = {
  width: '100%',
  display: 'flex',
  alignItems: 'flex-start',
  gap: 12,
  padding: '12px 0',
  border: 'none',
  borderBottom: '1px solid #F2F4F7',
  background: 'transparent',
  textAlign: 'left',
  cursor: 'pointer',
  touchAction: 'pan-y',
};
const itemTitleStyle: CSSProperties = {
  display: 'block',
  fontSize: 15,
  fontWeight: 600,
  color: '#101828',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};
const metaStyle: CSSProperties = { display: 'block', marginTop: 2, fontSize: 12, color: '#667085' };
const snippetStyle: CSSProperties = {
  display: 'block',
  marginTop: 4,
  fontSize: 13,
  color: '#475467',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};
