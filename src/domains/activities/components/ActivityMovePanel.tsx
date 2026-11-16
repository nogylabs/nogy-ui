import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import ActionButton from '../../../shared/components/ActionButton';
import WorkspaceSelector, { type WorkspaceSelectorOption } from '../../../shared/components/WorkspaceSelector';
import ActivityTypeTagSelector, { type ActivityTypeTagOption } from '../../../shared/components/ActivityTypeTagSelector';
import StatusTagSelector, { type StatusTagOption } from '../../../shared/components/StatusTagSelector';
import { showToast } from '../../../shared/components/toast';

export type ActivityMoveHierarchyHint = {
  hasParent: boolean;
  childCount: number;
};

type TypeRow = ActivityTypeTagOption & { id: string };
type StatusRow = StatusTagOption & { id: string };

type Props = {
  activityIds: string[];
  hierarchy?: ActivityMoveHierarchyHint | null;
  /** @deprecated Prefer preferredWorkspaceId — current workspace must stay selectable (NG-726-P15). */
  excludeWorkspaceIds?: string[];
  /** Pre-select this workspace (usually the activity's current workspace) so type/status can change in place. */
  preferredWorkspaceId?: string | null;
  onMoved: (result: { moved: Array<{ id: string; key: string; workspaceId: string }> }) => void;
  onCancel?: () => void;
  /** Label for the secondary action (mobile move step uses Back). */
  cancelLabel?: string;
  presentation?: 'dropdown' | 'sheet';
  /** Mobile Move sheet grows when the status menu opens (~4 visible rows). */
  onStatusMenuOpenChange?: (open: boolean) => void;
};

