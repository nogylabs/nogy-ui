import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ChevronLeft, ChevronRight, ListTodo, Download, Settings } from 'lucide-react';
import ActivityDetailModal from '../components/ActivityDetailModal';
import ActivityDetailPanel from '../components/ActivityDetailPanel';
import ActivityTable from '../components/ActivityTable';
import FieldCustomizationModal from '../components/FieldCustomizationModal';
import { exportCSV, reorderActivities } from '../lib/activity-list-actions';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';

type Activity = {
  id: string;
  key: string;
  summary: string;
  description?: string | null;
  rank?: string | null;
  parentId?: string | null;
  activityTypeLevel?: number | null;
  /** Hierarchy rendering helpers (computed client-side) */
  treeDepth?: number;
  treeHasChildren?: boolean;
  treeExpanded?: boolean;
  activityType: {
    key: string;
    name: string;
    icon?: string;
    color?: string;
  };
  currentStatus: {
    key: string;
    name: string;
    color?: string;
    category: string;
  };
  reporter: {
    id: string;
    email: string;
    fullName?: string;
  };
  assignee?: {
    id: string;
    email: string;
    fullName?: string;
  } | null;
  updatedAt: string;
};

type FieldDefinition = {
  id: string;
  key: string;
  name: string;
  type: string;
  isSystem: boolean;
};

const SPLIT_PANEL_MIN_WIDTH_PX = 960;

