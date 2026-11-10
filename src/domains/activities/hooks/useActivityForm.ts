import { useEffect, useMemo, useState } from 'react';
import { saveLastActivity, getLastActivity } from '../lib/activity-history';
import { pickDefaultActivityTypeId } from '../lib/pick-default-activity-type';
import { fetchActivityPickerUsers } from '../../../shared/lib/activityUserOptions';
import { showNotice } from '../../../shared/components/notice';

export type ActivityType = {
  id: string;
  key: string;
  name: string;
  icon?: string;
  color?: string;
  description?: string;
  level?: number;
  usageCount?: number;
  orderIndex?: number;
};

export type ScreenField = {
  id: string;
  fieldId: string;
  orderIndex: number;
  required: boolean;
  isLocked: boolean;
  field: {
    id: string;
    key: string;
    name: string;
    type: string;
    uiHint: string;
    isSystem: boolean;
    settings: any;
    options?: Array<{
      id: string;
      key: string;
      label: string;
      color?: string;
      orderIndex: number;
    }>;
  };
};

export type User = {
  id: string;
  email: string;
  fullName?: string;
  globalRole?: string;
  avatarFileId?: string | null;
};

export type CreateActivitySuccessPayload = {
  workspaceId: string;
  activityId: string;
  key: string;
  summary: string;
  reporter: { id: string; email: string; fullName?: string | null; avatarFileId?: string | null };
  activityTypeIcon?: string | null;
};

type UseActivityFormOptions = {
  open: boolean;
  defaultWorkspaceId?: string;
  onSuccess: (payload: CreateActivitySuccessPayload) => void;
  onClose: () => void;
};

