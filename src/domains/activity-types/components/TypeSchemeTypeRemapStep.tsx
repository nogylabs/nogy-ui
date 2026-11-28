import { AlertTriangle } from 'lucide-react';
import { useEffect, useState } from 'react';
import SearchableSingleSelect from '../../../shared/components/SearchableSingleSelect';
import { flowSelectOption } from '../../../shared/lib/shared-usage-select-options';

export type TypeImpactRemoved = {
  activityTypeId: string;
  activityTypeKey: string;
  activityTypeName: string;
  activityCount: number;
  breaksHierarchy: boolean;
  availableTargetTypes: Array<{
    id: string;
    key: string;
    name: string;
    icon?: string | null;
    color?: string | null;
  }>;
};

export type TypeRemap = {
  fromTypeId: string;
  toTypeId: string;
  flowId?: string;
};

export type PublishedFlowOption = {
  id: string;
  name: string;
  version: number;
  usageCount?: number;
  _count?: { assignments?: number };
};

type Props = {
  removedTypes: TypeImpactRemoved[];
  flows: PublishedFlowOption[];
  /** Existing activity-type → flow assignment in the project flow scheme. */
  flowAssignmentByTypeId?: Record<string, string>;
  value: TypeRemap[];
  onChange: (remaps: TypeRemap[]) => void;
};

export default function TypeSchemeTypeRemapStep({
  removedTypes,
  flows,
  flowAssignmentByTypeId = {},
  value,
  onChange,
}: Props) {
  const [local, setLocal] = useState<Record<string, { toTypeId: string; flowId: string }>>({});

  useEffect(() => {
    const next: Record<string, { toTypeId: string; flowId: string }> = {};
    for (const r of removedTypes) {
      const existing = value.find((v) => v.fromTypeId === r.activityTypeId);
      const toTypeId = existing?.toTypeId || '';
      const assigned = toTypeId ? flowAssignmentByTypeId[toTypeId] || '' : '';
      next[r.activityTypeId] = {
        toTypeId,
        flowId: existing?.flowId || assigned || '',
      };
    }
    setLocal(next);
  }, [removedTypes]); // eslint-disable-line react-hooks/exhaustive-deps

  const emit = (next: Record<string, { toTypeId: string; flowId: string }>) => {
    setLocal(next);
    onChange(
      removedTypes
        .map((r) => ({
          fromTypeId: r.activityTypeId,
          toTypeId: next[r.activityTypeId]?.toTypeId || '',
          flowId: next[r.activityTypeId]?.flowId || undefined,
        }))
        .filter((r) => Boolean(r.toTypeId))
    );
  };

  return (
    <div style={rootStyle}>
      <div style={{ flexShrink: 0 }}>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Map removed activity types</h3>
        <p style={{ margin: '8px 0 0', fontSize: 13, color: '#667085', lineHeight: 1.5 }}>
          Choose a target type (and flow) for each removed type that still has activities.
        </p>
      </div>

      <div style={tableWrapStyle}>
        <table style={tableStyle}>
          <thead>
            <tr style={theadRowStyle}>
              <th style={thStyle}>Old type</th>
              <th style={thStyle}>Target type</th>
              <th style={thStyle}>Activity flow</th>
            </tr>
          </thead>
          <tbody>
            {removedTypes.map((r) => {
              const row = local[r.activityTypeId] || { toTypeId: '', flowId: '' };
              const lockedFlowId = row.toTypeId ? flowAssignmentByTypeId[row.toTypeId] || '' : '';
              const flowLocked = Boolean(lockedFlowId);
              return (
                <tr key={r.activityTypeId} style={tbodyRowStyle}>
                  <td style={tdStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 600 }}>{r.activityTypeName}</span>
                      {r.breaksHierarchy ? (
                        <span title="This change may break parent/child relationships" style={warnStyle}>
                          <AlertTriangle size={14} />
                        </span>
                      ) : null}
                    </div>
                    <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>
                      ({r.activityCount}) {r.activityCount === 1 ? 'activity' : 'activities'} affected
                    </div>
                  </td>
                  <td style={tdStyle}>
                    <SearchableSingleSelect
                      options={r.availableTargetTypes.map((t) => ({
                        id: t.id,
                        label: t.name,
                        secondary: t.key,
                      }))}
                      value={row.toTypeId || null}
                      onChange={(id) => {
                        const toTypeId = id || '';
                        const assigned = toTypeId ? flowAssignmentByTypeId[toTypeId] || '' : '';
                        emit({
                          ...local,
                          [r.activityTypeId]: {
                            toTypeId,
                            flowId: assigned || '',
                          },
                        });
                      }}
                      placeholder="Select type…"
                      searchPlaceholder="Search types…"
                      allowClear={false}
                    />
                  </td>
                  <td style={tdStyle}>
                    <SearchableSingleSelect
                      options={flows.map((f) => flowSelectOption(f))}
                      value={row.flowId || null}
                      onChange={(id) => {
                        if (flowLocked) return;
                        emit({
                          ...local,
                          [r.activityTypeId]: { ...row, flowId: id || '' },
                        });
                      }}
                      placeholder={flowLocked ? 'From scheme' : 'Select flow…'}
                      searchPlaceholder="Search flows…"
                      allowClear={false}
                      disabled={flowLocked || !row.toTypeId}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function allTypesMapped(removed: TypeImpactRemoved[], remaps: TypeRemap[]): boolean {
  if (removed.length === 0) return true;
  const covered = new Set(remaps.map((r) => r.fromTypeId));
  return removed.every((r) => covered.has(r.activityTypeId));
}

const rootStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 16,
  flex: 1,
  minHeight: 0,
  height: '100%',
};

const tableWrapStyle: React.CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 8,
  overflow: 'auto',
  flex: 1,
  minHeight: 0,
};
const tableStyle: React.CSSProperties = { width: '100%', borderCollapse: 'collapse' };
const theadRowStyle: React.CSSProperties = { background: '#F9FAFB', borderBottom: '1px solid #EAECF0' };
const thStyle: React.CSSProperties = {
  padding: '10px 14px',
  textAlign: 'left',
  fontSize: 12,
  fontWeight: 600,
  color: '#667085',
  textTransform: 'uppercase',
  letterSpacing: '0.4px',
};
const tbodyRowStyle: React.CSSProperties = { borderBottom: '1px solid #EAECF0' };
const tdStyle: React.CSSProperties = { padding: '12px 14px', fontSize: 14, color: '#344054', verticalAlign: 'top' };
const warnStyle: React.CSSProperties = {
  display: 'inline-flex',
  color: '#B54708',
  background: '#FFFAEB',
  borderRadius: 4,
  padding: 2,
};