export default function ActivityList() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [allActivities, setAllActivities] = useState<Activity[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [limit] = useState(50);
  const [hasScheme, setHasScheme] = useState(true);
  const [highlightedActivityId, setHighlightedActivityId] = useState<string | null>(null);
  const [highlightHandled, setHighlightHandled] = useState(false);
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const [selectedActivities, setSelectedActivities] = useState<Set<string>>(new Set());
  const [draggedActivityId, setDraggedActivityId] = useState<string | null>(null);
  const [dropIndicator, setDropIndicator] = useState<{ targetId: string; mode: 'before' | 'after' | 'inside' } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [cloneActivityId, setCloneActivityId] = useState<string | null>(null);
  const [deleteActivityId, setDeleteActivityId] = useState<string | null>(null);
  const [cloneSummary, setCloneSummary] = useState('');
  const [cloneDescription, setCloneDescription] = useState('');
  const [cloneWithChildren, setCloneWithChildren] = useState(false);
  const [cloneWithAttachments, setCloneWithAttachments] = useState(false);
  const [cloneLoading, setCloneLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [availableFields, setAvailableFields] = useState<FieldDefinition[]>([]);
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  const [columnOrder, setColumnOrder] = useState<string[]>([]);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [expandedActivityId, setExpandedActivityId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [useSplitDetailPanel, setUseSplitDetailPanel] = useState(
    () => typeof window !== 'undefined' && window.innerWidth >= SPLIT_PANEL_MIN_WIDTH_PX
  );

  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${SPLIT_PANEL_MIN_WIDTH_PX}px)`);
    const onChange = () => setUseSplitDetailPanel(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (workspaceId) {
      fetchActivities();
      fetchPreferences();
      fetchFieldScheme();
    }
  }, [workspaceId]);

  useEffect(() => {
    const highlightId = searchParams.get('highlight');
    
    if (highlightId && !highlightHandled) {
      setHighlightedActivityId(highlightId);
      setHighlightHandled(true);
      
      setTimeout(() => {
        setSearchParams({});
      }, 500);
    }
  }, [searchParams, highlightHandled, setSearchParams]);

  useEffect(() => {
    if (highlightedActivityId) {
      const timeout = setTimeout(() => {
        setHighlightedActivityId(null);
      }, 10000);
      
      return () => clearTimeout(timeout);
    }
  }, [highlightedActivityId]);

  const fetchActivities = async () => {
    console.log('=== ActivityList fetchActivities called ===');
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      console.log('Fetching schemes...');
      
      const schemesRes = await fetch(`${base}/api/workspaces/${workspaceId}/schemes`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (schemesRes.ok) {
        const schemesData = await schemesRes.json();
        setHasScheme(!!schemesData.screenScheme);
        console.log('Schemes response:', schemesData);
      }

      console.log('Fetching activities...');
      // Phase 1 hierarchy needs the full dataset so tree rows don't split across server pages.
      const response = await fetch(`${base}/api/workspaces/${workspaceId}/activities?limit=1000&offset=0`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error('Failed to fetch activities');
      
      const data = await response.json();
      console.log('Activities response:', data);
      setAllActivities(data.activities || []);
    } catch (error) {
      console.error('Failed to fetch activities:', error);
    } finally {
      console.log('Setting loading to false');
      setLoading(false);
    }
  };

  const fetchPreferences = async () => {
    try {
      const token = localStorage.getItem('token');
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      
      const response = await fetch(`${base}/api/workspaces/${workspaceId}/preferences`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const prefs = await response.json();
        if (prefs.activities_column_order) {
          setColumnOrder(prefs.activities_column_order);
        }
        if (prefs.activities_field_selection) {
          setSelectedFields(prefs.activities_field_selection);
        }
      }
    } catch (error) {
      console.error('Failed to fetch preferences:', error);
    }
  };

  const fetchFieldScheme = async () => {
    try {
      const token = localStorage.getItem('token');
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      
      const response = await fetch(`${base}/api/workspaces/${workspaceId}/field-scheme`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        setAvailableFields(data.fields || []);
        
        if (!selectedFields.length && data.fields) {
          const defaultFields = ['Type', 'Key', 'Summary', 'Reporter', 'Assignee', 'Status', 'Updated'];
          const fieldKeys = data.fields.map((f: FieldDefinition) => f.key);
          setSelectedFields(defaultFields.filter(f => fieldKeys.includes(f) || ['Type', 'Key', 'Summary', 'Reporter', 'Assignee', 'Status', 'Updated'].includes(f)));
        }
      }
    } catch (error) {
      console.error('Failed to fetch field scheme:', error);
    }
  };

  const savePreferences = async (preferenceType: string, preferenceValue: any) => {
    try {
      const token = localStorage.getItem('token');
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      
      await fetch(`${base}/api/workspaces/${workspaceId}/preferences`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ preferenceType, preferenceValue }),
      });
    } catch (error) {
      console.error('Failed to save preferences:', error);
    }
  };

  const handleDragStart = (e: React.DragEvent, activityId: string) => {
    setDraggedActivityId(activityId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = async (e: React.DragEvent, targetActivityId: string) => {
    e.preventDefault();
    
    if (!draggedActivityId || draggedActivityId === targetActivityId) {
      setDraggedActivityId(null);
      setDropIndicator(null);
      return;
    }

    try {
      const mode = dropIndicator?.targetId === targetActivityId ? dropIndicator.mode : 'before';

      const dragged = allActivities.find(a => a.id === draggedActivityId);
      const target = allActivities.find(a => a.id === targetActivityId);
      const draggedLevel = dragged?.activityTypeLevel ?? null;
      const targetLevel = target?.activityTypeLevel ?? null;

      const isAllowed = (() => {
        if (!dragged || !target) return false;
        if (draggedLevel == null || targetLevel == null) return false;
        if (mode === 'inside') return targetLevel === draggedLevel + 1;
        // orphaning (drop before/after a root item) is allowed
        if ((target.parentId ?? null) === null) return true;
        return (
          draggedLevel === targetLevel &&
          (dragged.parentId ?? null) === (target.parentId ?? null)
        );
      })();

      if (!isAllowed) {
        setToastMessage('Move blocked: drop inside a parent exactly one level above, or reorder within the same sibling set.');
        setDraggedActivityId(null);
        setDropIndicator(null);
        return;
      }

      await reorderActivities(
        workspaceId!,
        visibleActivities,
        draggedActivityId,
        targetActivityId,
        mode,
      );
      setDraggedActivityId(null);
      setDropIndicator(null);

      await fetchActivities();
    } catch (error) {
      console.error('Failed to reorder activities:', error);
      await fetchActivities();
      setDraggedActivityId(null);
      setDropIndicator(null);
    }
  };

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 2800);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const toggleActivitySelection = (activityId: string) => {
    const newSelection = new Set(selectedActivities);
    if (newSelection.has(activityId)) {
      newSelection.delete(activityId);
    } else {
      newSelection.add(activityId);
    }
    setSelectedActivities(newSelection);
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedActivities(new Set(visibleActivities.map(a => a.id)));
    } else {
      setSelectedActivities(new Set());
    }
  };

  const handleFieldSelectionSave = (fields: string[]) => {
    setSelectedFields(fields);
    savePreferences('activities_field_selection', fields);
    setShowSettingsModal(false);
  };

  const handlePrevPage = () => {
    if (offset > 0) {
      setOffset(Math.max(0, offset - limit));
    }
  };

  const handleNextPage = () => {
    if (offset + limit < total) {
      setOffset(offset + limit);
    }
  };

  const defaultColumns = ['Type', 'Key', 'Summary', 'Reporter', 'Assignee', 'Status', 'Updated'];
  const displayColumns = selectedFields.length > 0 ? selectedFields : defaultColumns;

  const buildHierarchy = (items: Activity[], expanded: Set<string>) => {
    const byId = new Map<string, Activity>();
    const childrenByParent = new Map<string, Activity[]>();
    const roots: Activity[] = [];

    items.forEach((a) => {
      byId.set(a.id, a);
    });

    // preserve stable ordering based on the existing list order
    items.forEach((a) => {
      if (a.parentId && byId.has(a.parentId)) {
        const arr = childrenByParent.get(a.parentId) || [];
        arr.push(a);
        childrenByParent.set(a.parentId, arr);
      } else {
        roots.push(a);
      }
    });

    const flatten: Activity[] = [];
    const walk = (node: Activity, depth: number) => {
      const children = childrenByParent.get(node.id) || [];
      const hasChildren = children.length > 0;
      const isExpanded = expanded.has(node.id);
      flatten.push({
        ...node,
        treeDepth: depth,
        treeHasChildren: hasChildren,
        treeExpanded: isExpanded,
      });
      if (hasChildren && isExpanded) {
        children.forEach((c) => walk(c, depth + 1));
      }
    };

    roots.forEach((r) => walk(r, 0));
    return flatten;
  };

  const hierarchyActivities = useMemo(
    () => buildHierarchy(allActivities, expandedIds),
    [allActivities, expandedIds]
  );
  const totalHierarchy = hierarchyActivities.length;
  const visibleActivities = useMemo(
    () => hierarchyActivities.slice(offset, offset + limit),
    [hierarchyActivities, offset, limit]
  );
  const startIndex = Math.min(totalHierarchy, offset + 1);
  const endIndex = Math.min(offset + limit, totalHierarchy);

  useEffect(() => {
    setTotal(totalHierarchy);
    // If collapsing reduces total, clamp offset to last page start.
    if (offset > 0 && offset >= totalHierarchy) {
      setOffset(Math.max(0, Math.floor(Math.max(0, totalHierarchy - 1) / limit) * limit));
    }
  }, [totalHierarchy, offset, limit]);

  if (loading) {
    return (
      <div style={containerStyle}>
        <div style={{ textAlign: 'center', padding: 40, color: '#667085' }}>
          Loading activities...
        </div>
      </div>
    );
  }

  if (!hasScheme) {
    return (
      <div style={containerStyle}>
        <div style={emptyStateStyle}>
          <AlertCircle size={48} style={{ color: '#F59E0B', marginBottom: 16 }} />
          <h3 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8, color: '#111827' }}>
            Configure Activity Settings First
          </h3>
          <p style={{ color: '#667085', marginBottom: 16, fontSize: 14 }}>
            This workspace needs a Screen Scheme configured before activities can be created.
          </p>
          <button
            onClick={() => navigate(`/workspaces/${workspaceId}/settings`)}
            style={configureBtnStyle}
          >
            Go to Settings
          </button>
        </div>
      </div>
    );
  }

  if (allActivities.length === 0) {
    return (
      <div style={containerStyle}>
        <div style={emptyStateStyle}>
          <ListTodo size={48} style={{ color: '#D0D5DD', marginBottom: 16 }} />
          <h3 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8, color: '#111827' }}>
            No activities yet
          </h3>
          <p style={{ color: '#667085', fontSize: 14 }}>
            Create your first activity using the "+ Create" button in the top bar.
          </p>
        </div>
      </div>
    );
  }

  const toggleTreeExpand = (activityId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(activityId)) next.delete(activityId);
      else next.add(activityId);
      return next;
    });
  };

  const detailActivityId = selectedActivityId || expandedActivityId;
  const showDetail = Boolean(detailActivityId);
  const showSplitPanel = useSplitDetailPanel && showDetail;

  const listMain = (
    <>
      {/* Header with actions */}
      <div style={headerStyle}>
        <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>
          Activities
        </h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            onClick={() => exportCSV(workspaceId!, false)}
            style={actionButtonStyle}
            title="Export current page to CSV"
          >
            <Download size={16} />
            <span>Export</span>
          </button>
          <button
            onClick={() => exportCSV(workspaceId!, true)}
            style={actionButtonStyle}
            title="Export all activities to CSV"
          >
            <Download size={16} />
            <span>Export All</span>
          </button>
          <button
            onClick={() => setShowSettingsModal(true)}
            style={actionButtonStyle}
            title="Configure columns and fields"
          >
            <Settings size={16} />
          </button>
          <div style={paginationStyle}>
            <span style={{ fontSize: 13, color: '#667085' }}>
              Showing {startIndex} - {endIndex} of {total}
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={handlePrevPage}
                disabled={offset === 0}
                style={{
                  ...paginationBtnStyle,
                  opacity: offset === 0 ? 0.5 : 1,
                  cursor: offset === 0 ? 'not-allowed' : 'pointer',
                }}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                onClick={handleNextPage}
                disabled={offset + limit >= total}
                style={{
                  ...paginationBtnStyle,
                  opacity: offset + limit >= total ? 0.5 : 1,
                  cursor: offset + limit >= total ? 'not-allowed' : 'pointer',
                }}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div style={tableWrapStyle}>
        <ActivityTable
          activities={visibleActivities}
          displayColumns={displayColumns}
          highlightedActivityId={highlightedActivityId}
          selectedActivityId={detailActivityId}
          selectedActivities={selectedActivities}
          draggedActivityId={draggedActivityId}
          onSelectAll={handleSelectAll}
          onToggleSelection={toggleActivitySelection}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onActivityClick={(id) => setSelectedActivityId(id)}
          onExpandClick={(id) => {
            setExpandedActivityId(id);
            setSelectedActivityId(id);
          }}
          onCloneClick={(id) => {
            const a = allActivities.find((x) => x.id === id);
            setCloneActivityId(id);
            setCloneSummary(a ? `${a.summary} (clone)` : '');
            setCloneDescription(a?.description || '');
            setCloneWithChildren(false);
            setCloneWithAttachments(false);
          }}
          onDeleteClick={(id) => setDeleteActivityId(id)}
          onToggleTreeExpand={toggleTreeExpand}
          dropIndicator={dropIndicator}
          onSetDropIndicator={setDropIndicator}
        />
      </div>
    </>
  );

  return (
    <div style={showSplitPanel ? splitOuterStyle : containerStyle}>
      {toastMessage ? (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            background: '#111827',
            color: '#FFFFFF',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 10,
            padding: '10px 12px',
            fontSize: 13,
            boxShadow: '0 10px 30px rgba(0,0,0,0.25)',
            zIndex: 9999,
            maxWidth: 420,
          }}
        >
          {toastMessage}
        </div>
      ) : null}
      {showSplitPanel ? (
        <div style={splitRowStyle}>
          <div style={splitLeftStyle}>{listMain}</div>
          <div style={splitRightStyle}>
            {detailActivityId && (
              <ActivityDetailPanel
                activityId={detailActivityId}
                onClose={() => {
                  setSelectedActivityId(null);
                  setExpandedActivityId(null);
                }}
                onExpand={(key: string) => navigate(`/workspaces/${workspaceId}/activities/${key}`)}
              />
            )}
          </div>
        </div>
      ) : (
        listMain
      )}

      {/* Activity detail — modal on narrow viewports (NG-059 Q2-B) */}
      {showDetail && !showSplitPanel && (
        <ActivityDetailModal
          activityId={detailActivityId || ''}
          onClose={() => {
            setSelectedActivityId(null);
            setExpandedActivityId(null);
          }}
          onExpand={(key: string) => navigate(`/workspaces/${workspaceId}/activities/${key}`)}
        />
      )}

      {/* Settings Modal */}
      {showSettingsModal && (
        <FieldCustomizationModal
          availableFields={availableFields}
          selectedFields={selectedFields}
          onSave={handleFieldSelectionSave}
          onClose={() => setShowSettingsModal(false)}
        />
      )}

      {/* Clone Modal (simple inline modal) */}
      {cloneActivityId ? (
        <div style={cloneOverlayStyle} onClick={() => !cloneLoading && setCloneActivityId(null)}>
          <div style={cloneModalStyle} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#111827' }}>Clone activity</h3>
              <button
                type="button"
                onClick={() => setCloneActivityId(null)}
                disabled={cloneLoading}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#667085' }}
              >
                ×
              </button>
            </div>

            <div style={{ display: 'grid', gap: 12 }}>
              <div>
                <label style={cloneLabelStyle}>Summary</label>
                <input
                  value={cloneSummary}
                  onChange={(e) => setCloneSummary(e.target.value)}
                  style={cloneInputStyle}
                  placeholder="Summary"
                  disabled={cloneLoading}
                />
              </div>
              <div>
                <label style={cloneLabelStyle}>Description</label>
                <textarea
                  value={cloneDescription}
                  onChange={(e) => setCloneDescription(e.target.value)}
                  style={{ ...cloneInputStyle, minHeight: 90, resize: 'vertical' }}
                  placeholder="Description"
                  disabled={cloneLoading}
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#344054' }}>
                <input
                  type="checkbox"
                  checked={cloneWithChildren}
                  onChange={(e) => setCloneWithChildren(e.target.checked)}
                  disabled={cloneLoading}
                />
                With children (full subtree)
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#344054' }}>
                <input
                  type="checkbox"
                  checked={cloneWithAttachments}
                  onChange={(e) => setCloneWithAttachments(e.target.checked)}
                  disabled={cloneLoading}
                />
                With attachments (only this activity)
              </label>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                <button type="button" onClick={() => setCloneActivityId(null)} style={cloneCancelBtnStyle} disabled={cloneLoading}>
                  Cancel
                </button>
                <button
                  type="button"
                  style={cloneSubmitBtnStyle}
                  disabled={cloneLoading || !cloneSummary.trim()}
                  onClick={async () => {
                    setCloneLoading(true);
                    try {
                      const token = localStorage.getItem('token');
                      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
                      const res = await fetch(`${base}/api/activities/${cloneActivityId}/clone`, {
                        method: 'POST',
                        headers: {
                          Authorization: `Bearer ${token}`,
                          'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                          summary: cloneSummary,
                          description: cloneDescription,
                          withChildren: cloneWithChildren,
                          withAttachments: cloneWithAttachments,
                        }),
                      });
                      if (!res.ok) {
                        const data = await res.json().catch(() => ({}));
                        setToastMessage(data?.error || 'Failed to clone activity');
                        return;
                      }
                      const data = await res.json();
                      setCloneActivityId(null);
                      await fetchActivities();
                      if (data?.id) setHighlightedActivityId(data.id);
                    } catch (e) {
                      setToastMessage('Failed to clone activity');
                    } finally {
                      setCloneLoading(false);
                    }
                  }}
                >
                  {cloneLoading ? 'Cloning…' : 'Clone'}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteActivityId)}
        title="Delete activity"
        message={
          <p style={{ margin: '12px 0 0' }}>
            Are you sure you want to delete <strong>"{allActivities.find((a) => a.id === deleteActivityId)?.summary}"</strong>?
          </p>
        }
        itemLabel={allActivities.find((a) => a.id === deleteActivityId)?.summary || ''}
        confirmLabel="Type the activity summary to confirm:"
        confirmButtonLabel="Delete activity"
        loading={deleteLoading}
        warningBullets={
          deleteActivityId
            ? (() => {
                const children = allActivities.filter((a) => (a.parentId ?? null) === deleteActivityId);
                return children.length > 0 ? [`Has ${children.length} child activities (delete is blocked until moved/removed).`] : [];
              })()
            : []
        }
        onCancel={() => setDeleteActivityId(null)}
        onConfirm={async () => {
          if (!deleteActivityId) return;
          setDeleteLoading(true);
          try {
            const token = localStorage.getItem('token');
            const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
            const res = await fetch(`${base}/api/activities/${deleteActivityId}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) {
              const data = await res.json().catch(() => ({}));
              setToastMessage(data?.error || 'Failed to delete activity');
              return;
            }
            setDeleteActivityId(null);
            await fetchActivities();
          } catch {
            setToastMessage('Failed to delete activity');
          } finally {
            setDeleteLoading(false);
          }
        }}
      />
    </div>
  );
}