export function useActivityForm({ open, defaultWorkspaceId, onSuccess, onClose }: UseActivityFormOptions) {
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [pickerUsers, setPickerUsers] = useState<User[]>([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState('');
  const [activityTypes, setActivityTypes] = useState<ActivityType[]>([]);
  const [selectedTypeId, setSelectedTypeId] = useState('');
  const [screenFields, setScreenFields] = useState<ScreenField[]>([]);
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [parentId, setParentId] = useState<string | null>(null);
  const [reporterId, setReporterId] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [createdActivityId, setCreatedActivityId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      fetchInitialData();
    }
  }, [open]);

  useEffect(() => {
    if (!open || !selectedWorkspaceId || !base) return;
    let cancelled = false;
    void (async () => {
      const list = await fetchActivityPickerUsers(base, selectedWorkspaceId);
      if (!cancelled) setPickerUsers(list);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, selectedWorkspaceId, base]);

  const users = useMemo(() => {
    if (!currentUser?.id) return pickerUsers;
    const idx = pickerUsers.findIndex((u) => u.id === currentUser.id);
    if (idx < 0) {
      return [
        {
          id: currentUser.id,
          email: currentUser.email,
          fullName: currentUser.fullName,
          globalRole: currentUser.globalRole,
          avatarFileId: currentUser.avatarFileId ?? null,
        },
        ...pickerUsers,
      ];
    }
    return pickerUsers.map((u) =>
      u.id === currentUser.id
        ? { ...u, avatarFileId: currentUser.avatarFileId ?? u.avatarFileId ?? null }
        : u,
    );
  }, [pickerUsers, currentUser]);

  useEffect(() => {
    if (selectedWorkspaceId) {
      fetchActivityTypes();
    } else {
      setActivityTypes([]);
      setSelectedTypeId('');
      setScreenFields([]);
    }
  }, [selectedWorkspaceId]);

  useEffect(() => {
    if (selectedTypeId && selectedWorkspaceId) {
      fetchScreenFields();
    } else {
      setScreenFields([]);
    }
  }, [selectedTypeId, selectedWorkspaceId]);

  useEffect(() => {
    // Parent selection depends on workspace + type; reset to avoid invalid parentId.
    setParentId(null);
  }, [selectedWorkspaceId, selectedTypeId]);

  useEffect(() => {
    if (activityTypes.length > 0 && selectedWorkspaceId && !selectedTypeId) {
      const prefilledType = determinePrefilledType(selectedWorkspaceId, activityTypes);
      if (prefilledType) {
        setSelectedTypeId(prefilledType);
      }
    }
  }, [activityTypes, selectedWorkspaceId, selectedTypeId]);

  const determinePrefilledWorkspace = (workspacesList: any[]): string => {
    if (defaultWorkspaceId) {
      return defaultWorkspaceId;
    }

    const lastActivity = getLastActivity();
    if (lastActivity?.workspaceId) {
      const workspaceExists = workspacesList.some(w => w.id === lastActivity.workspaceId);
      if (workspaceExists) {
        return lastActivity.workspaceId;
      }
    }

    if (workspacesList.length > 0) {
      const sorted = [...workspacesList].sort((a, b) => 
        a.name.localeCompare(b.name)
      );
      return sorted[0].id;
    }

    return '';
  };

  const determinePrefilledType = (_workspaceId: string, types: ActivityType[]): string =>
    pickDefaultActivityTypeId(types);

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');

      const userRes = await fetch(`${base}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (userRes.ok) {
        const userData = await userRes.json();
        setCurrentUser(userData);
        setReporterId(userData?.id || '');
      }

      const workspacesRes = await fetch(`${base}/api/workspaces`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (workspacesRes.ok) {
        const data = await workspacesRes.json();
        setWorkspaces(data);

        const prefilledWorkspace = determinePrefilledWorkspace(data);
        setSelectedWorkspaceId(prefilledWorkspace);
      } else {
        setPickerUsers([]);
      }
    } catch (error) {
      console.error('Failed to fetch initial data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchActivityTypes = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspaces/${selectedWorkspaceId}/activity-type-options`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      if (response.ok) {
        const data = await response.json();
        setActivityTypes(data);
      } else {
        console.error('Failed to fetch activity types');
        setActivityTypes([]);
      }
    } catch (error) {
      console.error('Failed to fetch activity types:', error);
      setActivityTypes([]);
    }
  };

  const fetchScreenFields = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${base}/api/workspaces/${selectedWorkspaceId}/screens/for-type/${selectedTypeId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      
      if (response.ok) {
        const data = await response.json();
        setScreenFields(data.fields || []);
      } else {
        console.error('Failed to fetch screen fields');
        setScreenFields([]);
      }
    } catch (error) {
      console.error('Failed to fetch screen fields:', error);
      setScreenFields([]);
    }
  };

  const handleCustomFieldChange = (fieldId: string, value: any) => {
    setCustomFieldValues(prev => ({
      ...prev,
      [fieldId]: value,
    }));
  };

  const handleSave = async () => {
    if (!selectedWorkspaceId || !selectedTypeId || !summary.trim()) {
      showNotice({ variant: 'warning', message: 'Please fill in all required fields' });
      return;
    }

    for (const sf of screenFields) {
      if (sf.required) {
        const fieldKey = sf.field.key;
        
        if (fieldKey === 'SUMMARY' && !summary.trim()) {
          showNotice({ variant: 'warning', message: 'Summary is required' });
          return;
        }
        
        if (!sf.field.isSystem) {
          const value = customFieldValues[sf.fieldId];
          if (!value || (typeof value === 'string' && !value.trim())) {
            showNotice({ variant: 'warning', message: `${sf.field.name} is required` });
            return;
          }
        }
      }
    }

    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      
      const customFields = Object.entries(customFieldValues).map(([fieldId, value]) => {
        const field = screenFields.find(sf => sf.fieldId === fieldId)?.field;
        if (!field) return null;

        const payload: any = { fieldId };

        switch (field.type) {
          case 'TEXT':
          case 'URL':
            payload.stringValue = value;
            break;
          case 'TEXTAREA':
          case 'MARKDOWN':
            payload.textValue = value;
            break;
          case 'NUMBER':
            payload.numberValue = parseFloat(value);
            break;
          case 'TOGGLE':
            payload.boolValue = value === true || value === 'true';
            break;
          case 'DATE':
            payload.dateValue = value;
            break;
          case 'DATETIME':
            payload.dateTimeValue = value;
            break;
          case 'SINGLE_SELECT':
            payload.optionId = value;
            break;
          case 'MULTI_SELECT':
            payload.multiOptionIds = Array.isArray(value) ? value : [value];
            break;
          case 'USER_SINGLE':
            payload.userId = value;
            break;
          case 'USER_MULTI':
            payload.multiUserIds = Array.isArray(value) ? value : [value];
            break;
        }

        return payload;
      }).filter(Boolean);

      const response = await fetch(`${base}/api/activities`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          workspaceId: selectedWorkspaceId,
          activityTypeId: selectedTypeId,
          summary,
          description,
          parentId,
          reporterId: reporterId || null,
          assigneeId: assigneeId || null,
          customFields,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to create activity');
      }

      const createdData = (await response.json()) as {
        success?: boolean;
        activity?: {
          id: string;
          key: string;
          summary: string;
          activityType?: { icon?: string; color?: string; name?: string };
          reporter?: { id: string; email?: string; fullName?: string | null } | null;
        };
      };
      const act = createdData.activity;
      if (!act?.id || !act.key) {
        throw new Error('Invalid create response');
      }

      const rep = act.reporter;
      const rid = rep?.id || '';
      const fromPicker = rid ? users.find((u) => u.id === rid) : undefined;
      const fromCurrent = currentUser?.id === rid ? currentUser : null;
      const fullNameResolved =
        (rep?.fullName && String(rep.fullName).trim()) ||
        (fromPicker?.fullName && String(fromPicker.fullName).trim()) ||
        (fromCurrent?.fullName && String(fromCurrent.fullName).trim()) ||
        null;
      const emailResolved = rep?.email || fromPicker?.email || fromCurrent?.email || '';
      const reporterPayload = {
        id: rid,
        email: emailResolved,
        fullName: fullNameResolved,
        avatarFileId:
          (rep as { avatarFileId?: string | null })?.avatarFileId ??
          fromPicker?.avatarFileId ??
          fromCurrent?.avatarFileId ??
          null,
      };

      saveLastActivity(selectedWorkspaceId, selectedTypeId);

      setCreatedActivityId(act.id);

      setSummary('');
      setDescription('');
      setParentId(null);
      setReporterId(currentUser?.id || '');
      setAssigneeId('');
      setSelectedTypeId('');
      setCustomFieldValues({});

      onSuccess({
        workspaceId: selectedWorkspaceId,
        activityId: act.id,
        key: act.key,
        summary: act.summary,
        reporter: reporterPayload,
        activityTypeIcon: act.activityType?.icon ?? null,
      });
      onClose();
    } catch (error: any) {
      console.error('Failed to create activity:', error);
      showNotice({ variant: 'warning', message: error.message });
    } finally {
      setSaving(false);
    }
  };

  return {
    workspaces,
    users,
    selectedWorkspaceId,
    setSelectedWorkspaceId,
    activityTypes,
    selectedTypeId,
    setSelectedTypeId,
    screenFields,
    summary,
    setSummary,
    description,
    setDescription,
    parentId,
    setParentId,
    reporterId,
    setReporterId,
    assigneeId,
    setAssigneeId,
    customFieldValues,
    handleCustomFieldChange,
    loading,
    saving,
    currentUser,
    createdActivityId,
    handleSave,
  };
}
