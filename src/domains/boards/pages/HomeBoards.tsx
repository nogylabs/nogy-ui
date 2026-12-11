import type { CSSProperties } from 'react';
import { Filter, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import {
  createFavorite,
  deleteFavorite,
  listFavorites,
  type FavoriteListItem,
} from '../../../shared/lib/favoritesApi';
import { getToken } from '../../../shared/lib/auth';
import BoardSettingsModal from '../kanban/components/BoardSettingsModal';
import BoardEntityCard, { type BoardEntityCardBoard } from '../shared/components/BoardEntityCard';
import { BOARD_TYPE_CATALOG, type BoardTypeKey } from '../shared/boardTypeCatalog';
import { workspaceBoardNavPath } from '../scrum/lib/scrum-board-url';
import { useScrumBoardActiveSprintMap } from '../scrum/hooks/useScrumBoardActiveSprintMap';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

type SettingsBoard = {
  id: string;
  name: string;
  type: string;
  workspaceId: string;
  configuration: unknown;
  columns: Array<{
    id: string;
    name: string;
    orderIndex: number;
    statusMapping: string[];
    wipLimit?: number | null;
    maxLimit?: number | null;
    color?: string | null;
  }>;
};

type ActivityStatusRow = { id: string; key: string; name: string; category: string };

type HubBoardsApiPage = {
  items: BoardEntityCardBoard[];
  totalCount: number;
  offset: number;
  limit: number;
  nextOffset: number | null;
};

export default function HomeBoards() {
  const navigate = useNavigate();
  const [boards, setBoards] = useState<BoardEntityCardBoard[]>([]);
  const scrumActiveSprintMap = useScrumBoardActiveSprintMap(boards);
  const [favoriteBoardIds, setFavoriteBoardIds] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [tab, setTab] = useState<BoardTypeKey | 'ALL'>('ALL');
  const [deleteTarget, setDeleteTarget] = useState<BoardEntityCardBoard | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [settingsBoard, setSettingsBoard] = useState<SettingsBoard | null>(null);
  const [settingsStatuses, setSettingsStatuses] = useState<ActivityStatusRow[]>([]);

  const apiBase = () => getRuntimeApiBase();

  const loadHubBoardsAndFavorites = useCallback(async () => {
    const token = getToken();
    const base = apiBase();
    const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};
    const limit = 100;
    const merged: BoardEntityCardBoard[] = [];
    let offset = 0;
    // Critical 7: follow server pagination until exhausted (totals are server-side post-RBAC).
    for (;;) {
      const boardsRes = await fetch(`${base}/api/boards?offset=${offset}&limit=${limit}`, { headers });
      if (!boardsRes.ok) throw new Error(`Failed to load boards (${boardsRes.status})`);
      const page = (await boardsRes.json()) as HubBoardsApiPage;
      if (!page || !Array.isArray(page.items)) {
        throw new Error('Unexpected boards response');
      }
      merged.push(...page.items);
      if (page.nextOffset === null) break;
      offset = page.nextOffset;
    }

    const ids = new Set(merged.map((b) => b.id));
    const favRes = await listFavorites().catch((): { items: FavoriteListItem[] } => ({ items: [] }));
    const favBoardVisible = new Set(
      (favRes.items || [])
        .filter((i): i is Extract<FavoriteListItem, { cardType: 'BOARD' }> => i.cardType === 'BOARD')
        .filter((i) => ids.has(i.targetId))
        .map((i) => i.targetId),
    );
    setBoards(merged);
    setFavoriteBoardIds(favBoardVisible);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        await loadHubBoardsAndFavorites();
      } catch (e: unknown) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : 'Failed to load boards');
        setBoards([]);
        setFavoriteBoardIds(new Set());
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadHubBoardsAndFavorites]);

  const searchedBoards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return boards;
    return boards.filter((b) => {
      const inName = b.name.toLowerCase().includes(q);
      const ws = b.workspace;
      const inWs =
        ws &&
        (`${ws.name} ${ws.slug}`.toLowerCase().includes(q) || ws.slug.toLowerCase().includes(q));
      return inName || inWs;
    });
  }, [boards, searchQuery]);

  const tabCounts = useMemo(() => {
    const byType: Partial<Record<BoardTypeKey, number>> = {};
    for (const b of searchedBoards) {
      const key = b.type as BoardTypeKey;
      byType[key] = (byType[key] ?? 0) + 1;
    }
    return {
      ALL: searchedBoards.length,
      byType,
    };
  }, [searchedBoards]);

  const filtered = useMemo(() => {
    if (tab === 'ALL') return searchedBoards;
    return searchedBoards.filter((b) => b.type === tab);
  }, [searchedBoards, tab]);

  const tabLabel =
    tab === 'ALL' ? 'boards' : `${BOARD_TYPE_CATALOG.find((e) => e.key === tab)?.name ?? tab} boards`;

  const toggleFavoriteBoard = async (boardId: string) => {
    const starred = favoriteBoardIds.has(boardId);
    try {
      if (starred) {
        await deleteFavorite({ targetType: 'BOARD', targetId: boardId });
        setFavoriteBoardIds((prev) => {
          const n = new Set(prev);
          n.delete(boardId);
          return n;
        });
      } else {
        await createFavorite({ targetType: 'BOARD', targetId: boardId });
        setFavoriteBoardIds((prev) => new Set(prev).add(boardId));
      }
    } catch (e) {
      console.error('Favorite toggle failed:', e);
    }
  };

  const cloneBoard = async (boardId: string) => {
    try {
      const token = getToken();
      const base = apiBase();
      const res = await fetch(`${base}/api/boards/${boardId}/clone`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string }).error || `Clone failed (${res.status})`);
      }
      await loadHubBoardsAndFavorites();
    } catch (e) {
      console.error('Clone board failed:', e);
    }
  };

  const confirmArchiveBoard = async () => {
    if (!deleteTarget) return;
    try {
      setDeleteLoading(true);
      const token = getToken();
      const base = apiBase();
      const res = await fetch(`${base}/api/boards/${deleteTarget.id}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string }).error || `Archive failed (${res.status})`);
      }
      try {
        await deleteFavorite({ targetType: 'BOARD', targetId: deleteTarget.id });
      } catch {
        /* ignore if not favorited */
      }
      setFavoriteBoardIds((prev) => {
        const n = new Set(prev);
        n.delete(deleteTarget.id);
        return n;
      });
      setDeleteTarget(null);
      await loadHubBoardsAndFavorites();
    } catch (e) {
      console.error('Archive board failed:', e);
    } finally {
      setDeleteLoading(false);
    }
  };

  const openConfigureBoard = async (boardId: string, boardWorkspaceId: string) => {
    try {
      const token = getToken();
      const base = apiBase();
      const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};
      const [br, sr] = await Promise.all([
        fetch(`${base}/api/boards/${boardId}`, { headers }),
        fetch(`${base}/api/workspaces/${boardWorkspaceId}/workflow-statuses`, { headers }),
      ]);
      if (!br.ok) throw new Error(`Failed to load board (${br.status})`);
      const b = (await br.json()) as SettingsBoard;
      const raw = sr.ok ? await sr.json() : [];
      const statuses: ActivityStatusRow[] = Array.isArray(raw) ? raw : (raw as { statuses?: ActivityStatusRow[] }).statuses || [];
      setSettingsBoard(b);
      setSettingsStatuses(statuses);
    } catch (e) {
      console.error('Open board settings failed:', e);
    }
  };

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={headerStyle}>
        <div style={{ fontSize: 20, fontWeight: 700, color: '#111827' }}>Boards</div>
        <div style={{ fontSize: 13, color: '#667085', marginTop: 4 }}>
          Boards across workspaces you can access — filter by type, star favorites, or use the card menu to configure,
          duplicate, or archive (when permitted).
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ position: 'relative', flex: 1, maxWidth: 520 }}>
              <Search
                size={16}
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#667085' }}
              />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search boards..."
                style={searchInputStyle}
              />
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', minWidth: 0 }}>
            <SegmentedTabs<BoardTypeKey | 'ALL'>
              aria-label="Board types"
              value={tab}
              onChange={setTab}
              items={[
                { value: 'ALL', label: 'All', icon: Filter, count: tabCounts.ALL },
                ...BOARD_TYPE_CATALOG.map((entry) => ({
                  value: entry.key as BoardTypeKey | 'ALL',
                  label: entry.name,
                  icon: entry.icon,
                  count: tabCounts.byType[entry.key] ?? 0,
                })),
              ]}
            />
          </div>
        </div>
      </div>
      <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
        {loading ? (
          <div style={{ padding: 20 }}>Loading boards…</div>
        ) : error ? (
          <div style={{ padding: 20, color: '#B42318', fontSize: 13 }}>{error}</div>
        ) : filtered.length === 0 ? (
          <div style={emptyWrapStyle}>
            <div style={{ fontSize: 15, fontWeight: 600, color: '#111827' }}>No boards match</div>
            <div style={{ fontSize: 13, color: '#667085', marginTop: 8 }}>
              {tab === 'ALL'
                ? 'Try another filter or create a board from a workspace you can manage.'
                : `No ${tabLabel} in your workspaces yet.`}
            </div>
          </div>
        ) : (
          <div style={gridStyle}>
            {filtered.map((b) => {
              const wsId = b.workspaceId;
              return (
                <BoardEntityCard
                  key={b.id}
                  board={b}
                  isFavorited={favoriteBoardIds.has(b.id)}
                  onToggleFavorite={() => toggleFavoriteBoard(b.id)}
                  hubMenu={{
                    onConfigureKanban:
                      b.type === 'KANBAN' && wsId ? () => openConfigureBoard(b.id, wsId) : undefined,
                    onClone: () => cloneBoard(b.id),
                    onDelete: () => setDeleteTarget(b),
                  }}
                  onClick={() =>
                    wsId &&
                    navigate(
                      workspaceBoardNavPath(wsId, b, scrumActiveSprintMap.get(b.id)),
                    )
                  }
                />
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Archive board"
        message={<div>This board will be archived and hidden from the hub. Type the board name to confirm.</div>}
        itemLabel={deleteTarget?.name || ''}
        warningBullets={[]}
        confirmButtonLabel={deleteLoading ? 'Archiving…' : 'Archive board'}
        loading={deleteLoading}
        onCancel={() => {
          if (!deleteLoading) setDeleteTarget(null);
        }}
        onConfirm={confirmArchiveBoard}
      />

      {settingsBoard ? (
        <BoardSettingsModal
          board={settingsBoard}
          workspaceStatuses={settingsStatuses}
          onClose={() => {
            setSettingsBoard(null);
            setSettingsStatuses([]);
          }}
          onBoardUpdated={async () => {
            setSettingsBoard(null);
            setSettingsStatuses([]);
            await loadHubBoardsAndFavorites();
          }}
        />
      ) : null}
    </div>
  );
}

const headerStyle: CSSProperties = {
  padding: 20,
  borderBottom: '1px solid #EAECF0',
  background: 'var(--ng-surface-panel, #fff)',
};

const searchInputStyle: CSSProperties = {
  width: '100%',
  border: '1px solid #D0D5DD',
  borderRadius: 10,
  padding: '10px 12px 10px 36px',
  fontSize: 13,
  outline: 'none',
};

const gridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  gap: 14,
};

const emptyWrapStyle: CSSProperties = {
  padding: 48,
  textAlign: 'center',
  color: '#667085',
  border: '1px dashed #D0D5DD',
  borderRadius: 12,
  background: 'var(--ng-surface-panel, #fff)',
};
