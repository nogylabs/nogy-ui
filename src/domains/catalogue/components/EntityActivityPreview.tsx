import { activityHref } from '../../../shared/routing/readable-path';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { CatalogueKind } from '../api/catalogue.api';

type ActivityPreviewKind = CatalogueKind | 'organisation';

type ActivityRow = {
  canonicalPath?: string;
  id: string;
  key: string;
  summary: string;
  statusKey: string;
  statusCategory?: string;
  workspaceId: string;
  updatedAt: string;
};

type Summary = {
  bindingReady: boolean;
  counts: { total: number; open: number; completed: number };
  recent: ActivityRow[];
  viewAllQuery: { catalogueEntityKind: string; catalogueEntityId: string };
  note?: string;
};

type ActivityFilter = 'all' | 'open' | 'completed';

type Props = {
  kind: ActivityPreviewKind;
  entityId: string;
};

function plural(kind: CatalogueKind): string {
  return kind === 'product' ? 'products' : kind === 'service' ? 'services' : 'components';
}

function organisationRecent(data: any): ActivityRow[] {
  const rows = Array.isArray(data?.recent) ? data.recent : Array.isArray(data?.items) ? data.items : [];
  return rows.map((row: any) => ({
    canonicalPath: row.canonicalPath,
    id: String(row.id || row.key || ''),
    key: String(row.key || ''),
    summary: String(row.summary || ''),
    statusKey: String(row.statusKey || row.currentStatus?.key || row.currentStatus?.name || ''),
    statusCategory: String(row.statusCategory || row.currentStatus?.category || ''),
    workspaceId: String(row.workspaceId || ''),
    updatedAt: String(row.updatedAt || ''),
  }));
}

function apiBase(): string {
  return ((window as any)._env_?.REACT_APP_API_BASE_URL as string) || '';
}

function isCompleted(row: ActivityRow): boolean {
  return String(row.statusCategory || '').toUpperCase() === 'DONE';
}

