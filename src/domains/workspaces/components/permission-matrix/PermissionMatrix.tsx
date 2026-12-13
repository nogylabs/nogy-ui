import { useCallback, useEffect, useMemo, useState } from 'react';
import { getRuntimeApiBase } from '../../../../shared/lib/runtime-api-base';
import ActionButton from '../../../../shared/components/ActionButton';
import PermissionMatrixTable from './PermissionMatrixTable';
import type { MatrixPermissionRow } from './permission-matrix.types';

export type { MatrixPermissionRow };

type Props = {
  workspaceId: string;
  /** When true, matrix is view-only (no save / no toggles). */
  readOnly?: boolean;
};

/** Aligns with `WORKSPACE_PERMISSION_CODES` in core (stable matrix row order). */
const PERMISSION_ORDER = [
  'VIEW_ACTIVITIES',
  'CREATE_ACTIVITIES',
  'EDIT_ACTIVITIES',
  'ARCHIVE_ACTIVITIES',
  'TRANSITION_ACTIVITIES',
  'ASSIGN_ACTIVITIES',
  'ASSIGNABLE_USER',
  'COMMENT',
  'ADD_ATTACHMENTS',
  'VIEW_ARCHIVE',
  'RESTORE_ARCHIVED_ITEMS',
  'DELETE_ARCHIVED_ITEMS',
  'MANAGE_MEMBERS',
  'MANAGE_BOARDS',
  'CONFIGURE_WORKSPACE',
] as const;

/** Wiki matrix row order (NG-721 P5 — COMMENT_WIKI after EDIT_WIKI). */
const WIKI_PERMISSION_ORDER = [
  'VIEW_WIKI',
  'EDIT_WIKI',
  'COMMENT_WIKI',
  'ARCHIVE_WIKI_PAGES',
  'MANAGE_WIKI',
] as const;

const base = (): string => getRuntimeApiBase();

const sectionTitleStyle: React.CSSProperties = {
  fontSize: 14,
  fontWeight: 600,
  color: '#344054',
  margin: '20px 0 10px 0',
};
const sectionTitleFirstStyle: React.CSSProperties = { ...sectionTitleStyle, marginTop: 0 };

function sortByCatalog(rows: MatrixPermissionRow[]): MatrixPermissionRow[] {
  const order = new Map<string, number>(PERMISSION_ORDER.map((c, i) => [c, i]));
  return [...rows].sort((a, b) => (order.get(a.permissionCode) ?? 99) - (order.get(b.permissionCode) ?? 99));
}

