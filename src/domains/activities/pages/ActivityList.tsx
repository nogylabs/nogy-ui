import { useEffect, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ChevronLeft, ChevronRight, ListTodo, Download, Settings } from 'lucide-react';
import ActivityDetailModal from '../components/ActivityDetailModal';
import ActivityDetailPanel from '../components/ActivityDetailPanel';
import ActivityTable from '../components/ActivityTable';
import FieldCustomizationModal from '../components/FieldCustomizationModal';
import { exportCSV, reorderActivities } from '../lib/activity-list-actions';

type Activity = {
  id: string;
  key: string;
  summary: string;
  rank?: string | null;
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
  const [activities, setActivities] = useState<Activity[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [limit] = useState(50);
  const [hasScheme, setHasScheme] = useState(true);
  const [highlightedActivityId, setHighlightedActivityId] = useState<string | null>(null);
  const [highlightHandled, setHighlightHandled] = useState(false);
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const [selectedActivities, setSelectedActivities] = useState<Set<string>>(new Set());
  const [draggedActivityId, setDraggedActivityId] = useState<string | null>(null);
  const [availableFields, setAvailableFields] = useState<FieldDefinition[]>([]);
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  const [columnOrder, setColumnOrder] = useState<string[]>([]);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [expandedActivityId, setExpandedActivityId] = useState<string | null>(null);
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
  }, [workspaceId, offset]);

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
      const response = await fetch(`${base}/api/workspaces/${workspaceId}/activities?limit=${limit}&offset=${offset}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error('Failed to fetch activities');
      
      const data = await response.json();
      console.log('Activities response:', data);
      setActivities(data.activities || []);
      setTotal(data.total || 0);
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
      return;
    }

    try {
      const newActivities = await reorderActivities(
        workspaceId!,
        activities,
        draggedActivityId,
        targetActivityId,
      );
      setActivities(newActivities as Activity[]);
      setDraggedActivityId(null);

      await fetchActivities();
    } catch (error) {
      console.error('Failed to reorder activities:', error);
      await fetchActivities();
      setDraggedActivityId(null);
    }
  };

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
      setSelectedActivities(new Set(activities.map(a => a.id)));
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

  if (activities.length === 0) {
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

  const startIndex = offset + 1;
  const endIndex = Math.min(offset + limit, total);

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
          activities={activities}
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
        />
      </div>
    </>
  );

  return (
    <div style={showSplitPanel ? splitOuterStyle : containerStyle}>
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
  flex: 1,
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
const tableWrapStyle: React.CSSProperties = { padding: 24, overflow: 'auto', minHeight: 0 };
const paginationStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 16 };
const paginationBtnStyle: React.CSSProperties = { padding: '6px 8px', background: '#fff', border: '1px solid #EAECF0', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center' };
const actionButtonStyle: React.CSSProperties = { padding: '8px 12px', background: '#fff', border: '1px solid #EAECF0', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#344054' };
const emptyStateStyle: React.CSSProperties = { textAlign: 'center', padding: 60, display: 'flex', flexDirection: 'column', alignItems: 'center' };
const configureBtnStyle: React.CSSProperties = { padding: '10px 20px', background: '#111827', color: '#fff', border: 'none', borderRadius: 6, fontSize: 14, fontWeight: 500, cursor: 'pointer' };
