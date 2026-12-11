import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Search, X } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import WorkspaceSelector, { type WorkspaceSelectorOption } from '../../../shared/components/WorkspaceSelector';
import ActivityTypeTagSelector, { type ActivityTypeTagOption } from '../../../shared/components/ActivityTypeTagSelector';
import StatusTagSelector, { type StatusTagOption } from '../../../shared/components/StatusTagSelector';
import { showToast } from '../../../shared/components/toast';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

export type ActivityMoveHierarchyHint = {
  hasParent: boolean;
  childCount: number;
};

export type ActivityMovePreferredParent = {
  id: string;
  key: string;
  summary?: string | null;
  activityType?: { key?: string; name?: string; icon?: string | null; color?: string | null } | null;
};

type TypeRow = ActivityTypeTagOption & { id: string };
type StatusRow = StatusTagOption & { id: string };
type ParentRow = ActivityMovePreferredParent;

type Props = {
  activityIds: string[];
  hierarchy?: ActivityMoveHierarchyHint | null;
  /** @deprecated Prefer preferredWorkspaceId — current workspace must stay selectable (NG-726-P15). */
  excludeWorkspaceIds?: string[];
  /** Pre-select this workspace (usually the activity's current workspace) so type/status can change in place. */
  preferredWorkspaceId?: string | null;
  /** Pre-select this activity type once workspace types load (e.g. child type-icon → Move). */
  preferredActivityTypeId?: string | null;
  /** Pre-select current parent when still valid for the selected type (single-activity moves). */
  preferredParent?: ActivityMovePreferredParent | null;
  onMoved: (result: { moved: Array<{ id: string; key: string; workspaceId: string }> }) => void;
  onCancel?: () => void;
  /** Label for the secondary action (mobile move step uses Back). */
  cancelLabel?: string;
  presentation?: 'dropdown' | 'sheet';
  /** Mobile Move sheet grows when the status menu opens (~4 visible rows). */
  onStatusMenuOpenChange?: (open: boolean) => void;
};

function apiBase(): string {
  return getRuntimeApiBase();
}

