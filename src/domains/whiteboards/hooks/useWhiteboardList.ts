import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createWhiteboard,
  deleteWhiteboard,
  cloneWhiteboard,
  getWhiteboardDetail,
  fetchStarredWhiteboardIds,
  fetchWhiteboardCapabilities,
  listWhiteboards,
  updateWhiteboard,
  starWhiteboard,
  unstarWhiteboard,
  type WhiteboardCapabilities,
  type WhiteboardListItem,
} from '../api/whiteboard-api';

export type WhiteboardFilterTab = 'all' | 'recent' | 'starred';

export function formatRelativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const diffMs = now - then;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks} week${weeks === 1 ? '' : 's'} ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString();
}

export function useWhiteboardList(workspaceId: string | undefined) {
  const [boards, setBoards] = useState<WhiteboardListItem[]>([]);
  const [starredIds, setStarredIds] = useState<Set<string>>(new Set());
  const [caps, setCaps] = useState<WhiteboardCapabilities>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [activeTab, setActiveTab] = useState<WhiteboardFilterTab>('all');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const reload = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    setError(null);
    try {
      const [listRes, stars, capabilities] = await Promise.all([
        listWhiteboards(workspaceId, { q: debouncedSearch || undefined, pageSize: 100 }),
        fetchStarredWhiteboardIds(),
        fetchWhiteboardCapabilities(workspaceId),
      ]);
      setBoards(listRes.items);
      setStarredIds(stars);
      setCaps(capabilities);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load whiteboards');
      setBoards([]);
    } finally {
      setLoading(false);
    }
  }, [workspaceId, debouncedSearch]);

  useEffect(() => {
    void reload();
  }, [reload]);

  type BoardWithStar = WhiteboardListItem & { starred: boolean };

  const filtered = useMemo((): BoardWithStar[] => {
    let items: BoardWithStar[] = boards.map((b) => ({ ...b, starred: starredIds.has(b.id) }));
    if (activeTab === 'starred') items = items.filter((b) => b.starred);
    if (activeTab === 'recent') items = items.slice(0, 4);
    return items;
  }, [boards, starredIds, activeTab]);

  const starredCount = useMemo(
    () => boards.filter((b) => starredIds.has(b.id)).length,
    [boards, starredIds],
  );

  const toggleStar = useCallback(async (id: string) => {
    const isStarred = starredIds.has(id);
    setStarredIds((prev) => {
      const next = new Set(prev);
      if (isStarred) next.delete(id);
      else next.add(id);
      return next;
    });
    try {
      if (isStarred) await unstarWhiteboard(id);
      else await starWhiteboard(id);
    } catch {
      setStarredIds((prev) => {
        const next = new Set(prev);
        if (isStarred) next.add(id);
        else next.delete(id);
        return next;
      });
      throw new Error('Failed to update favorite');
    }
  }, [starredIds]);

  const create = useCallback(async (title: string) => {
    if (!workspaceId) throw new Error('No workspace');
    const board = await createWhiteboard(workspaceId, { title: title.trim() });
    await reload();
    return board;
  }, [workspaceId, reload]);

  const remove = useCallback(async (id: string) => {
    if (!workspaceId) return;
    await deleteWhiteboard(workspaceId, id);
    await reload();
  }, [workspaceId, reload]);

  const rename = useCallback(async (id: string, title: string) => {
    if (!workspaceId) throw new Error('No workspace');
    const trimmed = title.trim();
    if (!trimmed) throw new Error('Name is required');
    const detail = await getWhiteboardDetail(workspaceId, id);
    await updateWhiteboard(workspaceId, id, {
      title: trimmed,
      description: detail.description,
      documentJson: detail.documentJson,
      lastKnownVersionNumber: detail.versionNumber,
    });
    await reload();
  }, [workspaceId, reload]);

  const clone = useCallback(async (id: string) => {
    if (!workspaceId) throw new Error('No workspace');
    const board = await cloneWhiteboard(workspaceId, id);
    await reload();
    return board;
  }, [workspaceId, reload]);

  return {
    boards: filtered,
    loading,
    error,
    caps,
    search,
    setSearch,
    activeTab,
    setActiveTab,
    starredCount,
    reload,
    toggleStar,
    create,
    remove,
    rename,
    clone,
  };
}