const containerStyle: React.CSSProperties = { padding: 0 };
const splitOuterStyle: React.CSSProperties = {
  ...containerStyle,
  display: 'flex',
  flexDirection: 'column',
  minHeight: 'calc(100vh - 56px)',
  padding: 0,
};
const splitRowStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'row',
  flex: 1,
  minHeight: 0,
  gap: 0,
  alignItems: 'stretch',
};
const splitLeftStyle: React.CSSProperties = {
  width: '50%',
  flexShrink: 0,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  minHeight: 0,
  overflow: 'auto',
};
const splitRightStyle: React.CSSProperties = {
  width: '50%',
  flexShrink: 0,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
};
const headerStyle: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 0, padding: 24, borderBottom: '1px solid #EAECF0' };
const tableWrapStyle: React.CSSProperties = { padding: 0, overflow: 'auto', minHeight: 0 };
const paginationStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 16 };
const paginationBtnStyle: React.CSSProperties = { padding: '6px 8px', background: '#fff', border: '1px solid #EAECF0', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center' };
const actionButtonStyle: React.CSSProperties = { padding: '8px 12px', background: '#fff', border: '1px solid #EAECF0', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#344054' };
const emptyStateStyle: React.CSSProperties = { textAlign: 'center', padding: 60, display: 'flex', flexDirection: 'column', alignItems: 'center' };
const configureBtnStyle: React.CSSProperties = { padding: '10px 20px', background: '#111827', color: '#fff', border: 'none', borderRadius: 6, fontSize: 14, fontWeight: 500, cursor: 'pointer' };

const cloneOverlayStyle: React.CSSProperties = {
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

const cloneModalStyle: React.CSSProperties = {
  background: '#fff',
  borderRadius: 12,
  padding: 20,
  width: '90%',
  maxWidth: 560,
  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.2)',
};

const cloneLabelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 13,
  fontWeight: 600,
  marginBottom: 6,
  color: '#344054',
};

const cloneInputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  fontSize: 14,
  outline: 'none',
  fontFamily: 'inherit',
};

const cloneCancelBtnStyle: React.CSSProperties = {
  padding: '10px 16px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: '#fff',
  color: '#344054',
  fontSize: 14,
  fontWeight: 600,
  cursor: 'pointer',
};

const cloneSubmitBtnStyle: React.CSSProperties = {
  padding: '10px 16px',
  border: '1px solid #111827',
  borderRadius: 8,
  background: '#111827',
  color: '#fff',
  fontSize: 14,
  fontWeight: 700,
  cursor: 'pointer',
};
