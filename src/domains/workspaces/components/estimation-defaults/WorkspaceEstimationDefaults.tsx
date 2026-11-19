import { useCallback, useEffect, useMemo, useState } from 'react';
import ActionButton from '../../../../shared/components/ActionButton';
import SegmentedToggle from '../../../../shared/components/SegmentedToggle';
import { showConfirm } from '../../../../shared/components/notice';
import {
  customizeEstimationDefaults,
  fetchEstimationDefaults,
  resetEstimationDefaults,
  saveEstimationDefaults,
  type EstimationRow,
} from '../../api/estimation-defaults-api';

type Props = {
  workspaceId: string;
  readOnly: boolean;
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

function withDraft(rows: EstimationRow[]): EstimationRow[] {
  return rows.map((r) => ({
    ...r,
    effortDraft: r.mode === 'ROLLUP' ? '' : r.effortLabel || '',
  }));
}

export default function WorkspaceEstimationDefaults({ workspaceId, readOnly }: Props) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'DEFAULTS' | 'CUSTOM'>('DEFAULTS');
  const [serverRows, setServerRows] = useState<EstimationRow[]>([]);
  const [draftRows, setDraftRows] = useState<EstimationRow[]>([]);

  const apply = (data: { mode: 'DEFAULTS' | 'CUSTOM'; rows: EstimationRow[] }) => {
    setMode(data.mode);
    const rows = withDraft(data.rows);
    setServerRows(rows);
    setDraftRows(JSON.parse(JSON.stringify(rows)) as EstimationRow[]);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchEstimationDefaults(workspaceId);
      apply(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const dirty = useMemo(
    () =>
      JSON.stringify(
        serverRows.map((r) => ({ level: r.level, mode: r.mode, effortDraft: r.effortDraft || '' })),
      ) !==
      JSON.stringify(draftRows.map((r) => ({ level: r.level, mode: r.mode, effortDraft: r.effortDraft || '' }))),
    [serverRows, draftRows],
  );

  const matrixReadOnly = readOnly || mode === 'DEFAULTS';

  const customize = async () => {
    if (readOnly) return;
    setSaving(true);
    setError('');
    try {
      apply(await customizeEstimationDefaults(workspaceId));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Customize failed');
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    if (readOnly) return;
    const ok = await showConfirm({
      variant: 'danger',
      title: 'Please confirm',
      message: 'Reset this workspace to system default estimation settings?',
    });
    if (!ok) return;
    setSaving(true);
    setError('');
    try {
      apply(await resetEstimationDefaults(workspaceId));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Reset failed');
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    if (readOnly || mode !== 'CUSTOM') return;
    setSaving(true);
    setError('');
    try {
      apply(
        await saveEstimationDefaults(
          workspaceId,
          draftRows.map((r) => ({
            level: r.level,
            mode: r.mode,
            effort: r.mode === 'MANUAL' ? r.effortDraft || null : null,
          })),
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const setModeForLevel = (level: number, next: 'MANUAL' | 'ROLLUP') => {
    setDraftRows((rows) =>
      rows.map((r) =>
        r.level === level
          ? {
              ...r,
              mode: next,
              effortDraft: next === 'ROLLUP' ? '' : r.effortDraft || '',
              effortLabel: next === 'ROLLUP' ? 'Calculated' : r.effortDraft || '',
            }
          : r,
      ),
    );
  };

  if (loading) {
    return <div style={{ padding: 12, color: '#667085' }}>Loading estimation defaults…</div>;
  }

  return (
    <div>
      {error ? <div style={{ marginBottom: 12, color: '#B42318', fontSize: 13 }}>{error}</div> : null}

      {mode === 'DEFAULTS' ? (
        <div style={bannerInfo}>
          This workspace is using <strong>system estimation defaults</strong> derived from its activity type scheme.
          Customize to edit a copy stored for this workspace only.
        </div>
      ) : (
        <div style={bannerCustom}>
          This workspace uses <strong>custom</strong> estimation defaults. Reset to fall back to system defaults.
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
            text={saving ? 'Working…' : 'Customize'}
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
              onClick={() => setDraftRows(JSON.parse(JSON.stringify(serverRows)) as EstimationRow[])}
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

      <div style={{ overflowX: 'auto', border: '1px solid #EAECF0', borderRadius: 8 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ background: '#F9FAFB', color: '#667085', textAlign: 'left' }}>
              <th style={{ padding: '10px 12px', fontWeight: 500, width: 96 }}>Level</th>
              <th style={{ padding: '10px 12px', fontWeight: 500 }}>Activity types</th>
              <th style={{ padding: '10px 12px', fontWeight: 500, width: 200 }}>Default mode</th>
              <th style={{ padding: '10px 12px', fontWeight: 500, width: 180 }}>Default effort</th>
            </tr>
          </thead>
          <tbody>
            {draftRows.map((row) => (
              <tr key={row.level} style={{ borderTop: '1px solid #F2F4F7' }}>
                <td style={{ padding: '12px' }}>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '2px 8px',
                      borderRadius: 999,
                      border: '1px solid #D0D5DD',
                      fontSize: 12,
                      fontWeight: 500,
                    }}
                  >
                    Level {row.level}
                  </span>
                </td>
                <td style={{ padding: '12px', fontWeight: 500 }}>
                  {row.activityTypes.length ? row.activityTypes.join(', ') : '—'}
                </td>
                <td style={{ padding: '12px' }}>
                  <SegmentedToggle<'MANUAL' | 'ROLLUP'>
                    aria-label={`Estimation mode for level ${row.level}`}
                    disabled={matrixReadOnly}
                    value={row.mode}
                    onChange={(m) => setModeForLevel(row.level, m)}
                    items={[
                      { value: 'MANUAL', label: 'Manual' },
                      { value: 'ROLLUP', label: 'Rollup' },
                    ]}
                  />
                </td>
                <td style={{ padding: '12px' }}>
                  {row.mode === 'ROLLUP' ? (
                    <span style={{ color: '#667085' }}>Calculated</span>
                  ) : (
                    <div>
                      <input
                        disabled={matrixReadOnly}
                        value={row.effortDraft || ''}
                        placeholder="e.g. 1d 4h"
                        onChange={(e) =>
                          setDraftRows((rows) =>
                            rows.map((r) => (r.level === row.level ? { ...r, effortDraft: e.target.value } : r)),
                          )
                        }
                        style={{
                          height: 32,
                          width: 120,
                          border: '1px solid #D0D5DD',
                          borderRadius: 8,
                          padding: '0 8px',
                          fontSize: 12,
                        }}
                      />
                      <div style={{ marginTop: 4, fontSize: 10, color: '#98A2B3' }}>Xd Yh Zm · empty = unset</div>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div
        style={{
          marginTop: 12,
          padding: '10px 12px',
          border: '1px solid #EAECF0',
          borderRadius: 8,
          background: '#F9FAFB',
          fontSize: 12,
          color: '#667085',
          lineHeight: 1.5,
        }}
      >
        These settings apply to <strong>new</strong> activities only. Individual activities can override their estimation
        mode later.
      </div>
    </div>
  );
}
