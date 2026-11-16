/** NG-774-P2 — never conflate editor seq / IDB / draftVersion / published / fence. */

export type WikiDraftSaveStatus =
  | 'idle'
  | 'dirty'
  | 'saving-local'
  | 'saved-local'
  | 'saving-server'
  | 'saved-server'
  | 'offline'
  | 'not-synced'
  | 'error';

export function newWikiEditSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sess-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getWikiEditorUserId(): string | null {
  try {
    const raw = sessionStorage.getItem('currentUser');
    if (!raw) return null;
    const user = JSON.parse(raw) as { id?: string; userId?: string };
    return user.id || user.userId || null;
  } catch {
    return null;
  }
}

export function buildWikiDraftIdbKey(parts: {
  workspaceId: string;
  pageId: string;
  userId: string;
  sessionId: string;
}): string {
  return `${parts.workspaceId}/${parts.pageId}/${parts.userId}/${parts.sessionId}`;
}
