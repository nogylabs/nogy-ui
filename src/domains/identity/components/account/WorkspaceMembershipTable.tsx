import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import type { AccountWorkspaceRow } from '../../types/account-workspaces';
import ActionButton from '../../../../shared/components/ActionButton';

const PAGE_SIZE = 20;

function formatJoinedAt(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return '—';
  }
}

function rolePillStyle(role: string): CSSProperties {
  const r = role.toLowerCase();
  if (r === 'owner') {
    return {
      border: '1px solid #FDB022',
      color: '#B54708',
      background: '#FFFAEB',
      borderRadius: 999,
      padding: '3px 9px',
      fontWeight: 700,
      fontSize: 12,
    };
  }
  if (r === 'administrator' || r === 'manager') {
    return {
      border: '1px solid #84CAFF',
      color: '#175CD3',
      background: '#EFF8FF',
      borderRadius: 999,
      padding: '3px 9px',
      fontWeight: 700,
      fontSize: 12,
    };
  }
  return {
    border: '1px solid #D0D5DD',
    color: '#344054',
    background: '#F9FAFB',
    borderRadius: 999,
    padding: '3px 9px',
    fontWeight: 700,
    fontSize: 12,
  };
}

export default function WorkspaceMembershipTable({
  rows,
  showJoinedAt,
}: {
  rows: AccountWorkspaceRow[];
  showJoinedAt: boolean;
}) {
  const total = rows.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage((p) => Math.min(p, pageCount));
  }, [pageCount, rows.length]);

  const safePage = Math.min(page, pageCount);
  const start = (safePage - 1) * PAGE_SIZE;
  const end = Math.min(start + PAGE_SIZE, total);
  const pageRows = useMemo(() => rows.slice(start, end), [rows, start, end]);

  return (
    <section
      style={{
        border: '1px solid #EAECF0',
        background: 'var(--ng-surface-panel, #fff)',
        borderRadius: 10,
        boxShadow: '0 1px 0 rgba(0,0,0,0.02)',
        padding: 16,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 12,
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <div style={{ fontSize: 14, fontWeight: 700, color: '#111827' }}>Workspace memberships</div>
        <div style={{ fontSize: 13, color: '#667085' }}>
          {total === 0 ? (
            'No workspaces'
          ) : (
            <>
              Showing {start + 1} – {end} of {total}
            </>
          )}
        </div>
      </div>
      <div style={{ border: '1px solid #EAECF0', borderRadius: 10, overflow: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14, minWidth: showJoinedAt ? 640 : 520 }}>
          <thead style={{ background: '#F9FAFB', color: '#667085' }}>
            <tr>
              <th style={{ textAlign: 'left', padding: '12px 14px', fontWeight: 600 }}>Workspace key</th>
              <th style={{ textAlign: 'left', padding: '12px 14px', fontWeight: 600 }}>Workspace name</th>
              <th style={{ textAlign: 'left', padding: '12px 14px', fontWeight: 600 }}>Owner</th>
              <th style={{ textAlign: 'left', padding: '12px 14px', fontWeight: 600 }}>My role</th>
              {showJoinedAt ? (
                <th style={{ textAlign: 'left', padding: '12px 14px', fontWeight: 600 }}>Joined at</th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row) => (
              <tr key={row.workspaceId} style={{ borderTop: '1px solid #EAECF0' }}>
                <td style={{ padding: '14px', fontWeight: 700, color: '#111827' }}>{row.key}</td>
                <td style={{ padding: '14px', color: '#344054' }}>{row.name}</td>
                <td style={{ padding: '14px', color: '#344054' }}>{row.ownerLabel}</td>
                <td style={{ padding: 14 }}>
                  <span style={rolePillStyle(row.roleLabel)}>{row.roleLabel}</span>
                </td>
                {showJoinedAt ? <td style={{ padding: '14px', color: '#344054' }}>{formatJoinedAt(row.joinedAt)}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pageCount > 1 ? (
        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 12, marginTop: 12 }}>
          <span style={{ fontSize: 13, color: '#667085' }}>
            Page {safePage} of {pageCount}
          </span>
          <ActionButton
            text="Previous"
            color="gray"
            enabled={safePage > 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          />
          <ActionButton
            text="Next"
            color="gray"
            enabled={safePage < pageCount}
            onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
          />
        </div>
      ) : null}
    </section>
  );
}