function apiBase(): string {
  return (window as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
}

export default function ActivityMovePanel({
  activityIds,
  hierarchy,
  preferredWorkspaceId = null,
  onMoved,
  onCancel,
  cancelLabel = 'Cancel',
  presentation = 'dropdown',
  onStatusMenuOpenChange,
}: Props) {
  const [workspaces, setWorkspaces] = useState<WorkspaceSelectorOption[]>([]);
  const [types, setTypes] = useState<TypeRow[]>([]);
  const [statuses, setStatuses] = useState<StatusRow[]>([]);
  const [workspaceId, setWorkspaceId] = useState<string | null>(preferredWorkspaceId || null);
  const [typeKey, setTypeKey] = useState<string | null>(null);
  const [statusKey, setStatusKey] = useState<string | null>(null);
  const [loadingTargets, setLoadingTargets] = useState(true);
  const [loadingTypes, setLoadingTypes] = useState(false);
  const [loadingStatuses, setLoadingStatuses] = useState(false);
  const [busy, setBusy] = useState(false);

  const selectedType = useMemo(() => types.find((t) => t.key === typeKey) || null, [types, typeKey]);
  const selectedStatus = useMemo(() => statuses.find((s) => s.key === statusKey) || null, [statuses, statusKey]);
  const targetWorkspaces = workspaces;

  const warnHierarchy = Boolean(hierarchy && (hierarchy.hasParent || hierarchy.childCount > 0));

  useEffect(() => {
    const token = localStorage.getItem('token');
    setLoadingTargets(true);
    void fetch(`${apiBase()}/api/activities/move-targets`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      credentials: 'include',
    })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((data) => {
        const rows = Array.isArray(data?.workspaces) ? data.workspaces : [];
        const mapped = rows.map((w: WorkspaceSelectorOption) => ({
          id: w.id,
          name: w.name,
          slug: w.slug,
          type: w.type,
        }));
        setWorkspaces(mapped);
        if (preferredWorkspaceId && mapped.some((w: WorkspaceSelectorOption) => w.id === preferredWorkspaceId)) {
          setWorkspaceId(preferredWorkspaceId);
        }
      })
      .catch(() => setWorkspaces([]))
      .finally(() => setLoadingTargets(false));
  }, [preferredWorkspaceId]);

  useEffect(() => {
    setTypeKey(null);
    setStatusKey(null);
    setTypes([]);
    setStatuses([]);
    if (!workspaceId) return;
    const token = localStorage.getItem('token');
    setLoadingTypes(true);
    void fetch(`${apiBase()}/api/workspaces/${workspaceId}/activity-type-options`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      credentials: 'include',
    })
      .then(async (res) => (res.ok ? res.json() : []))
      .then((data) => {
        const rows = Array.isArray(data) ? data : [];
        setTypes(
          rows.map((t: { id: string; key: string; name: string; icon?: string | null; color?: string | null }) => ({
            id: t.id,
            key: t.key,
            name: t.name,
            icon: t.icon,
            color: t.color,
          })),
        );
      })
      .catch(() => setTypes([]))
      .finally(() => setLoadingTypes(false));
  }, [workspaceId]);

  useEffect(() => {
    setStatusKey(null);
    setStatuses([]);
    if (!workspaceId || !selectedType?.id) return;
    const token = localStorage.getItem('token');
    setLoadingStatuses(true);
    const url = new URL(`${apiBase()}/api/workspaces/${workspaceId}/workflow-statuses`);
    url.searchParams.set('activityTypeId', selectedType.id);
    void fetch(url.toString(), {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      credentials: 'include',
    })
      .then(async (res) => (res.ok ? res.json() : []))
      .then((data) => {
        const rows = Array.isArray(data) ? data : [];
        setStatuses(
          rows.map((s: { id: string; key: string; name: string; category: string; color?: string | null }) => ({
            id: s.id,
            key: s.key,
            name: s.name,
            category: s.category,
            color: s.color,
          })),
        );
      })
      .catch(() => setStatuses([]))
      .finally(() => setLoadingStatuses(false));
  }, [workspaceId, selectedType?.id]);

  const submit = async () => {
    if (!workspaceId || !selectedType?.id || !selectedStatus?.id || busy || activityIds.length === 0) return;
    setBusy(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${apiBase()}/api/activities/move-to-workspace`, {
        method: 'POST',
        headers: {
          Authorization: token ? `Bearer ${token}` : '',
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          activityIds,
          targetWorkspaceId: workspaceId,
          activityTypeId: selectedType.id,
          statusId: selectedStatus.id,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || 'Move failed');
      }
      const moved = Array.isArray(data?.moved)
        ? (data.moved as Array<{
            id: string;
            key: string;
            workspaceId: string;
            previousWorkspaceId?: string;
          }>)
        : [];
      const targetName =
        targetWorkspaces.find((w) => w.id === workspaceId)?.name ||
        targetWorkspaces.find((w) => w.id === workspaceId)?.slug ||
        'workspace';
      const sameWorkspace =
        moved.length > 0 &&
        moved.every(
          (row) =>
            !row.previousWorkspaceId || row.previousWorkspaceId === row.workspaceId,
        );
      const preposition = sameWorkspace ? 'within' : 'to';
      showToast({
        variant: 'green',
        message:
          moved.length === 1
            ? `Moved ${moved[0].key} ${preposition} ${targetName}`
            : `Moved ${moved.length} activities ${preposition} ${targetName}`,
        icon: { name: 'FolderInput' },
      });
      onMoved({ moved });
    } catch (error) {
      showToast({ variant: 'red', message: error instanceof Error ? error.message : 'Move failed' });
    } finally {
      setBusy(false);
    }
  };

  const canSubmit = Boolean(workspaceId && selectedType && selectedStatus && !busy && activityIds.length > 0);

  const sheetChrome = presentation === 'sheet';

  return (
    <div style={sheetChrome ? sheetPanelStyle : panelStyle}>
      {activityIds.length > 1 ? (
        <div style={sheetChrome ? sheetRowStyle : undefined}>
          <div style={hintStyle}>Moving {activityIds.length} activities to the same workspace, type, and status.</div>
        </div>
      ) : null}
      {warnHierarchy ? (
        <div style={sheetChrome ? sheetRowStyle : undefined}>
          <div style={warningStyle} role="status">
            Parent and child links will be cleared for{' '}
            {activityIds.length === 1 ? 'this activity' : 'these activities'}
            {hierarchy?.hasParent ? ' (has a parent)' : ''}
            {hierarchy && hierarchy.childCount > 0
              ? ` (${hierarchy.childCount} child${hierarchy.childCount === 1 ? '' : 'ren'})`
              : ''}
            .
          </div>
        </div>
      ) : null}

      <div style={sheetChrome ? sheetFieldRowStyle : fieldStyle}>
        <div style={labelStyle}>Workspace</div>
        <WorkspaceSelector
          workspaces={targetWorkspaces}
          value={workspaceId}
          onChange={setWorkspaceId}
          placeholder={loadingTargets ? 'Loading…' : 'Select workspace'}
          allowClear
          disabled={loadingTargets || busy}
          presentation={presentation}
          sheetTitle="Target workspace"
        />
      </div>

      <div style={sheetChrome ? sheetFieldRowStyle : fieldStyle}>
        <div style={labelStyle}>Type</div>
        <ActivityTypeTagSelector
          types={types}
          value={typeKey}
          onChange={setTypeKey}
          placeholder={!workspaceId ? 'Select workspace first' : loadingTypes ? 'Loading…' : 'Select type'}
          allowClear
          disabled={!workspaceId || loadingTypes || busy}
        />
      </div>

      <div style={sheetChrome ? sheetFieldRowStyle : fieldStyle}>
        <div style={labelStyle}>Status</div>
        <StatusTagSelector
          statuses={statuses}
          value={statusKey}
          onChange={setStatusKey}
          placeholder={!selectedType ? 'Select type first' : loadingStatuses ? 'Loading…' : 'Select status'}
          allowClear
          disabled={!selectedType || loadingStatuses || busy}
          menuLayout={sheetChrome ? 'inline' : 'overlay'}
          visibleMenuRows={sheetChrome ? 4 : 6}
          onOpenChange={sheetChrome ? onStatusMenuOpenChange : undefined}
        />
      </div>

      {sheetChrome ? <div role="separator" aria-hidden style={sheetSeparatorStyle} /> : null}

      <div style={sheetChrome ? sheetActionsRowStyle : actionsStyle}>
        {onCancel ? (
          <ActionButton
            text={cancelLabel}
            color="gray"
            size="md"
            onClick={onCancel}
            enabled={!busy}
            style={sheetChrome ? { flex: 1 } : undefined}
          />
        ) : null}
        <ActionButton
          text={busy ? 'Moving…' : 'Move'}
          color="black"
          size="md"
          onClick={() => void submit()}
          enabled={canSubmit}
          style={sheetChrome ? { flex: 1 } : undefined}
        />
      </div>
    </div>
  );
}

/** Same card chrome as MobileActivityActionsSheet actions list. */
const sheetPanelStyle: CSSProperties = {
  background: '#FFFFFF',
  border: '1px solid #EAECF0',
  borderRadius: 10,
  overflow: 'hidden',
};

const sheetRowStyle: CSSProperties = {
  padding: '10px 12px',
};

const sheetFieldRowStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  minWidth: 0,
  padding: '10px 12px',
};

const sheetSeparatorStyle: CSSProperties = {
  height: 1,
  background: '#E8ECF0',
  margin: '4px 12px',
  flexShrink: 0,
};

const sheetActionsRowStyle: CSSProperties = {
  display: 'flex',
  gap: 8,
  padding: '10px 12px',
};

const panelStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
};

const fieldStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  minWidth: 0,
};

const labelStyle: CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: '#475467',
};

const hintStyle: CSSProperties = {
  fontSize: 12,
  color: '#667085',
  background: '#F9FAFB',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  padding: '8px 10px',
};

const warningStyle: CSSProperties = {
  fontSize: 12,
  color: '#B54708',
  background: '#FFFAEB',
  border: '1px solid #FEDF89',
  borderRadius: 8,
  padding: '8px 10px',
};

const actionsStyle: CSSProperties = {
  display: 'flex',
  gap: 8,
  justifyContent: 'flex-end',
  marginTop: 4,
};

