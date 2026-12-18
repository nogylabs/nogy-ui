import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Archive, ChevronLeft, ChevronRight, RotateCcw, Search, Trash2 } from 'lucide-react';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import ActionButton from '../../../shared/components/ActionButton';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import ArchivedElementRestrictedView from '../../../shared/components/ArchivedElementRestrictedView';
import { showToast } from '../../../shared/components/toast';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';
import {
  bulkPurgeArchiveItems,
  bulkRestoreArchiveItems,
  fetchArchiveList,
  type ArchiveListItem,
  type ArchiveTab,
} from '../api/archive-api';

const PAGE_SIZE = 50;

function formatArchivedBy(item: ArchiveListItem): string {
  if (!item.archivedBy) return '—';
  return item.archivedBy.fullName?.trim() || item.archivedBy.email || '—';
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString();
}

export default function WorkspaceArchive() {
  const { workspaceId = '' } = useWorkspaceRouteIds();
  const [tab, setTab] = useState<ArchiveTab>('all');
  const [q, setQ] = useState('');
  const [offset, setOffset] = useState(0);
  const [items, setItems] = useState<ArchiveListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [purgeOpen, setPurgeOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [caps, setCaps] = useState<{
    canViewArchive?: boolean;
    canRestoreArchivedItems?: boolean;
    canDeleteArchivedItems?: boolean;
  }>({});
  const [capsReady, setCapsReady] = useState(false);

  const loadCaps = useCallback(async () => {
    if (!workspaceId) return;
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
    const token = localStorage.getItem('token');
    const res = await fetch(`${base}/api/workspaces/${workspaceId}/capabilities`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (res.ok) setCaps(await res.json());
    setCapsReady(true);
  }, [workspaceId]);

  const load = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    try {
      const data = await fetchArchiveList(workspaceId, tab, { q, offset, limit: PAGE_SIZE });
      setItems(data.items);
      setTotal(data.total);
    } catch (e) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Failed to load archive' });
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [workspaceId, tab, q, offset]);

  useEffect(() => {
    void loadCaps();
  }, [loadCaps]);

  useEffect(() => {
    setOffset(0);
    setSelected(new Set());
  }, [tab, q]);

  useEffect(() => {
    void load();
  }, [load]);

  const selectedItems = useMemo(
    () => items.filter((i) => selected.has(`${i.kind}:${i.id}`)),
    [items, selected],
  );

  const toggleRow = (item: ArchiveListItem) => {
    const key = `${item.kind}:${item.id}`;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleAll = (checked: boolean) => {
    if (!checked) {
      setSelected(new Set());
      return;
    }
    setSelected(new Set(items.map((i) => `${i.kind}:${i.id}`)));
  };

  const groupByKind = (rows: ArchiveListItem[]) => ({
    activity: rows.filter((r) => r.kind === 'activity').map((r) => r.id),
    wiki: rows.filter((r) => r.kind === 'wiki').map((r) => r.id),
    whiteboard: rows.filter((r) => r.kind === 'whiteboard').map((r) => r.id),
  });

  const handleRestore = async () => {
    if (!workspaceId || selectedItems.length === 0) return;
    setBusy(true);
    try {
      const groups = groupByKind(selectedItems);
      await Promise.all([
        groups.activity.length
          ? bulkRestoreArchiveItems(workspaceId, 'activity', groups.activity)
          : Promise.resolve(),
        groups.wiki.length ? bulkRestoreArchiveItems(workspaceId, 'wiki', groups.wiki) : Promise.resolve(),
        groups.whiteboard.length
          ? bulkRestoreArchiveItems(workspaceId, 'whiteboard', groups.whiteboard)
          : Promise.resolve(),
      ]);
      showToast({ variant: 'green', message: 'Items restored', icon: { name: 'RotateCcw' } });
      setRestoreOpen(false);
      setSelected(new Set());
      await load();
      void loadCaps();
    } catch (e) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Restore failed' });
    } finally {
      setBusy(false);
    }
  };

  const handlePurge = async () => {
    if (!workspaceId || selectedItems.length === 0) return;
    setBusy(true);
    try {
      const groups = groupByKind(selectedItems);
      await Promise.all([
        groups.activity.length
          ? bulkPurgeArchiveItems(workspaceId, 'activity', groups.activity)
          : Promise.resolve(),
        groups.wiki.length ? bulkPurgeArchiveItems(workspaceId, 'wiki', groups.wiki) : Promise.resolve(),
        groups.whiteboard.length
          ? bulkPurgeArchiveItems(workspaceId, 'whiteboard', groups.whiteboard)
          : Promise.resolve(),
      ]);
      showToast({ variant: 'yellow', message: 'Items permanently deleted', icon: { name: 'Trash2' } });
      setPurgeOpen(false);
      setSelected(new Set());
      await load();
      void loadCaps();
    } catch (e) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Delete failed' });
    } finally {
      setBusy(false);
    }
  };

  const pageIndex = Math.floor(offset / PAGE_SIZE) + 1;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const allSelected = items.length > 0 && items.every((i) => selected.has(`${i.kind}:${i.id}`));

  if (capsReady && caps.canViewArchive === false) {
    return (
      <ArchivedElementRestrictedView
        kind="archive-page"
        workspaceId={workspaceId}
        surface="full"
      />
    );
  }

  return (
    <div style={{ padding: 24, maxWidth: 1200 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <Archive size={20} />
        <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Archive</h2>
      </div>
      <p style={{ color: '#667085', fontSize: 14, marginBottom: 16 }}>
        Archived activities, wiki pages, and whiteboards. Restore to bring them back, or permanently delete.
      </p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16, alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 220, maxWidth: 420 }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#667085' }} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search archived items…"
            style={{
              width: '100%',
              padding: '10px 12px 10px 36px',
              border: '1px solid #D0D5DD',
              borderRadius: 8,
              fontSize: 14,
            }}
          />
        </div>
        <SegmentedTabs<ArchiveTab>
          aria-label="Archive types"
          value={tab}
          onChange={(next) => {
            setTab(next);
            setOffset(0);
          }}
          showIcons={false}
          items={[
            { value: 'all', label: 'All' },
            { value: 'activities', label: 'Activities' },
            { value: 'wiki-pages', label: 'Wiki pages' },
            { value: 'whiteboards', label: 'Whiteboards' },
          ]}
        />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 13, color: '#667085' }}>
          {total > 0 ? `${offset + 1}–${Math.min(offset + PAGE_SIZE, total)} of ${total}` : '0 items'}
          {total > 0 ? ` · Page ${pageIndex} of ${totalPages}` : ''}
        </span>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          {caps.canRestoreArchivedItems ? (
            <ActionButton
              text={selected.size ? `Restore (${selected.size})` : 'Restore'}
              icon={RotateCcw}
              color="gray"
              enabled={selected.size > 0}
              onClick={() => setRestoreOpen(true)}
            />
          ) : null}
          {caps.canDeleteArchivedItems ? (
            <ActionButton
              text={selected.size ? `Delete (${selected.size})` : 'Delete'}
              icon={Trash2}
              color="danger"
              enabled={selected.size > 0}
              onClick={() => setPurgeOpen(true)}
            />
          ) : null}
        </div>
      </div>

      <div style={{ border: '1px solid #EAECF0', borderRadius: 8, overflow: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: '#F9FAFB' }}>
              <th style={thStyle}>
                <input type="checkbox" checked={allSelected} onChange={(e) => toggleAll(e.target.checked)} aria-label="Select all" />
              </th>
              <th style={thStyle}>Type</th>
              <th style={thStyle}>Key</th>
              <th style={thStyle}>Summary</th>
              <th style={thStyle}>Archived</th>
              <th style={thStyle}>Archived by</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} style={{ padding: 32, textAlign: 'center', color: '#667085' }}>
                  Loading…
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: 32, textAlign: 'center', color: '#667085' }}>
                  No archived items in this view.
                </td>
              </tr>
            ) : (
              items.map((item) => {
                const key = `${item.kind}:${item.id}`;
                return (
                  <tr key={key} style={{ borderTop: '1px solid #EAECF0' }}>
                    <td style={tdStyle}>
                      <input
                        type="checkbox"
                        checked={selected.has(key)}
                        onChange={() => toggleRow(item)}
                        aria-label={`Select ${item.summary}`}
                      />
                    </td>
                    <td style={tdStyle}>{item.typeLabel}</td>
                    <td style={tdStyle}>{item.key}</td>
                    <td style={tdStyle}>{item.summary}</td>
                    <td style={tdStyle}>{formatDate(item.archivedAt)}</td>
                    <td style={tdStyle}>{formatArchivedBy(item)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button
          type="button"
          disabled={offset === 0}
          onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
          style={pagerBtnStyle}
          aria-label="Previous page"
        >
          <ChevronLeft size={16} />
        </button>
        <button
          type="button"
          disabled={offset + PAGE_SIZE >= total}
          onClick={() => setOffset(offset + PAGE_SIZE)}
          style={pagerBtnStyle}
          aria-label="Next page"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      <ConfirmDeleteModal
        isOpen={restoreOpen}
        title={selected.size === 1 ? 'Restore archived item?' : `Restore ${selected.size} items?`}
        requireTypedConfirm={false}
        message="Selected items will return to their normal workspace lists."
        itemLabel=""
        confirmButtonLabel={busy ? 'Restoring…' : 'Restore'}
        loading={busy}
        onCancel={() => !busy && setRestoreOpen(false)}
        onConfirm={() => void handleRestore()}
      />

      <ConfirmDeleteModal
        isOpen={purgeOpen}
        title={selected.size === 1 ? 'Permanently delete item?' : `Permanently delete ${selected.size} items?`}
        message="This action cannot be undone."
        itemLabel={selectedItems[0]?.summary ?? ''}
        confirmButtonLabel={busy ? 'Deleting…' : 'Delete permanently'}
        loading={busy}
        onCancel={() => !busy && setPurgeOpen(false)}
        onConfirm={() => void handlePurge()}
      />
    </div>
  );
}

const thStyle: React.CSSProperties = {
  textAlign: 'left',
  fontSize: 12,
  fontWeight: 700,
  color: '#667085',
  padding: '10px 12px',
};

const tdStyle: React.CSSProperties = {
  padding: '10px 12px',
  fontSize: 13,
  color: '#344054',
};

const pagerBtnStyle: React.CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #fff)',
  padding: '8px 10px',
  cursor: 'pointer',
};
