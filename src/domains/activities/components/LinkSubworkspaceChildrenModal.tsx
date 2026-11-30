import { useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';
import { getLucideIconByName } from '../../../shared/lib/lucideIcon';
import ActionButton from '../../../shared/components/ActionButton';
import { NgSpinner } from '../../../shared/loading';
import {
  fetchLinkChildCandidates,
  postLinkChildren,
  type LinkChildCandidate,
} from '../api/link-child-api';

type Props = {
  isOpen: boolean;
  leafActivityId: string;
  leafKey?: string;
  onClose: () => void;
  /** Called only after at least one child linked; parent should update table + toast in place. */
  onLinked?: (linked: LinkChildCandidate[]) => void;
};

export default function LinkSubworkspaceChildrenModal({
  isOpen,
  leafActivityId,
  leafKey,
  onClose,
  onLinked,
}: Props) {
  const [items, setItems] = useState<LinkChildCandidate[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [fetching, setFetching] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useCancelOnEscape(isOpen && !loading, onClose);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedIds([]);
    setError('');
    setQuery('');
    setLoading(false);
  }, [isOpen, leafActivityId]);

  useEffect(() => {
    if (!isOpen || !leafActivityId || loading) return;
    let cancelled = false;
    setFetching(true);
    const handle = window.setTimeout(() => {
      fetchLinkChildCandidates(leafActivityId, { top: 5, q: query })
        .then((next) => {
          if (cancelled) return;
          setItems(next);
        })
        .catch((e) => {
          if (cancelled) return;
          setItems([]);
          setError(e instanceof Error ? e.message : 'Failed to load candidates');
        })
        .finally(() => {
          if (!cancelled) setFetching(false);
        });
    }, query ? 200 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [isOpen, leafActivityId, query, loading]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const toggle = (id: string) => {
    if (loading) return;
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleLink = async () => {
    setError('');
    if (!selectedIds.length || loading) {
      if (!selectedIds.length) setError('Select at least one activity');
      return;
    }
    setLoading(true);
    try {
      const result = await postLinkChildren(leafActivityId, selectedIds);
      if (!result.linked.length) {
        setError(result.failed.map((f) => f.error).join('; ') || 'Nothing was linked');
        setLoading(false);
        return;
      }

      const linkedPayload: LinkChildCandidate[] = result.linked.map((l) => {
        const fromList = items.find((i) => i.id === l.id);
        return {
          id: l.id,
          key: l.key,
          summary: l.summary,
          updatedAt: fromList?.updatedAt || '',
          workspaceId: l.workspaceId,
          workspaceSlug: fromList?.workspaceSlug,
          workspaceName: fromList?.workspaceName,
          activityType: l.activityType || fromList?.activityType || null,
          currentStatus: l.currentStatus ?? null,
          assignee: l.assignee ?? null,
          priorityOption: l.priorityOption ?? null,
        };
      });

      // Close first so parent can update children table in place (panel or full page — no navigation).
      setLoading(false);
      onClose();
      onLinked?.(linkedPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error. Please try again.');
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      style={overlayStyle}
      onClick={() => {
        if (!loading) onClose();
      }}
    >
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h3 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>Link child</h3>
          <button
            type="button"
            onClick={() => {
              if (!loading) onClose();
            }}
            style={{
              ...closeBtnStyle,
              opacity: loading ? 0.45 : 1,
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
            aria-label="Close"
            disabled={loading}
          >
            <X size={20} />
          </button>
        </div>

        {loading ? (
          <div style={linkingBodyStyle}>
            <NgSpinner size="lg" decorative />
            <p style={linkingCopyStyle}>Linking children…</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 16 }}>
            {error ? <div style={errorStyle}>{error}</div> : null}

            <div style={{ fontSize: 13, color: '#667085', lineHeight: 1.45 }}>
              Select eligible activities from this workspace or permitted child workspaces to link under{' '}
              <strong style={{ color: '#111827' }}>{leafKey || 'this activity'}</strong>.
              Activities that already have a parent are hidden.
            </div>

            <div style={searchWrapStyle}>
              <Search size={14} style={{ color: '#667085' }} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by key or summary…"
                style={searchInputStyle}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleLink();
                  }
                }}
              />
            </div>

            <div style={listStyle}>
              {fetching ? <div style={emptyStyle}>Loading…</div> : null}
              {!fetching && items.length === 0 ? (
                <div style={emptyStyle}>No linkable activities found</div>
              ) : null}
              {!fetching &&
                items.map((item) => {
                  const Icon = item.activityType?.icon
                    ? getLucideIconByName(item.activityType.icon)
                    : null;
                  const checked = selectedSet.has(item.id);
                  const wsLabel = item.workspaceName || item.workspaceSlug || '';
                  return (
                    <label key={item.id} style={optionStyle}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggle(item.id)}
                        style={{ marginTop: 2 }}
                      />
                      <span style={iconTileStyle}>
                        {Icon ? (
                          <Icon size={14} style={{ color: item.activityType?.color || '#667085' }} />
                        ) : null}
                      </span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={optionPrimaryStyle}>
                          {item.key} — {item.summary}
                        </div>
                        {wsLabel ? (
                          <div style={{ fontSize: 11, color: '#98A2B3', marginTop: 2 }}>{wsLabel}</div>
                        ) : null}
                      </div>
                    </label>
                  );
                })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
              <ActionButton text="Cancel" color="gray" enabled onClick={onClose} />
              <ActionButton
                text={selectedIds.length ? `Link (${selectedIds.length})` : 'Link'}
                color="black"
                type="button"
                enabled={selectedIds.length > 0}
                onClick={() => void handleLink()}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'rgba(0, 0, 0, 0.5)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 2000,
};

const modalStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  padding: 24,
  width: '90%',
  maxWidth: 520,
  maxHeight: '85vh',
  overflow: 'auto',
  boxShadow: '0 20px 40px rgba(16, 24, 40, 0.18)',
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: 16,
};

const closeBtnStyle: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  padding: 4,
  color: '#667085',
};

const linkingBodyStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 12,
  padding: '36px 12px 28px',
  textAlign: 'center',
};

const linkingCopyStyle: React.CSSProperties = {
  margin: 0,
  fontSize: 14,
  color: '#344054',
  lineHeight: 1.45,
};

const errorStyle: React.CSSProperties = {
  background: '#FEF3F2',
  border: '1px solid #FDA29B',
  color: '#B42318',
  borderRadius: 8,
  padding: '10px 12px',
  fontSize: 13,
};

const searchWrapStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  border: '1px solid #EAECF0',
  borderRadius: 8,
  padding: '8px 10px',
  background: 'var(--ng-surface-panel, #fff)',
};

const searchInputStyle: React.CSSProperties = {
  flex: 1,
  border: 'none',
  outline: 'none',
  fontSize: 13,
  background: 'transparent',
};

const listStyle: React.CSSProperties = {
  display: 'grid',
  gap: 4,
  maxHeight: 280,
  overflowY: 'auto',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  padding: 6,
};

const emptyStyle: React.CSSProperties = {
  fontSize: 13,
  color: '#98A2B3',
  padding: '12px 8px',
  textAlign: 'center',
};

const optionStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: 8,
  padding: '8px 6px',
  borderRadius: 6,
  cursor: 'pointer',
};

const iconTileStyle: React.CSSProperties = {
  width: 18,
  height: 18,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

const optionPrimaryStyle: React.CSSProperties = {
  fontSize: 13,
  color: '#344054',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};