export default function EntityActivityPreview({ kind, entityId }: Props) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<ActivityFilter>('all');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setError(null);
        const token = localStorage.getItem('token');
        const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
        const path =
          kind === 'organisation'
            ? `${apiBase()}/api/catalogue/organisations/${entityId}/activities?page=0`
            : `${apiBase()}/api/catalogue/${plural(kind as CatalogueKind)}/${entityId}/activity-summary`;
        const res = await fetch(path, { credentials: 'include', headers });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error((data as any)?.error || 'Failed to load activity summary');
        if (!cancelled) {
          if (kind === 'organisation') {
            const recent = organisationRecent(data);
            const total = Number((data as any).counts?.total ?? (data as any).total ?? recent.length);
            const completed = Number(
              (data as any).counts?.completed ?? recent.filter((row) => isCompleted(row)).length,
            );
            const open = Number((data as any).counts?.open ?? Math.max(0, total - completed));
            setSummary({
              bindingReady: true,
              counts: { total, open, completed },
              recent,
              viewAllQuery: { catalogueEntityKind: '', catalogueEntityId: '' },
            });
          } else {
            setSummary(data as Summary);
          }
        }
      } catch (e: unknown) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [kind, entityId]);

  const visible = useMemo(() => {
    if (!summary) return [];
    const sorted = [...summary.recent].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
    const filtered =
      filter === 'all'
        ? sorted
        : filter === 'open'
          ? sorted.filter((r) => !isCompleted(r))
          : sorted.filter((r) => isCompleted(r));
    return filtered.slice(0, 5);
  }, [summary, filter]);

  if (error) return <div style={{ color: '#b91c1c', fontSize: 13 }}>{error}</div>;
  if (!summary) return <div style={{ color: '#64748b', fontSize: 13 }}>Loading activities…</div>;

  const viewAllHref = `/home/search?catalogueEntityKind=${encodeURIComponent(
    summary.viewAllQuery.catalogueEntityKind,
  )}&catalogueEntityId=${encodeURIComponent(summary.viewAllQuery.catalogueEntityId)}`;

  return (
    <div data-testid="entity-activity-preview">
      <div style={countersRow}>
        <Counter label="Total" value={summary.counts.total} />
        <Counter label="Open" value={summary.counts.open} />
        <Counter label="Completed" value={summary.counts.completed} />
      </div>

      <div style={filterRow} role="tablist" aria-label="Activity filter">
        {(['all', 'open', 'completed'] as ActivityFilter[]).map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            style={{
              ...filterBtn,
              background: filter === f ? 'var(--ng-surface, #fff)' : 'transparent',
              color: filter === f ? 'var(--ng-text, #0f172a)' : '#64748b',
              boxShadow: filter === f ? '0 1px 2px rgba(15,23,42,0.08)' : 'none',
              textTransform: 'capitalize',
            }}
          >
            {f}
          </button>
        ))}
      </div>

      {!summary.bindingReady ? (
        <p style={{ fontSize: 12, color: '#64748b', margin: '8px 0 0' }}>
          {summary.note || 'Counts unlock after activity field binding (P8).'}
        </p>
      ) : null}

      {visible.length > 0 ? (
        <div style={listBox}>
          {visible.map((a) => (
            <Link
              key={a.id}
              to={activityHref(a.workspaceId, a.id, a.canonicalPath)}
              style={rowLink}
            >
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--ng-primary, #2563eb)', whiteSpace: 'nowrap' }}>{a.key}</span>
              <span style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {a.summary}
              </span>
              <span style={statusPill}>{a.statusKey || '—'}</span>
            </Link>
          ))}
        </div>
      ) : (
        <p style={{ fontSize: 13, color: '#94a3b8', margin: '10px 0 0' }}>No {filter} activities.</p>
      )}

      {summary.viewAllQuery.catalogueEntityKind ? (
        <div style={{ marginTop: 10 }}>
          <Link to={viewAllHref} style={{ fontSize: 13, fontWeight: 600, color: 'var(--ng-primary, #2563eb)' }}>
            View all activities
          </Link>
        </div>
      ) : null}
    </div>
  );
}

function Counter({ label, value }: { label: string; value: number }) {
  return (
    <div style={counterCard}>
      <div style={{ fontSize: 11, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.3 }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 700, marginTop: 2 }}>{value}</div>
    </div>
  );
}

const countersRow: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(3, 1fr)',
  border: '1px solid var(--ng-border, #e2e8f0)',
  borderRadius: 10,
  overflow: 'hidden',
  background: 'var(--ng-surface-muted, #f8fafc)',
};

const counterCard: CSSProperties = {
  padding: '10px 8px',
  textAlign: 'center',
  borderRight: '1px solid var(--ng-border, #e2e8f0)',
};

const filterRow: CSSProperties = {
  display: 'inline-flex',
  marginTop: 12,
  padding: 3,
  borderRadius: 8,
  border: '1px solid var(--ng-border, #e2e8f0)',
  background: 'var(--ng-surface-muted, #f1f5f9)',
  gap: 2,
};

const filterBtn: CSSProperties = {
  border: 'none',
  borderRadius: 6,
  padding: '5px 10px',
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
  fontFamily: 'inherit',
};

const listBox: CSSProperties = {
  marginTop: 12,
  border: '1px solid var(--ng-border, #e2e8f0)',
  borderRadius: 10,
  overflow: 'hidden',
};

const rowLink: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(72px, max-content) minmax(0, 1fr) auto',
  gap: 8,
  alignItems: 'center',
  padding: '10px 12px',
  borderBottom: '1px solid var(--ng-border, #f1f5f9)',
  textDecoration: 'none',
  color: 'inherit',
};

const statusPill: CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  color: '#64748b',
  background: '#f1f5f9',
  borderRadius: 999,
  padding: '2px 8px',
};
