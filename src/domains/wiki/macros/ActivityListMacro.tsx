import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { fetchWikiBacklinks, type RelationshipBacklinkItem } from '../../relationships/api/relationships-api';
import MacroWrapper from './MacroWrapper';

type Props = {
  pageId: string;
  isEditing: boolean;
  onConfigure?: () => void;
  onOpenActivity?: (activityId: string, workspaceId: string) => void;
};

export default function ActivityListMacro({
  pageId,
  isEditing,
  onConfigure,
  onOpenActivity,
}: Props) {
  const [rows, setRows] = useState<RelationshipBacklinkItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void fetchWikiBacklinks(pageId)
      .then((data) => {
        if (!cancelled) setRows(data);
      })
      .catch(() => {
        if (!cancelled) setRows([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pageId]);

  if (!loading && rows.length === 0 && !isEditing) return null;

  return (
    <MacroWrapper isEditing={isEditing} onConfigure={onConfigure}>
      <div className="wiki-macro-card-shell">
        <div className="wiki-macro-card-header">
          <ExternalLink size={16} />
          <span className="wiki-macro-card-header-title">
            Related Activities{' '}
            <span className="wiki-macro-card-count">({rows.length})</span>
          </span>
        </div>
        {!loading && rows.length === 0 ? (
          <div className="wiki-macro-card-body">
            <div className="wiki-macro-empty-state">
              <ExternalLink size={18} />
              <div>
                <p className="wiki-macro-empty-title">No related activities yet</p>
                <p className="wiki-macro-empty-copy">
                  This macro will list activities once relationships point to this page.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="wiki-macro-activity-table-wrap">
            <table className="wiki-macro-activity-table">
              <thead>
                <tr>
                  {['Key', 'Summary', 'Relation', 'Workspace'].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={4} className="wiki-macro-activity-loading">
                      Loading…
                    </td>
                  </tr>
                )}
                {!loading &&
                  rows.map((a) => (
                    <tr key={a.relationshipId}>
                      <td>
                        <button
                          type="button"
                          className="wiki-macro-activity-key"
                          onClick={() => onOpenActivity?.(a.id, a.workspaceId)}
                        >
                          {a.key ?? a.id.slice(0, 8)}
                        </button>
                      </td>
                      <td className="wiki-macro-activity-summary">{a.title}</td>
                      <td>
                        <span className="wiki-macro-activity-badge">{a.inverseLabel}</span>
                      </td>
                      <td className="wiki-macro-activity-workspace">{a.workspaceName}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </MacroWrapper>
  );
}
