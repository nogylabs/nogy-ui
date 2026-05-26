import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PriorityOptionsTable, { type PriorityOptionRow } from '../components/PriorityOptionsTable';
import PriorityRemovalRemapModal from '../components/PriorityRemovalRemapModal';
import ActionButton from '../../../shared/components/ActionButton';
import { getCurrentUser } from '../../../shared/lib/auth';
import {
  fetchPriorityOptionUsageCounts,
  listRemovedPriorityOptions,
  mergeRemovalImpacts,
  type PriorityRemap,
  type PriorityRemovalImpact,
} from '../lib/priority-scheme-save';

function authHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

const titleStyle: React.CSSProperties = { fontSize: 22, fontWeight: 600, margin: '0 0 8px', color: '#111827' };
const subStyle: React.CSSProperties = { fontSize: 14, color: '#667085', margin: '0 0 20px', lineHeight: 1.5 };
const sectionStyle: React.CSSProperties = {
  padding: 20,
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: '#fff',
};

export default function SystemActivityFieldDefaults() {
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL as string | undefined;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [serverOptions, setServerOptions] = useState<PriorityOptionRow[]>([]);
  const [draftOptions, setDraftOptions] = useState<PriorityOptionRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [remapModal, setRemapModal] = useState<PriorityRemovalImpact[] | null>(null);

  const currentUser = getCurrentUser();
  const isReadOnly = currentUser?.globalRole !== 'SYSTEM_ADMIN';

  const load = useCallback(async () => {
    if (!base) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${base}/api/system/priority-scheme`, {
        headers: authHeaders(),
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data?.message === 'string' ? data.message : 'Could not load priority defaults');
        return;
      }
      const opts = (data.options || []) as PriorityOptionRow[];
      setServerOptions(opts);
      setDraftOptions(JSON.parse(JSON.stringify(opts)) as PriorityOptionRow[]);
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }, [base]);

  useEffect(() => {
    void load();
  }, [load]);

  const dirty = useMemo(
    () => JSON.stringify(serverOptions) !== JSON.stringify(draftOptions),
    [serverOptions, draftOptions],
  );

  const persistSave = async (remaps?: PriorityRemap[]) => {
    if (!base || isReadOnly) return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`${base}/api/system/priority-scheme`, {
        method: 'PUT',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          options: draftOptions.map((o) => ({
            id: o.id,
            key: o.key,
            name: o.name,
            color: o.color,
            weight: o.weight,
            isDefault: o.isDefault,
          })),
          ...(remaps?.length ? { remaps } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data?.message === 'string' ? data.message : 'Save failed');
        return;
      }
      const opts = (data.options || []) as PriorityOptionRow[];
      setServerOptions(opts);
      setDraftOptions(JSON.parse(JSON.stringify(opts)) as PriorityOptionRow[]);
      setRemapModal(null);
    } catch {
      setError('Network error');
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    if (!base || isReadOnly) return;
    setError('');
    const removed = listRemovedPriorityOptions(serverOptions, draftOptions);
    if (removed.length === 0) {
      await persistSave();
      return;
    }
    setSaving(true);
    try {
      const counts = await fetchPriorityOptionUsageCounts(
        base,
        '/api/system/priority-scheme/usage',
        removed.map((o) => o.id!),
        authHeaders(),
      );
      const impacts = mergeRemovalImpacts(removed, counts);
      if (impacts.length > 0) {
        setRemapModal(impacts);
        return;
      }
      await persistSave();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Network error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: 20 }}>
        <p style={{ color: '#667085' }}>Loading…</p>
      </div>
    );
  }

  return (
    <div style={{ padding: 20 }}>
      <h1 style={titleStyle}>Default activity fields</h1>
      <p style={subStyle}>
        System-wide <strong>Priority</strong> options for new workspaces and any workspace that has not customized
        defaults. Workspaces inherit these until they use <strong>Customize</strong> on the workspace Defaults tab.
      </p>
      <p style={{ ...subStyle, marginTop: -8 }}>
        <Link to="/settings/activity-fields" style={{ color: '#026AA2', fontWeight: 600 }}>
          Activity fields catalogue
        </Link>{' '}
        — screen placement and schemes.
      </p>

      {isReadOnly ? (
        <div
          style={{
            marginBottom: 16,
            padding: 12,
            background: '#F9FAFB',
            border: '1px solid #EAECF0',
            borderRadius: 8,
            fontSize: 13,
            color: '#475467',
          }}
        >
          View only. Only a System Administrator can edit instance priority defaults.
        </div>
      ) : null}
      {error ? <div style={{ marginBottom: 12, color: '#B42318', fontSize: 13 }}>{error}</div> : null}

      <div style={sectionStyle}>
        <h2 style={{ fontSize: 16, fontWeight: 600, margin: '0 0 12px', color: '#111827' }}>Priority</h2>
        {!isReadOnly ? (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'flex-end',
              gap: 8,
              marginBottom: 12,
            }}
          >
            <ActionButton
              text="Restore"
              color="gray"
              enabled={!saving && dirty}
              onClick={() => setDraftOptions(JSON.parse(JSON.stringify(serverOptions)) as PriorityOptionRow[])}
            />
            <ActionButton text={saving ? 'Saving…' : 'Save'} color="black" enabled={!saving && dirty} onClick={() => void save()} />
          </div>
        ) : null}
        <PriorityOptionsTable
          options={draftOptions}
          readOnly={isReadOnly}
          saving={saving}
          onChange={setDraftOptions}
        />
      </div>

      <PriorityRemovalRemapModal
        open={remapModal !== null && remapModal.length > 0}
        removals={remapModal ?? []}
        targetOptions={draftOptions}
        saving={saving}
        onCancel={() => setRemapModal(null)}
        onConfirm={(remaps) => void persistSave(remaps)}
      />
    </div>
  );
}
