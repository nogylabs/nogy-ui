import type { CSSProperties } from 'react';
import { ChevronRight, FileText } from 'lucide-react';
import type { WikiTreeNode } from '../api/wiki-api';

type Props = {
  pages: WikiTreeNode[];
  onOpen: (pageId: string) => void;
};

function formatRelative(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diffMs / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(iso).toLocaleDateString();
}

export default function MobileWikiChildList({ pages, onOpen }: Props) {
  if (pages.length === 0) return null;

  return (
    <div>
      {pages.map((page) => (
        <button key={page.id} type="button" onClick={() => onOpen(page.id)} style={rowStyle}>
          <FileText size={18} color="#344054" style={{ flexShrink: 0 }} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ ...titleStyle, display: 'block' }}>{page.title}</span>
            <span style={metaStyle}>
              {page.children.length > 0 ? `${page.children.length} child pages · ` : ''}
              {formatRelative(page.updatedAt)}
            </span>
          </span>
          {page.children.length > 0 ? <ChevronRight size={16} color="#98A2B3" /> : null}
        </button>
      ))}
    </div>
  );
}

const rowStyle: CSSProperties = {
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  gap: 12,
  padding: '12px 0',
  border: 0,
  borderBottom: '1px solid #EAECF0',
  background: 'transparent',
  textAlign: 'left',
  cursor: 'pointer',
};

const titleStyle: CSSProperties = {
  fontSize: 14,
  fontWeight: 600,
  color: '#101828',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  maxWidth: '100%',
};

const metaStyle: CSSProperties = {
  fontSize: 12,
  color: '#667085',
};
