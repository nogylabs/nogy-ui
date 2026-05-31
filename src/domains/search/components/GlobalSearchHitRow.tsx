import * as LucideIcons from 'lucide-react';
import { Clock, FileText, FolderGit2 } from 'lucide-react';
import type { GlobalSearchActivityHit, GlobalSearchWikiHit } from '../api/global-search-api';
import type { GlobalSearchRecentItem } from '../hooks/useGlobalSearchRecent';
import { formatRecentRelative } from '../hooks/useGlobalSearchRecent';

export type GlobalSearchRow =
  | { type: 'recent-query'; id: string; query: string }
  | { type: 'recent-item'; id: string; item: GlobalSearchRecentItem }
  | { type: 'activity'; id: string; hit: GlobalSearchActivityHit }
  | { type: 'wiki'; id: string; hit: GlobalSearchWikiHit };

type Props = {
  row: GlobalSearchRow;
  selected?: boolean;
  onSelect: () => void;
};

function ActivityTypeIcon({ icon, color }: { icon: string | null; color: string | null }) {
  if (!icon) return <FolderGit2 size={14} style={{ color: '#667085' }} />;
  const IconComponent = (LucideIcons as any)[icon];
  if (!IconComponent) return <FolderGit2 size={14} style={{ color: '#667085' }} />;
  return <IconComponent size={14} style={{ color: color || '#667085' }} />;
}

export default function GlobalSearchHitRow({ row, selected, onSelect }: Props) {
  if (row.type === 'recent-query') {
    return (
      <button
        type="button"
        role="option"
        aria-selected={selected}
        onMouseDown={(e) => e.preventDefault()}
        onClick={onSelect}
        style={{ ...itemStyle, ...(selected ? selectedItemStyle : null) }}
      >
        <span style={iconTileStyle}>
          <Clock size={14} color="#667085" />
        </span>
        <div style={textWrapStyle}>
          <div style={primaryLineStyle}>{row.query}</div>
        </div>
        <span style={trailingStyle}>Recent search</span>
      </button>
    );
  }

  if (row.type === 'recent-item') {
    const item = row.item;
    if (item.kind === 'activity') {
      return (
        <button
          type="button"
          role="option"
          aria-selected={selected}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onSelect}
          style={{ ...itemStyle, ...(selected ? selectedItemStyle : null) }}
        >
          <span style={iconTileStyle}>
            <ActivityTypeIcon icon={item.activityTypeIcon} color={item.activityTypeColor} />
          </span>
          <div style={textWrapStyle}>
            <div style={primaryLineStyle}>
              <span style={{ fontWeight: 700 }}>{item.key}</span>
              <span style={{ fontWeight: 500, color: '#344054' }}> {item.summary}</span>
            </div>
            <div style={metaLineStyle}>Activity · {item.workspaceName}</div>
          </div>
          <span style={trailingStyle}>{formatRecentRelative(item.openedAt)}</span>
        </button>
      );
    }
    return (
      <button
        type="button"
        role="option"
        aria-selected={selected}
        onMouseDown={(e) => e.preventDefault()}
        onClick={onSelect}
        style={{ ...itemStyle, ...(selected ? selectedItemStyle : null) }}
      >
        <span style={iconTileStyle}>
          <FileText size={14} color="#667085" />
        </span>
        <div style={textWrapStyle}>
          <div style={primaryLineStyle}>{item.title}</div>
          <div style={metaLineStyle}>Page · {item.workspaceName}</div>
        </div>
        <span style={trailingStyle}>{formatRecentRelative(item.openedAt)}</span>
      </button>
    );
  }

  if (row.type === 'activity') {
    const hit = row.hit;
    return (
      <button
        type="button"
        role="option"
        aria-selected={selected}
        onMouseDown={(e) => e.preventDefault()}
        onClick={onSelect}
        style={{ ...itemStyle, ...(selected ? selectedItemStyle : null) }}
      >
        <span style={iconTileStyle}>
          <ActivityTypeIcon icon={hit.activityType.icon} color={hit.activityType.color} />
        </span>
        <div style={textWrapStyle}>
          <div style={primaryLineStyle}>
            <span style={{ fontWeight: 700 }}>{hit.key}</span>
            <span style={{ fontWeight: 500, color: '#344054' }}> {hit.summary}</span>
          </div>
          {hit.snippet ? <div style={snippetLineStyle}>{hit.snippet}</div> : null}
          <div style={metaLineStyle}>
            {hit.activityType.name} · {hit.workspace.name}
          </div>
        </div>
      </button>
    );
  }

  const hit = row.hit;
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onSelect}
      style={{ ...itemStyle, ...(selected ? selectedItemStyle : null) }}
    >
      <span style={iconTileStyle}>
        <FileText size={14} color="#667085" />
      </span>
      <div style={textWrapStyle}>
        <div style={primaryLineStyle}>{hit.title}</div>
        {hit.snippet ? <div style={snippetLineStyle}>{hit.snippet}</div> : null}
        <div style={metaLineStyle}>Page · {hit.workspace.name}</div>
      </div>
    </button>
  );
}

const itemStyle: React.CSSProperties = {
  width: '100%',
  display: 'flex',
  alignItems: 'flex-start',
  gap: 10,
  padding: '8px 12px',
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  textAlign: 'left',
};

const selectedItemStyle: React.CSSProperties = {
  background: '#F9FAFB',
};

const iconTileStyle: React.CSSProperties = {
  width: 24,
  height: 24,
  borderRadius: 6,
  border: '1px solid #EAECF0',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: '#F9FAFB',
  flex: '0 0 auto',
  marginTop: 1,
};

const textWrapStyle: React.CSSProperties = {
  flex: 1,
  minWidth: 0,
};

const primaryLineStyle: React.CSSProperties = {
  fontSize: 13,
  color: '#111827',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const snippetLineStyle: React.CSSProperties = {
  fontSize: 12,
  color: '#667085',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  marginTop: 2,
};

const metaLineStyle: React.CSSProperties = {
  fontSize: 12,
  color: '#667085',
  marginTop: 2,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const trailingStyle: React.CSSProperties = {
  fontSize: 11,
  color: '#98A2B3',
  flexShrink: 0,
  marginTop: 2,
};

export function sectionHeadingStyle(): React.CSSProperties {
  return {
    padding: '8px 12px 4px',
    fontSize: 11,
    fontWeight: 600,
    color: '#667085',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  };
}
