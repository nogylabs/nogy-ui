import { readablePath } from '../../../shared/routing/readable-path';
import { useEffect, useState } from 'react';
import { ExternalLink, Link2 } from 'lucide-react';
import RelationshipEntityIcon from './RelationshipEntityIcon';
import { useNavigate } from 'react-router-dom';
import {
  fetchWikiBacklinks,
  type RelationshipBacklinkItem,
} from '../api/relationships-api';

type Props = {
  pageId: string;
};

export default function WikiUsedByActivities({ pageId }: Props) {
  const navigate = useNavigate();
  const [items, setItems] = useState<RelationshipBacklinkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void fetchWikiBacklinks(pageId)
      .then((data) => {
        if (!cancelled) setItems(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load backlinks');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pageId]);

  return (
    <section style={panelStyle}>
      <div style={headerStyle}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Link2 size={15} />
          <span>Used by activities</span>
        </span>
        <span style={countStyle}>{items.length}</span>
      </div>

      {loading ? <div style={emptyStyle}>Loading backlinks…</div> : null}
      {!loading && error ? <div style={{ ...emptyStyle, color: '#B42318' }}>{error}</div> : null}
      {!loading && !error && items.length === 0 ? <div style={emptyStyle}>No activity links yet.</div> : null}

      {!loading && !error && items.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {items.map((item) => (
            <button
              key={item.relationshipId}
              type="button"
              onClick={() =>
                navigate(readablePath(item.canonicalPath, `/workspaces/${item.workspaceId}/activities/${encodeURIComponent(item.id)}`))
              }
              style={rowStyle}
            >
              <span style={iconStyle}>
                <RelationshipEntityIcon
                  type="ACTIVITY"
                  activityTypeIcon={item.activityTypeIcon}
                  activityTypeColor={item.activityTypeColor}
                />
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={rowTitleStyle}>
                  <strong>{item.key}</strong> {item.title}
                </span>
                <span style={rowMetaStyle}>
                  {item.inverseLabel} · {item.workspaceName}
                </span>
              </span>
              <ExternalLink size={14} color="#98A2B3" />
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

const panelStyle: React.CSSProperties = {
  padding: 16,
  borderBottom: '1px solid #EAECF0',
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  fontSize: 13,
  fontWeight: 600,
  color: '#101828',
};

const countStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: 22,
  height: 20,
  padding: '0 8px',
  borderRadius: 999,
  background: '#F2F4F7',
  color: '#344054',
  fontSize: 11,
  fontWeight: 600,
};

const emptyStyle: React.CSSProperties = {
  fontSize: 12,
  color: '#667085',
};

const rowStyle: React.CSSProperties = {
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  border: '1px solid #EAECF0',
  borderRadius: 10,
  background: '#FFFFFF',
  padding: '10px 12px',
  textAlign: 'left',
  cursor: 'pointer',
};

const iconStyle: React.CSSProperties = {
  width: 28,
  height: 28,
  borderRadius: 8,
  border: '1px solid #EAECF0',
  background: '#F9FAFB',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

const rowTitleStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 13,
  color: '#101828',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const rowMetaStyle: React.CSSProperties = {
  display: 'block',
  marginTop: 4,
  fontSize: 12,
  color: '#667085',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};