export default function ActivityMovePanel({
  activityIds,
  hierarchy,
  preferredWorkspaceId = null,
  preferredActivityTypeId = null,
  preferredParent = null,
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
  const [parentId, setParentId] = useState<string | null>(null);
  const [parentValue, setParentValue] = useState<ParentRow | null>(null);
  const [parentItems, setParentItems] = useState<ParentRow[]>([]);
  const [parentOpen, setParentOpen] = useState(false);
  const [parentQuery, setParentQuery] = useState('');
  const [loadingParents, setLoadingParents] = useState(false);
  const [loadingTargets, setLoadingTargets] = useState(true);
  const [loadingTypes, setLoadingTypes] = useState(false);
  const [loadingStatuses, setLoadingStatuses] = useState(false);
  const [busy, setBusy] = useState(false);
  const parentWrapRef = useRef<HTMLDivElement | null>(null);
  const parentIdRef = useRef<string | null>(null);
  const parentValueRef = useRef<ParentRow | null>(null);
  parentIdRef.current = parentId;
  parentValueRef.current = parentValue;

  const selectedType = useMemo(() => types.find((t) => t.key === typeKey) || null, [types, typeKey]);
  const selectedStatus = useMemo(() => statuses.find((s) => s.key === statusKey) || null, [statuses, statusKey]);
  const targetWorkspaces = workspaces;
  const singleActivity = activityIds.length === 1;
  const showParentField = singleActivity;

  const willClearParent = Boolean(hierarchy?.hasParent) && !parentId;
  const warnChildren = Boolean(hierarchy && hierarchy.childCount > 0);
  const warnHierarchy = willClearParent || warnChildren;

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
    setParentOpen(false);
    setParentQuery('');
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
        const mapped: TypeRow[] = rows.map(
          (t: { id: string; key: string; name: string; icon?: string | null; color?: string | null }) => ({
            id: t.id,
            key: t.key,
            name: t.name,
            icon: t.icon,
            color: t.color,
          }),
        );
        setTypes(mapped);
        if (preferredActivityTypeId) {
          const preferred = mapped.find((t) => t.id === preferredActivityTypeId);
          if (preferred) setTypeKey(preferred.key);
        }
      })
      .catch(() => setTypes([]))
      .finally(() => setLoadingTypes(false));
  }, [workspaceId, preferredActivityTypeId]);

  useEffect(() => {
    setStatusKey(null);
    setStatuses([]);
    if (!workspaceId || !selectedType?.id) return;
    const token = localStorage.getItem('token');
    setLoadingStatuses(true);
    const url = new URL(`${apiBase()}/api/workspaces/${workspaceId}/workflow-statuses`, window.location.origin);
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

  // Keep current/preferred parent only when still valid for (workspace, selected type).
  useEffect(() => {
    if (!showParentField || !workspaceId || !selectedType?.id) {
      setParentId(null);
      setParentValue(null);
      return;
    }
    const selected =
      parentIdRef.current && parentValueRef.current?.id === parentIdRef.current
        ? parentValueRef.current
        : null;
    const candidate = selected || (preferredParent?.id ? preferredParent : null);
    if (!candidate?.id || !candidate.key) {
      setParentId(null);
      setParentValue(null);
      return;
    }
    let cancelled = false;
    const token = localStorage.getItem('token');
    const url = new URL(`${apiBase()}/api/workspaces/${workspaceId}/parent-candidates`, window.location.origin);
    url.searchParams.set('childTypeId', selectedType.id);
    url.searchParams.set('limit', '20');
    url.searchParams.set('q', candidate.key);
    void fetch(url.toString(), {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      credentials: 'include',
    })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        const items: ParentRow[] = Array.isArray(data?.items) ? data.items : [];
        const found = items.find((i) => i.id === candidate.id);
        if (found) {
          setParentId(found.id);
          setParentValue(found);
        } else if (preferredParent?.id && preferredParent.id !== candidate.id && preferredParent.key) {
          const prefUrl = new URL(`${apiBase()}/api/workspaces/${workspaceId}/parent-candidates`, window.location.origin);
          prefUrl.searchParams.set('childTypeId', selectedType.id);
          prefUrl.searchParams.set('limit', '20');
          prefUrl.searchParams.set('q', preferredParent.key);
          return fetch(prefUrl.toString(), {
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
            credentials: 'include',
          })
            .then(async (res) => (res.ok ? res.json() : null))
            .then((prefData) => {
              if (cancelled) return;
              const prefItems: ParentRow[] = Array.isArray(prefData?.items) ? prefData.items : [];
              const prefFound = prefItems.find((i) => i.id === preferredParent.id);
              if (prefFound) {
                setParentId(prefFound.id);
                setParentValue(prefFound);
              } else {
                setParentId(null);
                setParentValue(null);
              }
            });
        } else {
          setParentId(null);
          setParentValue(null);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setParentId(null);
        setParentValue(null);
      });
    return () => {
      cancelled = true;
    };
  }, [showParentField, workspaceId, selectedType?.id, preferredParent?.id, preferredParent?.key]);

  useEffect(() => {
    if (!parentOpen || !showParentField || !workspaceId || !selectedType?.id) return;
    let cancelled = false;
    const token = localStorage.getItem('token');
    setLoadingParents(true);
    const url = new URL(`${apiBase()}/api/workspaces/${workspaceId}/parent-candidates`, window.location.origin);
    url.searchParams.set('childTypeId', selectedType.id);
    url.searchParams.set('limit', '8');
    url.searchParams.set('q', parentQuery);
    void fetch(url.toString(), {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      credentials: 'include',
    })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        setParentItems(Array.isArray(data?.items) ? data.items : []);
      })
      .catch(() => {
        if (cancelled) return;
        setParentItems([]);
      })
      .finally(() => {
        if (cancelled) return;
        setLoadingParents(false);
      });
    return () => {
      cancelled = true;
    };
  }, [parentOpen, parentQuery, showParentField, workspaceId, selectedType?.id]);

  useEffect(() => {
    if (presentation === 'sheet') return;
    const onDocMouseDown = (e: MouseEvent) => {
      if (!parentWrapRef.current) return;
      if (!parentWrapRef.current.contains(e.target as Node)) setParentOpen(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [presentation]);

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
          ...(singleActivity ? { parentId: parentId || null } : {}),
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
  const parentLabel = parentValue
    ? `${parentValue.key}${parentValue.summary ? ` — ${parentValue.summary}` : ''}`
    : 'No parent';
  const parentDisabled = !workspaceId || !selectedType || busy;

  const parentPickerBody = parentOpen ? (
    <div style={sheetChrome ? sheetParentMenuStyle : parentMenuStyle}>
      <div style={parentSearchRowStyle}>
        <Search size={14} color="#98A2B3" />
        <input
          value={parentQuery}
          onChange={(e) => setParentQuery(e.target.value)}
          placeholder="Search by key or summary…"
          style={parentSearchInputStyle}
          autoFocus
        />
      </div>
      <div style={{ maxHeight: sheetChrome ? 180 : 220, overflow: 'auto' }}>
        {loadingParents ? (
          <div style={parentEmptyStyle}>Loading…</div>
        ) : parentItems.length === 0 ? (
          <div style={parentEmptyStyle}>No activities found</div>
        ) : (
          parentItems.map((it) => (
            <button
              key={it.id}
              type="button"
              onClick={() => {
                setParentId(it.id);
                setParentValue(it);
                setParentOpen(false);
                setParentQuery('');
              }}
              style={parentItemStyle}
            >
              {it.key}
              {it.summary ? ` — ${it.summary}` : ''}
            </button>
          ))
        )}
      </div>
    </div>
  ) : null;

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
            {willClearParent && warnChildren
              ? `Parent link will be cleared and ${hierarchy!.childCount} child${hierarchy!.childCount === 1 ? '' : 'ren'} will be detached for ${
                  activityIds.length === 1 ? 'this activity' : 'these activities'
                }.`
              : willClearParent
                ? `Parent link will be cleared for ${activityIds.length === 1 ? 'this activity' : 'these activities'}.`
                : `Child links will be cleared for ${activityIds.length === 1 ? 'this activity' : 'these activities'} (${hierarchy!.childCount} child${
                    hierarchy!.childCount === 1 ? '' : 'ren'
                  }).`}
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

      {showParentField ? (
        <div style={sheetChrome ? sheetFieldRowStyle : fieldStyle}>
          <div style={labelStyle}>Parent</div>
          <div ref={parentWrapRef} style={{ position: 'relative', minWidth: 0 }}>
            <div
              style={{
                ...parentControlStyle,
                opacity: parentDisabled ? 0.6 : 1,
                cursor: parentDisabled ? 'not-allowed' : 'pointer',
              }}
              onClick={() => {
                if (parentDisabled) return;
                setParentOpen((o) => !o);
              }}
            >
              <span
                style={{
                  ...parentValueTextStyle,
                  color: parentValue ? '#344054' : '#98A2B3',
                }}
              >
                {!selectedType ? 'Select type first' : parentLabel}
              </span>
              {parentValue && !busy ? (
                <button
                  type="button"
                  aria-label="Clear parent"
                  onClick={(e) => {
                    e.stopPropagation();
                    setParentId(null);
                    setParentValue(null);
                    setParentOpen(false);
                    setParentQuery('');
                  }}
                  style={parentClearStyle}
                >
                  <X size={14} />
                </button>
              ) : null}
            </div>
            {parentPickerBody}
          </div>
        </div>
      ) : null}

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

const parentControlStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  minHeight: 40,
  padding: '8px 12px',
  border: '1px solid #D0D5DD',
  borderRadius: 8,
  background: '#FFFFFF',
};

const parentValueTextStyle: CSSProperties = {
  fontSize: 14,
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const parentClearStyle: CSSProperties = {
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  color: '#667085',
  display: 'inline-flex',
  padding: 0,
};

const parentMenuStyle: CSSProperties = {
  position: 'absolute',
  top: 'calc(100% + 6px)',
  left: 0,
  right: 0,
  background: '#FFFFFF',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  boxShadow: '0 12px 24px rgba(16, 24, 40, 0.12)',
  zIndex: 50,
  overflow: 'hidden',
};

const sheetParentMenuStyle: CSSProperties = {
  marginTop: 8,
  background: '#FFFFFF',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  overflow: 'hidden',
};

const parentSearchRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '8px 10px',
  borderBottom: '1px solid #EAECF0',
};

const parentSearchInputStyle: CSSProperties = {
  flex: 1,
  border: 'none',
  outline: 'none',
  fontSize: 13,
  color: '#101828',
  background: 'transparent',
};

const parentEmptyStyle: CSSProperties = {
  padding: 12,
  fontSize: 13,
  color: '#667085',
};

const parentItemStyle: CSSProperties = {
  width: '100%',
  textAlign: 'left',
  padding: '10px 12px',
  border: 'none',
  background: '#FFFFFF',
  cursor: 'pointer',
  fontSize: 13,
  color: '#111827',
};
