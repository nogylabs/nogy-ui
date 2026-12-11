import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { getToken } from '../../../shared/lib/auth';
import { getApiBase } from '../api/whiteboard-api';
import type { WhiteboardEdge, WhiteboardNode } from '../api/whiteboard-api';
import type { WBElement } from '../lib/whiteboard-document-adapter';

export type WhiteboardPresenceUser = {
  userId: string;
  displayName: string;
  avatarUrl?: string | null;
  initials: string;
};

type WhiteboardServerEvent =
  | { type: 'presence.snapshot'; users: WhiteboardPresenceUser[] }
  | { type: 'presence.join'; user: WhiteboardPresenceUser }
  | { type: 'presence.leave'; userId: string }
  | { type: 'element.create'; node: WhiteboardNode }
  | { type: 'element.update'; node: WhiteboardNode }
  | { type: 'element.delete'; id: string; kind: 'node' | 'edge' }
  | { type: 'edge.create'; edge: WhiteboardEdge }
  | { type: 'edge.update'; edge: WhiteboardEdge }
  | { type: 'error'; message: string };

type UseWhiteboardSocketArgs = {
  workspaceId: string | undefined;
  whiteboardId: string | undefined;
  enabled: boolean;
  canEdit: boolean;
  onRemoteElementsChange: (updater: (prev: WBElement[]) => WBElement[]) => void;
  onReconnect?: () => void;
  isDirtyRef?: MutableRefObject<boolean>;
};

function buildWsUrl(workspaceId: string, whiteboardId: string): string {
  // Empty API base = same-origin (single-host path routing): use the page origin,
  // because WebSocket needs an absolute ws:// or wss:// URL.
  const apiBase = getApiBase() || window.location.origin;
  const wsBase = apiBase.replace(/^http/, 'ws');
  const token = getToken() || '';
  return `${wsBase}/api/workspaces/${workspaceId}/whiteboards/${whiteboardId}/live?token=${encodeURIComponent(token)}`;
}

function nodeToElement(node: WhiteboardNode): WBElement {
  return {
    id: node.id,
    type: node.type,
    x: node.x,
    y: node.y,
    width: node.width,
    height: node.height,
    content: node.content,
    color: node.color,
    borderColor: node.borderColor,
    textColor: node.textColor,
    fontSize: node.fontSize,
    textAlign: node.textAlign,
    locked: node.locked,
    fileId: node.fileId,
  };
}

function edgeToConnector(edge: WhiteboardEdge): WBElement {
  return {
    id: edge.id,
    type: 'connector',
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    fromId: edge.fromId,
    toId: edge.toId,
    borderColor: edge.borderColor,
    fromAnchor: edge.fromAnchor,
    toAnchor: edge.toAnchor,
  };
}

export function useWhiteboardSocket({
  workspaceId,
  whiteboardId,
  enabled,
  canEdit,
  onRemoteElementsChange,
  onReconnect,
  isDirtyRef,
}: UseWhiteboardSocketArgs) {
  const [presence, setPresence] = useState<WhiteboardPresenceUser[]>([]);
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const pauseRemoteRef = useRef(false);
  const onRemoteRef = useRef(onRemoteElementsChange);
  const onReconnectRef = useRef(onReconnect);

  useEffect(() => {
    onRemoteRef.current = onRemoteElementsChange;
  }, [onRemoteElementsChange]);

  useEffect(() => {
    onReconnectRef.current = onReconnect;
  }, [onReconnect]);

  const applyServerEvent = useCallback((event: WhiteboardServerEvent) => {
    if (pauseRemoteRef.current) return;

    if (event.type === 'presence.snapshot') {
      setPresence(event.users);
      return;
    }
    if (event.type === 'presence.join') {
      setPresence((prev) => (prev.some((u) => u.userId === event.user.userId) ? prev : [...prev, event.user]));
      return;
    }
    if (event.type === 'presence.leave') {
      setPresence((prev) => prev.filter((u) => u.userId !== event.userId));
      return;
    }

    if (event.type === 'element.create') {
      const el = nodeToElement(event.node);
      onRemoteRef.current((prev) => (prev.some((x) => x.id === el.id) ? prev : [...prev, el]));
      return;
    }
    if (event.type === 'element.update') {
      const el = nodeToElement(event.node);
      onRemoteRef.current((prev) => prev.map((x) => (x.id === el.id ? { ...x, ...el } : x)));
      return;
    }
    if (event.type === 'element.delete') {
      const id = event.id;
      onRemoteRef.current((prev) =>
        prev.filter((el) => el.id !== id && el.fromId !== id && el.toId !== id),
      );
      return;
    }
    if (event.type === 'edge.create') {
      const el = edgeToConnector(event.edge);
      onRemoteRef.current((prev) => (prev.some((x) => x.id === el.id) ? prev : [...prev, el]));
      return;
    }
    if (event.type === 'edge.update') {
      const el = edgeToConnector(event.edge);
      onRemoteRef.current((prev) => prev.map((x) => (x.id === el.id ? { ...x, ...el } : x)));
    }
  }, []);

  const connect = useCallback(() => {
    if (!workspaceId || !whiteboardId || !enabled) return;

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    setReconnecting(true);
    const ws = new WebSocket(buildWsUrl(workspaceId, whiteboardId));
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setReconnecting(false);
      ws.send(JSON.stringify({ type: 'presence.join' }));
      if (!isDirtyRef?.current) {
        onReconnectRef.current?.();
      }
    };

    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data as string) as WhiteboardServerEvent;
        if (data?.type) applyServerEvent(data);
      } catch {
        /* ignore */
      }
    };

    ws.onclose = () => {
      setConnected(false);
      setPresence([]);
      wsRef.current = null;
      if (enabled) {
        setReconnecting(true);
        window.setTimeout(() => connect(), 2000);
      }
    };

    ws.onerror = () => {
      ws.close();
    };
  }, [workspaceId, whiteboardId, enabled, applyServerEvent]);

  useEffect(() => {
    if (!enabled) {
      wsRef.current?.close();
      wsRef.current = null;
      setConnected(false);
      setPresence([]);
      return;
    }
    connect();
    return () => {
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [enabled, connect]);

  const send = useCallback((event: Record<string, unknown>) => {
    if (!canEdit || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify(event));
  }, [canEdit]);

  const broadcastNodeCreate = useCallback((node: WhiteboardNode) => {
    send({ type: 'element.create', node });
  }, [send]);

  const broadcastNodeUpdate = useCallback((node: WhiteboardNode) => {
    send({ type: 'element.update', node });
  }, [send]);

  const broadcastDelete = useCallback((id: string, kind: 'node' | 'edge') => {
    send({ type: 'element.delete', id, kind });
  }, [send]);

  const broadcastEdgeCreate = useCallback((edge: WhiteboardEdge) => {
    send({ type: 'edge.create', edge });
  }, [send]);

  const broadcastEdgeUpdate = useCallback((edge: WhiteboardEdge) => {
    send({ type: 'edge.update', edge });
  }, [send]);

  const setPauseRemote = useCallback((pause: boolean) => {
    pauseRemoteRef.current = pause;
  }, []);

  return {
    presence,
    connected,
    reconnecting,
    broadcastNodeCreate,
    broadcastNodeUpdate,
    broadcastDelete,
    broadcastEdgeCreate,
    broadcastEdgeUpdate,
    setPauseRemote,
  };
}
