import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import ArchivedElementRestrictedView from '../../../shared/components/ArchivedElementRestrictedView';
import {
  getWhiteboard,
  isWhiteboardRestrictedAccess,
  type WhiteboardRestrictedAccess,
  type WhiteboardViewport,
} from '../api/whiteboard-api';
import WhiteboardDocumentCanvas from './WhiteboardDocumentCanvas';
import { documentToElements, type WBElement } from '../lib/whiteboard-document-adapter';
import { DEFAULT_VIEWPORT, fitElementsToScreen, zoomAtPoint } from '../lib/whiteboard-viewport';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';

export default function MobileWhiteboardViewer() {
  const { workspaceId, whiteboardId } = useWorkspaceRouteIds();
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const [title, setTitle] = useState('Whiteboard');
  const [elements, setElements] = useState<WBElement[]>([]);
  const [viewport, setViewport] = useState<WhiteboardViewport>(DEFAULT_VIEWPORT);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [restricted, setRestricted] = useState<WhiteboardRestrictedAccess | null>(null);
  const pointers = useRef<Map<number, { x: number; y: number }>>(new Map());
  const panStart = useRef<{ px: number; py: number; vpX: number; vpY: number } | null>(null);
  const pinchStart = useRef<{ dist: number; viewport: WhiteboardViewport } | null>(null);

  const fit = useCallback((nextElements: WBElement[]) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setViewport(fitElementsToScreen(nextElements, rect.width, rect.height));
  }, []);

  useEffect(() => {
    if (!workspaceId || !whiteboardId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    void getWhiteboard(workspaceId, whiteboardId)
      .then((detail) => {
        if (cancelled) return;
        if (isWhiteboardRestrictedAccess(detail)) {
          setRestricted(detail);
          return;
        }
        const applied = documentToElements(detail.documentJson);
        setTitle(detail.title);
        setElements(applied.elements);
        requestAnimationFrame(() => fit(applied.elements));
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load whiteboard');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [workspaceId, whiteboardId, fit]);

  useEffect(() => {
    const onResize = () => fit(elements);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [elements, fit]);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) {
      panStart.current = { px: e.clientX, py: e.clientY, vpX: viewport.x, vpY: viewport.y };
      pinchStart.current = null;
    } else if (pointers.current.size === 2) {
      const pts = Array.from(pointers.current.values());
      pinchStart.current = {
        dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
        viewport,
      };
      panStart.current = null;
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1 && panStart.current) {
      const dx = e.clientX - panStart.current.px;
      const dy = e.clientY - panStart.current.py;
      setViewport((current) => ({ ...current, x: panStart.current!.vpX + dx, y: panStart.current!.vpY + dy }));
    } else if (pointers.current.size === 2 && pinchStart.current && containerRef.current) {
      const pts = Array.from(pointers.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const rect = containerRef.current.getBoundingClientRect();
      const mx = (pts[0].x + pts[1].x) / 2 - rect.left;
      const my = (pts[0].y + pts[1].y) / 2 - rect.top;
      const factor = dist / (pinchStart.current.dist || 1);
      setViewport(zoomAtPoint(pinchStart.current.viewport, mx, my, factor));
    }
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchStart.current = null;
    if (pointers.current.size === 0) panStart.current = null;
  };

  const zoomBy = (factor: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setViewport((current) => zoomAtPoint(current, rect.width / 2, rect.height / 2, factor));
  };

  if (restricted) {
    return (
      <ArchivedElementRestrictedView
        kind="whiteboard"
        elementLabel={restricted.title}
        workspaceId={restricted.workspaceId}
        archivedAt={restricted.archivedAt}
        archivedBy={restricted.archivedBy}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, background: '#FFFFFF' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderBottom: '1px solid #EAECF0', flexShrink: 0 }}>
        <button type="button" aria-label="Back" onClick={() => navigate(-1)} style={iconBtn}>
          <ChevronLeft size={20} />
        </button>
        <h1 style={{ flex: 1, margin: 0, fontSize: 16, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</h1>
        <span style={{ fontSize: 12, color: '#667085' }}>View only</span>
      </header>
      <div
        ref={containerRef}
        style={{
          flex: 1,
          minHeight: 0,
          overflow: 'hidden',
          touchAction: 'none',
          position: 'relative',
          backgroundColor: '#fafafa',
          backgroundImage: 'radial-gradient(circle, #d1d5db 1px, transparent 1px)',
          backgroundSize: `${20 * viewport.zoom}px ${20 * viewport.zoom}px`,
          backgroundPosition: `${viewport.x % (20 * viewport.zoom)}px ${viewport.y % (20 * viewport.zoom)}px`,
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {loading ? <p style={{ padding: 16, color: '#667085' }}>Loading whiteboard…</p> : null}
        {error ? <p style={{ padding: 16, color: '#B42318' }}>{error}</p> : null}
        <div style={{
          position: 'absolute',
          transformOrigin: '0 0',
          transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
          width: 4000,
          height: 4000,
        }}>
          <WhiteboardDocumentCanvas
            elements={elements}
            workspaceId={workspaceId}
            whiteboardId={whiteboardId}
            selectedId={null}
            editingTextId={null}
            connectorFrom={null}
            tool="hand"
            cursor="grab"
            readOnly
          />
        </div>
      </div>
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 8,
        padding: '10px 12px calc(10px + env(safe-area-inset-bottom))',
        borderTop: '1px solid #EAECF0',
        flexShrink: 0,
      }}>
        <button type="button" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.2)} style={iconBtn}><ZoomOut size={16} /></button>
        <span style={{ width: 48, textAlign: 'center', fontSize: 12, color: '#667085' }}>{Math.round(viewport.zoom * 100)}%</span>
        <button type="button" aria-label="Zoom in" onClick={() => zoomBy(1.2)} style={iconBtn}><ZoomIn size={16} /></button>
        <button type="button" onClick={() => fit(elements)} style={{ ...iconBtn, width: 'auto', padding: '0 10px', gap: 6 }}>
          <Maximize2 size={14} /> Fit
        </button>
      </div>
    </div>
  );
}

const iconBtn: CSSProperties = {
  height: 36,
  minWidth: 36,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 8,
  border: '1px solid #EAECF0',
  background: '#FFFFFF',
  color: '#344054',
  cursor: 'pointer',
};
