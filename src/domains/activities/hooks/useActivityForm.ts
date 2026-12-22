import { useEffect, useMemo, useState } from 'react';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';
import { saveLastActivity, getLastActivity } from '../lib/activity-history';
import { pickDefaultActivityTypeId } from '../lib/pick-default-activity-type';
import { fetchActivityPickerUsers } from '../../../shared/lib/activityUserOptions';
import { showNotice } from '../../../shared/components/notice';
import type { SprintFieldChangePayload, SprintFieldValue } from '../components/SprintFieldSelector';
import { patchActivitySprintField } from '../lib/patch-activity-sprint-field';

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
  canonicalPath?: string;
  workspacePath?: string;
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
  const base = getRuntimeApiBase();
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
  const [sprintFieldValue, setSprintFieldValue] = useState<SprintFieldValue | null>(null);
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
    if (!open || !selectedWorkspaceId) return;
    let cancelled = false;
    void (async () => {
      const list = await fetchActivityPickerUsers(base, selectedWorkspaceId);
      if (!cancelled) setPickerUsers(list);
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${base}/api/workspaces/${selectedWorkspaceId}/sprint-field-context`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json().catch(() => ({}));
        if (!cancelled) {
          setSprintFieldValue(
            res.ok && data?.value
              ? (data.value as SprintFieldValue)
              : { hasScrumBoard: false, memberships: [], addableSprints: [] },
          );
        }
      } catch {
        if (!cancelled) {
          setSprintFieldValue({ hasScrumBoard: false, memberships: [], addableSprints: [] });
        }
      }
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
      setSelectedTypeId('');
      setActivityTypes([]);
      setScreenFields([]);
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
    if (!selectedWorkspaceId || activityTypes.length === 0) return;
    const selectionValid = Boolean(
      selectedTypeId && activityTypes.some((t) => t.id === selectedTypeId),
    );
    if (selectionValid) return;
    const prefilledType = determinePrefilledType(selectedWorkspaceId, activityTypes);
    if (prefilledType) {
      setSelectedTypeId(prefilledType);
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

  /** Always pick a type when the list is non-empty: last (same WS, no usage yet) → most-used → A→Z. */
  const determinePrefilledType = (workspaceId: string, types: ActivityType[]): string => {
    if (types.length === 0) return '';
    const anyUsage = types.some((t) => (t.usageCount ?? 0) > 0);
    if (!anyUsage) {
      const last = getLastActivity();
      if (
        last?.workspaceId === workspaceId &&
        last.activityTypeId &&
        types.some((t) => t.id === last.activityTypeId)
      ) {
        return last.activityTypeId;
      }
    }
    return pickDefaultActivityTypeId(types);
  };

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
        const list = Array.isArray(data) ? data : [];
        const { loadWorkspaceCapabilities } = await import('../../../shared/capabilities/useWorkspaceCapabilities');
        const flagged = await Promise.all(
          list.map(async (w: { id: string }) => {
            const caps = await loadWorkspaceCapabilities(w.id);
            return caps?.canCreateActivities ? w : null;
          }),
        );
        const creatable = flagged.filter(Boolean) as typeof list;
        setWorkspaces(creatable);

        const prefilledWorkspace = determinePrefilledWorkspace(creatable);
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

  const handleSprintFieldChange = (payload: SprintFieldChangePayload) => {
    setSprintFieldValue((prev) => {
      const ctx = prev || { hasScrumBoard: false, memberships: [], addableSprints: [] };
      const byId = new Map(
        [...ctx.memberships, ...ctx.addableSprints.map((s) => ({ ...s, locked: false }))].map((m) => [
          m.sprintId,
          m,
        ]),
      );
      const selected = new Set(ctx.memberships.map((m) => m.sprintId));
      for (const id of payload.addSprintIds) selected.add(id);
      for (const id of payload.removeSprintIds) selected.delete(id);
      const memberships = [...selected].map((id) => {
        const row = byId.get(id);
        return {
          sprintId: id,
          sprintName: row?.sprintName ?? id,
          sprintStatus: row?.sprintStatus ?? 'PLANNED',
          boardId: row?.boardId ?? '',
          boardName: row?.boardName ?? '',
          locked: false,
        };
      });
      const addableSprints = ctx.addableSprints.filter((s) => !selected.has(s.sprintId));
      return { ...ctx, memberships, addableSprints };
    });
  };

  const handleSave = async (descriptionOverride?: string) => {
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
          if (sf.field.key === 'SPRINT') {
            if (!sprintFieldValue?.memberships?.length) {
              showNotice({ variant: 'warning', message: `${sf.field.name} is required` });
              return;
            }
            continue;
          }
          const value = customFieldValues[sf.fieldId];
          const emptyArray = Array.isArray(value) && value.length === 0;
          if (emptyArray || value == null || (typeof value === 'string' && !value.trim())) {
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
        // Sprint memberships are applied after create (NG-760).
        if (field.key === 'SPRINT') return null;

        const payload: any = { fieldId };

        // NG-759-P18 / P8 — catalogue MULTI_SELECT stores JSON UUID array in stringValue.
        const catalogueKeys = new Set(['PRODUCT', 'SERVICE', 'COMPONENT', 'VERSION', 'FIX_VERSION']);
        const isCatalogueMulti =
          catalogueKeys.has(field.key) || Boolean(field.settings?.catalogueField);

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
            if (isCatalogueMulti) {
              const ids = Array.isArray(value) ? value.map(String) : value ? [String(value)] : [];
              payload.stringValue = JSON.stringify(ids);
            } else {
              payload.multiOptionIds = Array.isArray(value) ? value : [value];
            }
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
          description: descriptionOverride ?? description,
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
          canonicalPath?: string;
          workspacePath?: string;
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

      const sprintIds = sprintFieldValue?.memberships?.map((m) => m.sprintId).filter(Boolean) ?? [];
      if (sprintIds.length) {
        const sprintResult = await patchActivitySprintField(
          base,
          act.id,
          { addSprintIds: sprintIds, removeSprintIds: [] },
          token,
        );
        if (!sprintResult.ok) {
          throw new Error(sprintResult.error || 'Failed to assign sprint');
        }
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
      setSprintFieldValue((prev) => {
        if (!prev) return prev;
        return {
          hasScrumBoard: prev.hasScrumBoard,
          memberships: [],
          addableSprints: [
            ...prev.addableSprints,
            ...prev.memberships.map(({ sprintId, sprintName, sprintStatus, boardId, boardName }) => ({
              sprintId,
              sprintName,
              sprintStatus,
              boardId,
              boardName,
            })),
          ],
        };
      });

      onSuccess({
        workspaceId: selectedWorkspaceId,
        activityId: act.id,
        canonicalPath: act.canonicalPath,
        workspacePath: act.workspacePath,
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
    sprintFieldValue,
    handleSprintFieldChange,
    loading,
    saving,
    currentUser,
    createdActivityId,
    handleSave,
  };
}
