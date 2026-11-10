import { useCallback, useEffect, useMemo, useState } from 'react';
import PriorityOptionsTable, {
  type PriorityOptionRow,
} from '../../../priorities/components/PriorityOptionsTable';
import PriorityRemovalRemapModal from '../../../priorities/components/PriorityRemovalRemapModal';
import ActionButton from '../../../../shared/components/ActionButton';
import { showConfirm } from '../../../../shared/components/notice';
import {
  fetchPriorityOptionUsageCounts,
  listRemovedPriorityOptions,
  mergeRemovalImpacts,
  type PriorityRemap,
  type PriorityRemovalImpact,
} from '../../../priorities/lib/priority-scheme-save';

type Mode = 'DEFAULTS' | 'CUSTOM';

type ApiResponse = {
  success?: boolean;
  mode: Mode;
  schemeId?: string | null;
  options: PriorityOptionRow[];
};

const bannerInfo: React.CSSProperties = {
  marginBottom: 16,
  padding: 12,
  background: '#F0F9FF',
  border: '1px solid #B9E6FE',
  borderRadius: 8,
  fontSize: 13,
  color: '#026AA2',
  lineHeight: 1.5,
};
const bannerCustom: React.CSSProperties = {
  ...bannerInfo,
  background: '#F9FAFB',
  border: '1px solid #EAECF0',
  color: '#475467',
};

function authHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

type Props = {
  workspaceId: string;
  readOnly: boolean;
};

export default function WorkspacePriorityDefaults({ workspaceId, readOnly }: Props) {
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL as string | undefined;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<Mode>('DEFAULTS');
  const [serverOptions, setServerOptions] = useState<PriorityOptionRow[]>([]);
  const [draftOptions, setDraftOptions] = useState<PriorityOptionRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [remapModal, setRemapModal] = useState<PriorityRemovalImpact[] | null>(null);

  const load = useCallback(async () => {
    if (!base) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${base}/api/workspaces/${workspaceId}/priority-scheme`, {
        headers: authHeaders(),
        credentials: 'include',
      });
      const data = (await res.json()) as ApiResponse & { message?: string };
      if (!res.ok) {
        setError(typeof data?.message === 'string' ? data.message : 'Could not load priority settings');
        return;
      }
      setMode(data.mode);
      setServerOptions(data.options);
      setDraftOptions(JSON.parse(JSON.stringify(data.options)) as PriorityOptionRow[]);
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }, [base, workspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const dirty = useMemo(
    () => JSON.stringify(serverOptions) !== JSON.stringify(draftOptions),
    [serverOptions, draftOptions],
  );

  const matrixReadOnly = readOnly || mode === 'DEFAULTS';

  const customize = async () => {
    if (!base || readOnly) return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`${base}/api/workspaces/${workspaceId}/priority-scheme/customize`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data?.message === 'string' ? data.message : 'Customize failed');
        return;
      }
      const d = data as ApiResponse;
      setMode(d.mode);
      setServerOptions(d.options);
      setDraftOptions(JSON.parse(JSON.stringify(d.options)) as PriorityOptionRow[]);
    } catch {
      setError('Network error');
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    if (!base || readOnly) return;
    {
      const __ok = await showConfirm({ variant: 'danger', title: 'Please confirm', message: 'Reset this workspace to system default priority settings?' });
      if (!__ok) return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`${base}/api/workspaces/${workspaceId}/priority-scheme/reset-to-defaults`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data?.message === 'string' ? data.message : 'Reset failed');
        return;
      }
      const d = data as ApiResponse;
      setMode(d.mode);
      setServerOptions(d.options);
      setDraftOptions(JSON.parse(JSON.stringify(d.options)) as PriorityOptionRow[]);
    } catch {
      setError('Network error');
    } finally {
      setSaving(false);
    }
  };

  const persistSave = async (remaps?: PriorityRemap[]) => {
    if (!base || readOnly || mode !== 'CUSTOM') return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`${base}/api/workspaces/${workspaceId}/priority-scheme`, {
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
      const d = data as ApiResponse;
      setMode(d.mode);
      setServerOptions(d.options);
      setDraftOptions(JSON.parse(JSON.stringify(d.options)) as PriorityOptionRow[]);
      setRemapModal(null);
    } catch {
      setError('Network error');
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    if (!base || readOnly || mode !== 'CUSTOM') return;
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
        `/api/workspaces/${workspaceId}/priority-scheme/usage`,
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
    return <div style={{ padding: 20, color: '#667085' }}>Loading priority settings…</div>;
  }

  return (
    <div>
      {error ? <div style={{ marginBottom: 12, color: '#B42318', fontSize: 13 }}>{error}</div> : null}

      {mode === 'DEFAULTS' ? (
        <div style={bannerInfo}>
          This workspace is using the <strong>system default</strong> fields settings. Customize to edit a copy stored
          for this workspace only.
        </div>
      ) : (
        <div style={bannerCustom}>
          This workspace uses <strong>custom</strong> priority settings. Reset to fall back to system defaults.
        </div>
      )}

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: 8,
          marginBottom: 16,
        }}
      >
        {mode === 'DEFAULTS' && !readOnly ? (
          <ActionButton
            text={saving ? 'Working…' : 'Customize priorities'}
            color="black"
            enabled={!saving}
            onClick={() => void customize()}
          />
        ) : null}
        {mode === 'CUSTOM' && !readOnly ? (
          <>
            <ActionButton
              text="Restore"
              color="gray"
              enabled={!saving && dirty}
              onClick={() => setDraftOptions(JSON.parse(JSON.stringify(serverOptions)) as PriorityOptionRow[])}
            />
            <ActionButton text={saving ? 'Saving…' : 'Save'} color="black" enabled={!saving && dirty} onClick={() => void save()} />
            <ActionButton
              text={saving ? 'Working…' : 'Reset to defaults'}
              color="gray"
              enabled={!saving}
              onClick={() => void reset()}
            />
          </>
        ) : null}
      </div>

      <PriorityOptionsTable
        options={draftOptions}
        readOnly={matrixReadOnly}
        saving={saving}
        onChange={setDraftOptions}
      />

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