export default function PermissionMatrix({ workspaceId, readOnly = false }: Props) {
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [serverRows, setServerRows] = useState<MatrixPermissionRow[]>([]);
  const [draft, setDraft] = useState<MatrixPermissionRow[]>([]);

  const workspaceRows = useMemo(
    () => sortByCatalog(draft.filter((r) => r.category === 'workspace')),
    [draft]
  );
  const activityRows = useMemo(
    () => sortByCatalog(draft.filter((r) => r.category === 'activity')),
    [draft]
  );
  const wikiRows = useMemo(() => {
    const order = new Map<string, number>(WIKI_PERMISSION_ORDER.map((c, i) => [c, i]));
    return [...draft.filter((r) => r.category === 'wiki')].sort(
      (a, b) => (order.get(a.permissionCode) ?? 99) - (order.get(b.permissionCode) ?? 99),
    );
  }, [draft]);
  const whiteboardRows = useMemo(
    () => draft.filter((r) => r.category === 'whiteboard'),
    [draft]
  );

  const load = useCallback(async () => {
    const api = base();
    if (!workspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    setForbidden(false);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${api}/api/workspaces/${workspaceId}/permissions/matrix`, {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });
      if (res.status === 403) {
        setForbidden(true);
        setServerRows([]);
        setDraft([]);
        return;
      }
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setError(typeof j?.message === 'string' ? j.message : 'Could not load matrix');
        return;
      }
      const data = await res.json();
      const rows: MatrixPermissionRow[] = Array.isArray(data?.permissions) ? data.permissions : [];
      setServerRows(rows);
      setDraft(rows.map((r) => ({ ...r })));
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const setCell = (code: string, role: 'guest' | 'member' | 'manager', value: boolean) => {
    setDraft((prev) =>
      prev.map((r) => {
        if (r.permissionCode !== code) return r;
        const next = { ...r, [role]: value };
        if (role === 'guest' && value) {
          next.member = true;
          next.manager = true;
        }
        if (role === 'member' && value) {
          next.manager = true;
        }
        if (role === 'member' && !value) {
          next.guest = false;
        }
        return next;
      })
    );
  };

  const reset = () => {
    setDraft(serverRows.map((r) => ({ ...r })));
    setError('');
  };

  const save = async () => {
    const api = base();
    setSaving(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const body = {
        rows: draft.map((r) => ({
          permissionCode: r.permissionCode,
          guest: r.guest,
          member: r.member,
          manager: r.manager,
        })),
      };
      const res = await fetch(`${api}/api/workspaces/${workspaceId}/permissions/matrix`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data?.message === 'string' ? data.message : 'Save failed');
        return;
      }
      const rows: MatrixPermissionRow[] = Array.isArray(data?.permissions) ? data.permissions : [];
      setServerRows(rows);
      setDraft(rows.map((r) => ({ ...r })));
    } catch {
      setError('Network error');
    } finally {
      setSaving(false);
    }
  };

  const dirty =
    draft.length > 0 &&
    serverRows.length > 0 &&
    JSON.stringify(draft.map((r) => ({ c: r.permissionCode, g: r.guest, m: r.member, mg: r.manager }))) !==
      JSON.stringify(serverRows.map((r) => ({ c: r.permissionCode, g: r.guest, m: r.member, mg: r.manager })));

  const renderTable = (rows: MatrixPermissionRow[], opts?: { disableGuestColumn?: boolean }) => (
    <PermissionMatrixTable
      rows={rows}
      readOnly={readOnly}
      saving={saving}
      disableGuestColumn={opts?.disableGuestColumn}
      onCellChange={setCell}
      aria-label="Workspace permissions"
    />
  );

  if (loading) {
    return <p style={{ fontSize: 14, color: '#667085', margin: 0 }}>Loading permission matrix…</p>;
  }

  if (forbidden) {
    return (
      <p style={{ fontSize: 14, color: '#667085', margin: 0 }}>
        You need <strong>Configure workspace</strong> permission to view or edit this matrix.
      </p>
    );
  }

  if (!draft.length) {
    return <p style={{ fontSize: 14, color: '#667085', margin: 0 }}>{error || 'No matrix data.'}</p>;
  }

  return (
    <div>
      {error ? (
        <p style={{ fontSize: 13, color: '#B42318', marginBottom: 12 }} role="alert">
          {error}
        </p>
      ) : null}

      {!readOnly ? (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
          <ActionButton text="Reset" color="gray" onClick={reset} enabled={!saving && dirty} />
          <ActionButton
            text={saving ? 'Saving…' : 'Save matrix'}
            color="black"
            onClick={() => void save()}
            enabled={!saving && dirty}
          />
        </div>
      ) : (
        <p style={{ fontSize: 13, color: '#667085', margin: '0 0 16px 0' }}>
          View only. You need <strong>Configure workspace</strong> to edit the matrix.
        </p>
      )}

      <h4 style={sectionTitleFirstStyle}>Workspace</h4>
      {workspaceRows.length > 0 ? (
        renderTable(workspaceRows, { disableGuestColumn: true })
      ) : (
        <p style={{ fontSize: 13, color: '#667085' }}>No workspace-level permissions.</p>
      )}

      <h4 style={sectionTitleStyle}>Activity</h4>
      {activityRows.length > 0 ? (
        renderTable(activityRows)
      ) : (
        <p style={{ fontSize: 13, color: '#667085' }}>No activity-level permissions.</p>
      )}

      <h4 style={sectionTitleStyle}>Wiki</h4>
      {wikiRows.length > 0 ? (
        renderTable(wikiRows)
      ) : (
        <p style={{ fontSize: 13, color: '#667085' }}>No wiki permissions.</p>
      )}

      <h4 style={sectionTitleStyle}>Whiteboards</h4>
      {whiteboardRows.length > 0 ? (
        renderTable(whiteboardRows)
      ) : (
        <p style={{ fontSize: 13, color: '#667085' }}>No whiteboard permissions.</p>
      )}

      <p style={{ fontSize: 12, color: '#667085', marginTop: 16, marginBottom: 0 }}>
        Workspace-level permissions are not granted via the Guest column (use Member / Manager). In the Activity section,
        enabling Guest auto-enables Member and Manager on save (server-enforced monotonicity). Granting strong activity
        permissions to Guest affects everyone with implicit access in <strong>Open</strong> workspaces — use carefully.
      </p>
    </div>
  );
}
