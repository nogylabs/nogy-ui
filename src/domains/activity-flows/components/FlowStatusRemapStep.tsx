import { useEffect, useMemo, useState } from 'react';
import StatusSelector from '../../../shared/components/StatusSelector';

export type FlowStatusRemapOrphan = {
  activityTypeId: string;
  activityTypeKey: string;
  activityTypeName: string;
  currentStatusId: string;
  currentStatusKey: string;
  currentStatusName: string;
  activityCount: number;
  suggestedTargetStatusId: string | null;
  targetStatuses: Array<{
    id: string;
    key: string;
    name: string;
    category?: string;
    color?: string;
  }>;
};

export type FlowStatusRemap = {
  activityTypeId: string;
  fromStatusId: string;
  toStatusId: string;
};

type Props = {
  orphans: FlowStatusRemapOrphan[];
  value: FlowStatusRemap[];
  onChange: (remaps: FlowStatusRemap[]) => void;
};

function rowKey(o: FlowStatusRemapOrphan) {
  return `${o.activityTypeId}:${o.currentStatusId}`;
}

export default function FlowStatusRemapStep({ orphans, value, onChange }: Props) {
  const [local, setLocal] = useState<Record<string, string>>({});

  useEffect(() => {
    const next: Record<string, string> = {};
    for (const o of orphans) {
      const existing = value.find(
        (r) => r.activityTypeId === o.activityTypeId && r.fromStatusId === o.currentStatusId
      );
      // Prefill only when target flow has matching status (suggested); else leave empty.
      next[rowKey(o)] = existing?.toStatusId || o.suggestedTargetStatusId || '';
    }
    setLocal(next);
  }, [orphans]); // eslint-disable-line react-hooks/exhaustive-deps -- seed once per orphan set

  const emit = (nextLocal: Record<string, string>) => {
    setLocal(nextLocal);
    const remaps: FlowStatusRemap[] = orphans
      .map((o) => ({
        activityTypeId: o.activityTypeId,
        fromStatusId: o.currentStatusId,
        toStatusId: nextLocal[rowKey(o)] || '',
      }))
      .filter((r) => Boolean(r.toStatusId));
    onChange(remaps);
  };

  const byType = useMemo(() => {
    const map = new Map<string, FlowStatusRemapOrphan[]>();
    for (const o of orphans) {
      const list = map.get(o.activityTypeId) || [];
      list.push(o);
      map.set(o.activityTypeId, list);
    }
    return Array.from(map.entries());
  }, [orphans]);

  return (
    <div style={rootStyle}>
      <div style={{ flexShrink: 0 }}>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Map orphaned statuses</h3>
        <p style={{ margin: '8px 0 0', fontSize: 13, color: '#667085', lineHeight: 1.5 }}>
          Some activities use statuses that are not in the new workflow. Choose a target status for each
          row before saving.
        </p>
      </div>

      <div style={tablesRegionStyle}>
        {byType.map(([typeId, rows]) => {
          const typeName = rows[0]?.activityTypeName || typeId;
          return (
            <div key={typeId} style={sectionStyle}>
              <div style={sectionTitleStyle}>{typeName}</div>
              <table style={tableStyle}>
                <thead>
                  <tr style={theadRowStyle}>
                    <th style={thStyle}>Type</th>
                    <th style={thStyle}>Current status</th>
                    <th style={thStyle}>Target status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((o) => {
                    const selectedId = local[rowKey(o)] || '';
                    const statuses = o.targetStatuses.map((s) => ({
                      id: s.id,
                      name: s.name,
                      category: s.category,
                      color: s.color,
                    }));
                    return (
                      <tr key={rowKey(o)} style={tbodyRowStyle}>
                        <td style={tdStyle}>{o.activityTypeName}</td>
                        <td style={tdStyle}>
                          <div style={{ fontWeight: 500 }}>{o.currentStatusName}</div>
                          <div style={{ fontSize: 12, color: '#667085' }}>
                            {o.activityCount} {o.activityCount === 1 ? 'activity' : 'activities'}
                          </div>
                        </td>
                        <td style={tdStyle}>
                          <StatusSelector
                            currentStatusId={selectedId}
                            allStatuses={statuses}
                            validNextStatuses={statuses}
                            onChange={(nextId) => emit({ ...local, [rowKey(o)]: nextId })}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function allOrphansMapped(orphans: FlowStatusRemapOrphan[], remaps: FlowStatusRemap[]): boolean {
  if (orphans.length === 0) return true;
  const covered = new Set(remaps.map((r) => `${r.activityTypeId}:${r.fromStatusId}`));
  return orphans.every((o) => covered.has(`${o.activityTypeId}:${o.currentStatusId}`));
}

const rootStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 16,
  flex: 1,
  minHeight: 0,
  height: '100%',
};

const tablesRegionStyle: React.CSSProperties = {
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  display: 'flex',
  flexDirection: 'column',
  gap: 16,
};

const sectionStyle: React.CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 8,
  overflow: 'visible',
  flexShrink: 0,
};

const sectionTitleStyle: React.CSSProperties = {
  padding: '10px 14px',
  background: '#F9FAFB',
  fontSize: 13,
  fontWeight: 600,
  color: '#344054',
  borderBottom: '1px solid #EAECF0',
};

const tableStyle: React.CSSProperties = { width: '100%', borderCollapse: 'collapse' };
const theadRowStyle: React.CSSProperties = { background: '#FCFCFD', borderBottom: '1px solid #EAECF0' };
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
