import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, X } from 'lucide-react';
import WorkflowModal from '../../activity-flows/components/WorkflowModal';
import ActivityDetailView from '../components/ActivityDetailView';

interface ActivityDetails {
  id: string;
  key: string;
  summary: string;
  description: string | null;
  activityType: {
    id: string;
    name: string;
    icon?: string;
    color?: string;
  };
  currentStatus: {
    id: string;
    name: string;
    color?: string;
    category: string;
  };
  flow: {
    id: string;
    name: string;
    currentVersion: number;
    nodes?: any[];
    transitions?: any[];
  } | null;
  fields: Array<{
    fieldId: string;
    fieldName: string;
    fieldKey: string;
    value: any;
    isEditable: boolean;
    isSystem: boolean;
    fieldType: string;
    required: boolean;
    options?: Array<{ id: string; label: string; color?: string; }>;
    settings?: any;
    uiHint?: string;
  }>;
  comments: Array<{
    id: string;
    text: string;
    author: { id: string; email: string; fullName?: string };
    createdAt: string;
    updatedAt: string;
  }>;
  reporter: { id: string; email: string; fullName?: string };
  assignee: { id: string; email: string; fullName?: string } | null;
  createdAt: string;
  updatedAt: string;
}

export default function Browse() {
  const { key } = useParams<{ key: string }>();
  const navigate = useNavigate();
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
  const [loading, setLoading] = useState(true);
  const [activity, setActivity] = useState<ActivityDetails | null>(null);
  const [activityId, setActivityId] = useState<string | null>(null);
  const [users, setUsers] = useState<Array<{ id: string; email: string; fullName?: string }>>([]);
  const [showWorkflow, setShowWorkflow] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string>('');
  const [validStatuses, setValidStatuses] = useState<ActivityDetails['currentStatus'][]>([]);
  const [movingStatus, setMovingStatus] = useState(false);
  const [isEditingDescription, setIsEditingDescription] = useState(false);
  const [editingField, setEditingField] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<any>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (key) {
      fetchActivityByKey();
    }
  }, [key]);

  const fetchActivityByKey = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      
      const response = await fetch(`${base}/api/workspaces`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.ok) {
        const workspaces = await response.json();
        
        for (const workspace of workspaces) {
          const activitiesRes = await fetch(`${base}/api/workspaces/${workspace.id}/activities?limit=1000`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          
          if (activitiesRes.ok) {
            const data = await activitiesRes.json();
            const activities = Array.isArray(data) ? data : (data.activities || []);
            const foundActivity = activities.find((a: any) => a.key === key || a.id === key);
            
            if (foundActivity) {
              setActivityId(foundActivity.id);
              fetchActivityDetails(foundActivity.id);
              break;
            }
          }
        }
      }
    } catch (error) {
      console.error('Failed to fetch activity:', error);
      setLoading(false);
    }
  };

  const fetchActivityDetails = async (id: string) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/activities/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.ok) {
        const data = await response.json();
        setActivity(data);
        fetchValidTransitions(id);
      } else {
        console.error('Failed to fetch activity details');
      }

      const usersRes = await fetch(`${base}/api/system/users`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (usersRes.ok) {
        const usersData = await usersRes.json();
        setUsers(usersData);
      }
    } catch (error) {
      console.error('Failed to fetch activity details:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchValidTransitions = async (id: string) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/activities/${id}/valid-transitions`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setValidStatuses(data.validStatuses || []);
      }
    } catch (error) {
      console.error('Failed to fetch valid transitions:', error);
    }
  };

  const handleMoveStatus = async (statusId: string) => {
    if (!activity || !activityId || statusId === activity.currentStatus.id) return;

    try {
      setMovingStatus(true);
      setSaveStatus('Saving...');
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/activities/${activityId}/move-to-status`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ statusId })
      });

      if (response.ok) {
        const selectedStatus = validStatuses.find((status) => status.id === statusId);
        const updatedActivity = await response.json().catch(() => null);
        setActivity(updatedActivity?.id
          ? { ...activity, ...updatedActivity }
          : { ...activity, currentStatus: selectedStatus || activity.currentStatus });
        setSaveStatus('Saved');
        fetchValidTransitions(activityId);
        setTimeout(() => setSaveStatus(''), 2000);
      } else {
        setSaveStatus('Error');
        setTimeout(() => setSaveStatus(''), 2000);
      }
    } catch (error) {
      console.error('Failed to move activity:', error);
      setSaveStatus('Error');
      setTimeout(() => setSaveStatus(''), 2000);
    } finally {
      setMovingStatus(false);
    }
  };

  const handleDescriptionChange = (value: string) => {
    if (!activity) return;
    
    setActivity({
      ...activity,
      description: value
    });

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(async () => {
      try {
        setSaveStatus('Saving...');
        const token = localStorage.getItem('token');
        const response = await fetch(`${base}/api/activities/${activityId}`, {
          method: 'PATCH',
          headers: { 
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ description: value })
        });

        if (response.ok) {
          setSaveStatus('Saved');
          setTimeout(() => setSaveStatus(''), 2000);
        }
      } catch (error) {
        console.error('Failed to save description:', error);
        setSaveStatus('Error');
        setTimeout(() => setSaveStatus(''), 2000);
      }
    }, 500);
  };

  const handleFieldChange = (fieldId: string, value: any) => {
    if (!activity) return;

    setEditValue(value);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(async () => {
      try {
        setSaveStatus('Saving...');
        const token = localStorage.getItem('token');
        const payload = fieldId === 'assigneeId'
          ? { assigneeId: value || null }
          : fieldId === 'reporterId'
            ? { reporterId: value || null }
            : {
                fieldUpdates: {
                  [fieldId]: value,
                },
              };
        const response = await fetch(`${base}/api/activities/${activityId}`, {
          method: 'PATCH',
          headers: { 
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(payload)
        });

        if (response.ok) {
          setSaveStatus('Saved');
          setTimeout(() => setSaveStatus(''), 2000);
          setEditingField(null);
        }
      } catch (error) {
        console.error('Failed to save field:', error);
        setSaveStatus('Error');
        setTimeout(() => setSaveStatus(''), 2000);
      }
    }, 500);
  };

  if (loading) {
    return (
      <div style={containerStyle}>
        <div style={loadingStyle}>
          <div style={spinnerStyle}></div>
          <p>Loading activity...</p>
        </div>
      </div>
    );
  }

  if (!activity) {
    return (
      <div style={containerStyle}>
        <div style={emptyStyle}>
          <h2>Activity not found</h2>
          <button onClick={() => navigate(-1)} style={backButtonStyle}>
            Go back
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div style={containerStyle}>
        <ActivityDetailView
          activity={activity}
          users={users}
          editingField={editingField}
          editValue={editValue}
          saveStatus={saveStatus}
          isEditingDescription={isEditingDescription}
          onDescriptionChange={handleDescriptionChange}
          onStartEditDescription={() => setIsEditingDescription(true)}
          onStopEditDescription={() => setIsEditingDescription(false)}
          onStartEditField={(fieldId, currentValue) => {
            setEditingField(fieldId);
            setEditValue(currentValue);
          }}
          onChangeFieldValue={(value) => setEditValue(value)}
          onFieldSave={handleFieldChange}
          onCancelEditField={() => {
            setEditingField(null);
            setEditValue(null);
          }}
          validStatuses={validStatuses}
          movingStatus={movingStatus}
          onMoveStatus={handleMoveStatus}
          headerActions={(
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => navigate(-1)} style={iconButtonStyle} title="Back">
                <ChevronLeft size={20} />
              </button>
              <button onClick={() => navigate(-1)} style={iconButtonStyle} title="Close">
                <X size={20} />
              </button>
            </div>
          )}
          onShowWorkflow={() => setShowWorkflow(true)}
        />
      </div>

      {/* Workflow Modal */}
      {showWorkflow && activity.flow && (
        <WorkflowModal
          flowId={activity.flow.id}
          currentStatus={activity.currentStatus}
          flowNodes={activity.flow.nodes}
          flowTransitions={activity.flow.transitions}
          flowName={activity.flow.name}
          flowVersion={activity.flow.currentVersion}
          flowStatus="PUBLISHED"
          activityKey={activity.key}
          onClose={() => setShowWorkflow(false)}
        />
      )}
    </>
  );
}

const containerStyle: React.CSSProperties = {
  minHeight: 'calc(100vh - 56px)',
  background: '#fff'
};

const backButtonStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '8px 16px',
  background: '#fff',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  fontSize: 14,
  color: '#344054',
  cursor: 'pointer'
};

const iconButtonStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 4,
  color: '#667085',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center'
};

const loadingStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 100,
  gap: 16
};

const spinnerStyle: React.CSSProperties = {
  width: 40,
  height: 40,
  border: '4px solid #E5E7EB',
  borderTop: '4px solid #000',
  borderRadius: '50%',
  animation: 'spin 1s linear infinite'
};

const emptyStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 100,
  gap: 16
};
