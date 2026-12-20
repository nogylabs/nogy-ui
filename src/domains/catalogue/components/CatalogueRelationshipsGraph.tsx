import { Boxes, CloudCog, Package, Search, UsersRound, X, ZoomIn, ZoomOut } from 'lucide-react';
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import ActionButton from '../../../shared/components/ActionButton';
import OrganisationTypeIcon from '../../../shared/components/organisation/OrganisationTypeIcon';
import type { CatalogueKind } from '../api/catalogue.api';

type GraphKind = CatalogueKind | 'organisation';

type GraphNode = {
  id: string;
  type: GraphKind;
  name: string;
  description?: string;
  ownerUserId?: string | null;
};

type GraphEdge = { from: string; to: string };
type Point = { x: number; y: number };

type Props = {
  onOpenEntity: (kind: GraphKind, id: string) => void;
};

function apiBase(): string {
  return ((window as any)._env_?.REACT_APP_API_BASE_URL as string) || '';
}

const ICON: Record<GraphKind, typeof Package> = {
  product: Package,
  service: CloudCog,
  component: Boxes,
  organisation: UsersRound,
};

const CANVAS_MIN_HEIGHT = 520;
/** Matches the page's bottom padding so the canvas ends where the page does. */
const CANVAS_BOTTOM_GAP = 40;

const COLOR: Record<GraphKind, { bg: string; fg: string }> = {
  product: { bg: '#eff6ff', fg: '#1d4ed8' },
  service: { bg: '#ecfdf5', fg: '#047857' },
  component: { bg: '#f5f3ff', fg: '#6d28d9' },
  organisation: { bg: '#fff7ed', fg: '#c2410c' },
};

export default function CatalogueRelationshipsGraph({ onOpenEntity }: Props) {
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [edges, setEdges] = useState<GraphEdge[]>([]);
  const [caps, setCaps] = useState({ default: 60, search: 100 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [zoom, setZoom] = useState(0.85);
  const [offset, setOffset] = useState({ x: 30, y: 30 });
  const [visibleTypes, setVisibleTypes] = useState<Record<GraphKind, boolean>>({
    product: true,
    service: true,
    component: true,
    organisation: true,
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [graphSearch, setGraphSearch] = useState('');
  /** Session-only node offsets (not persisted). */
  const [positionOverrides, setPositionOverrides] = useState<Record<string, Point>>({});

  const canvasRef = useRef<HTMLDivElement>(null);
  const panRef = useRef<{ x: number; y: number; startX: number; startY: number } | null>(null);
  const dragRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const [canvasHeight, setCanvasHeight] = useState(CANVAS_MIN_HEIGHT);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch(`${apiBase()}/api/catalogue/relationships/graph`, { credentials: 'include' });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error((data as any)?.error || 'Failed to load graph');
        if (cancelled) return;
        setNodes((data as any).nodes || []);
        setEdges((data as any).edges || []);
        if ((data as any).meta?.caps) setCaps((data as any).meta.caps);
        setPositionOverrides({});
      } catch (e: unknown) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load graph');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Non-passive wheel so preventDefault works (React onWheel is often passive).
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.08 : 0.92;
      setZoom((value) => Math.min(1.6, Math.max(0.45, value * factor)));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [loading, error]);

  useLayoutEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const fit = () => {
      const top = el.getBoundingClientRect().top;
      setCanvasHeight(Math.max(CANVAS_MIN_HEIGHT, Math.floor(window.innerHeight - top - CANVAS_BOTTOM_GAP)));
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [loading, error]);

  const normalizedSearch = graphSearch.trim().toLowerCase();
  const matchingIds = useMemo(
    () =>
      new Set(
        normalizedSearch
          ? nodes.filter((n) => n.name.toLowerCase().includes(normalizedSearch)).map((n) => n.id)
          : nodes.map((n) => n.id),
      ),
    [nodes, normalizedSearch],
  );

  const relatedContextIds = useMemo(() => {
    if (!normalizedSearch) return new Set<string>();
    const related = new Set<string>();
    edges.forEach((edge) => {
      if (matchingIds.has(edge.from) && !matchingIds.has(edge.to)) related.add(edge.to);
      if (matchingIds.has(edge.to) && !matchingIds.has(edge.from)) related.add(edge.from);
    });
    return related;
  }, [edges, matchingIds, normalizedSearch]);

  const displayedIds = useMemo(() => {
    if (!normalizedSearch) return new Set(nodes.map((n) => n.id));
    return new Set([...matchingIds, ...relatedContextIds]);
  }, [nodes, matchingIds, relatedContextIds, normalizedSearch]);

  const graphCandidates = useMemo(
    () => nodes.filter((n) => displayedIds.has(n.id) && visibleTypes[n.type]),
    [nodes, displayedIds, visibleTypes],
  );
  const graphNodeLimit = normalizedSearch ? caps.search : caps.default;
  const isGraphCapped = graphCandidates.length > graphNodeLimit;

  const layoutNodes = useMemo(() => {
    const columns: Record<GraphKind, { x: number; y: number }> = {
      organisation: { x: 70, y: 65 },
      product: { x: 320, y: 65 },
      service: { x: 620, y: 65 },
      component: { x: 920, y: 45 },
    };
    const spacing: Record<GraphKind, number> = { organisation: 100, product: 100, service: 100, component: 78 };
    const counters: Record<GraphKind, number> = { organisation: 0, product: 0, service: 0, component: 0 };
    return graphCandidates.slice(0, graphNodeLimit).map((entity) => {
      const index = counters[entity.type]++;
      const base = {
        x: columns[entity.type].x,
        y: columns[entity.type].y + index * spacing[entity.type],
      };
      const override = positionOverrides[entity.id];
      return {
        entity,
        x: override?.x ?? base.x,
        y: override?.y ?? base.y,
      };
    });
  }, [graphCandidates, graphNodeLimit, positionOverrides]);

  const nodeMap = useMemo(() => new Map(layoutNodes.map((n) => [n.entity.id, n])), [layoutNodes]);

  const beginPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    // Pointer capture would retarget the click away from nodes and in-canvas controls.
    if ((event.target as HTMLElement).closest('[data-graph-node],[data-graph-control]')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    panRef.current = { x: offset.x, y: offset.y, startX: event.clientX, startY: event.clientY };
  };

  const movePan = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current) {
      const drag = dragRef.current;
      const z = zoomRef.current || 1;
      const dx = (event.clientX - drag.startClientX) / z;
      const dy = (event.clientY - drag.startClientY) / z;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) drag.moved = true;
      setPositionOverrides((prev) => ({
        ...prev,
        [drag.id]: { x: drag.originX + dx, y: drag.originY + dy },
      }));
      return;
    }
    if (!panRef.current) return;
    setOffset({
      x: panRef.current.x + event.clientX - panRef.current.startX,
      y: panRef.current.y + event.clientY - panRef.current.startY,
    });
  };

  const endPointer = () => {
    const drag = dragRef.current;
    if (drag && !drag.moved) {
      const entity = nodes.find((n) => n.id === drag.id);
      if (entity) {
        setSelectedId(entity.id);
        onOpenEntity(entity.type, entity.id);
      }
    }
    dragRef.current = null;
    panRef.current = null;
  };

  const beginNodeDrag = (
    event: ReactPointerEvent<HTMLButtonElement>,
    entity: GraphNode,
    x: number,
    y: number,
  ) => {
    event.stopPropagation();
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      id: entity.id,
      startClientX: event.clientX,
      startClientY: event.clientY,
      originX: x,
      originY: y,
      moved: false,
    };
    setSelectedId(entity.id);
  };

  if (loading) return <div style={{ padding: 24, color: '#64748b' }}>Loading relationships…</div>;
  if (error) return <div style={{ padding: 24, color: '#b91c1c' }}>{error}</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 560 }} data-testid="catalogue-relationships-graph">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>Catalogue relationships</h2>
          <p style={{ margin: '4px 0 0', fontSize: 12, color: '#64748b' }}>
            Search to focus the graph, then pan, zoom, or drag nodes to rearrange (positions are session-only).
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {(['organisation', 'product', 'service', 'component'] as GraphKind[]).map((type) => {
            const Icon = ICON[type];
            const on = visibleTypes[type];
            return (
              <button
                key={type}
                type="button"
                onClick={() => setVisibleTypes((c) => ({ ...c, [type]: !c[type] }))}
                style={{
                  ...typeToggleStyle,
                  opacity: on ? 1 : 0.55,
                  borderColor: on ? '#cbd5e1' : 'transparent',
                  background: on ? '#fff' : '#f1f5f9',
                }}
              >
                {type === 'organisation' ? <OrganisationTypeIcon size={12} box={18} /> : <Icon size={14} />}
                {type === 'organisation' ? 'Organisations' : type === 'product' ? 'Products' : type === 'service' ? 'Services' : 'Components'}
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <div style={searchWrap}>
          <Search size={16} color="#94a3b8" />
          <input
            value={graphSearch}
            onChange={(e) => {
              setGraphSearch(e.target.value);
              setSelectedId(null);
              setOffset({ x: 30, y: 30 });
            }}
            placeholder="Find any organisation, product, service or component…"
            style={searchInput}
          />
          {graphSearch ? (
            <button type="button" aria-label="Clear graph search" style={clearBtn} onClick={() => setGraphSearch('')}>
              <X size={14} />
            </button>
          ) : null}
        </div>
        {normalizedSearch ? (
          <div style={{ fontSize: 12, color: '#64748b' }}>
            <span style={matchBadge}>{matchingIds.size} matches</span>
            <span style={{ marginLeft: 8 }}>{relatedContextIds.size} directly related</span>
          </div>
        ) : null}
        {isGraphCapped ? (
          <div style={{ fontSize: 12, color: '#b45309' }}>
            Showing {graphNodeLimit} of {graphCandidates.length} — refine search to explore the rest.
          </div>
        ) : null}
      </div>

      <div
        ref={canvasRef}
        style={{
          ...canvasStyle,
          height: canvasHeight,
          backgroundSize: `${20 * zoom}px ${20 * zoom}px`,
          backgroundPosition: `${offset.x}px ${offset.y}px`,
          cursor: dragRef.current ? 'grabbing' : panRef.current ? 'grabbing' : 'grab',
        }}
        onPointerDown={beginPan}
        onPointerMove={movePan}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
      >
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: 1080,
            height: Math.max(720, layoutNodes.reduce((m, n) => Math.max(m, n.y + 80), 720)),
            transformOrigin: 'top left',
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
          }}
        >
          <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}>
            {edges.map((edge) => {
              const from = nodeMap.get(edge.from);
              const to = nodeMap.get(edge.to);
              if (!from || !to) return null;
              const x1 = from.x + 110;
              const y1 = from.y + 29;
              const x2 = to.x + 110;
              const y2 = to.y + 29;
              const mid = (x1 + x2) / 2;
              const selected = selectedId && (edge.from === selectedId || edge.to === selectedId);
              return (
                <path
                  key={`${edge.from}-${edge.to}`}
                  d={`M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`}
                  fill="none"
                  stroke={selected ? '#16a34a' : normalizedSearch ? '#aeb7b1' : '#c6cbd1'}
                  strokeWidth={selected ? 2.5 : normalizedSearch ? 1.5 : 1.25}
                  strokeDasharray={
                    normalizedSearch && (!matchingIds.has(edge.from) || !matchingIds.has(edge.to))
                      ? '4 4'
                      : undefined
                  }
                  opacity={
                    selectedId && edge.from !== selectedId && edge.to !== selectedId
                      ? 0.2
                      : normalizedSearch
                        ? 0.75
                        : 1
                  }
                />
              );
            })}
          </svg>

          {layoutNodes.map(({ entity, x, y }) => {
            const Icon = ICON[entity.type];
            const selected = selectedId === entity.id;
            const isMatch = matchingIds.has(entity.id);
            const isContext = Boolean(normalizedSearch && !isMatch);
            const colors = COLOR[entity.type];
            return (
              <button
                key={entity.id}
                type="button"
                data-graph-node
                onPointerDown={(e) => beginNodeDrag(e, entity, x, y)}
                style={{
                  ...nodeBtn,
                  left: x,
                  top: y,
                  cursor: 'grab',
                  borderStyle: isContext ? 'dashed' : 'solid',
                  borderColor: selected ? '#22c55e' : isMatch && normalizedSearch ? '#86efac' : '#e2e8f0',
                  opacity: isContext ? 0.72 : 1,
                  boxShadow: selected ? '0 0 0 3px rgba(34,197,94,0.18)' : '0 1px 2px rgba(15,23,42,0.06)',
                  touchAction: 'none',
                }}
              >
                <span
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    background: colors.bg,
                    color: colors.fg,
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Icon size={16} />
                </span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span
                    style={{
                      display: 'block',
                      fontSize: 12,
                      fontWeight: 650,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {entity.name}
                  </span>
                  <span style={{ display: 'flex', gap: 6, fontSize: 10, color: '#858591', marginTop: 2 }}>
                    {isContext ? <span style={relatedChip}>Related</span> : null}
                    <span style={{ textTransform: 'capitalize' }}>{entity.type}</span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {normalizedSearch && matchingIds.size === 0 ? (
          <div style={emptyOverlay} data-graph-control>
            <div style={{ textAlign: 'center', maxWidth: 320 }}>
              <h3 style={{ margin: 0, fontSize: 14 }}>No catalogue entities match “{graphSearch}”</h3>
              <p style={{ margin: '6px 0 12px', fontSize: 12, color: '#64748b' }}>
                Search by a product, service or component name.
              </p>
              <ActionButton text="Clear search" color="gray" onClick={() => setGraphSearch('')} />
            </div>
          </div>
        ) : null}

        <div style={zoomControls} data-graph-control>
          <button
            type="button"
            aria-label="Zoom out"
            style={zoomBtn}
            onClick={() => setZoom((v) => Math.max(0.45, v / 1.15))}
          >
            <ZoomOut size={16} />
          </button>
          <span style={{ width: 44, textAlign: 'center', fontSize: 12, color: '#64748b' }}>
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            aria-label="Zoom in"
            style={zoomBtn}
            onClick={() => setZoom((v) => Math.min(1.6, v * 1.15))}
          >
            <ZoomIn size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

const typeToggleStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  height: 32,
  padding: '0 10px',
  borderRadius: 8,
  border: '1px solid #e2e8f0',
  background: '#fff',
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
};

const searchWrap: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  border: '1px solid #e2e8f0',
  borderRadius: 10,
  padding: '8px 10px',
  minWidth: 260,
  flex: 1,
  maxWidth: 420,
  background: '#fff',
  position: 'relative',
};

const searchInput: CSSProperties = {
  border: 'none',
  outline: 'none',
  flex: 1,
  fontSize: 14,
  background: 'transparent',
  fontFamily: 'inherit',
};

const clearBtn: CSSProperties = {
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  display: 'grid',
  placeItems: 'center',
  padding: 4,
};

const matchBadge: CSSProperties = {
  display: 'inline-block',
  borderRadius: 999,
  border: '1px solid #bbf7d0',
  background: '#ecfdf5',
  color: '#047857',
  padding: '2px 8px',
  fontWeight: 600,
};

const canvasStyle: CSSProperties = {
  position: 'relative',
  minHeight: CANVAS_MIN_HEIGHT,
  flex: 'none',
  overflow: 'hidden',
  borderRadius: 12,
  border: '1px solid #e2e8f0',
  backgroundColor: '#fafafa',
  backgroundImage: 'radial-gradient(circle, rgba(113,113,130,.25) 1px, transparent 1px)',
  userSelect: 'none',
};

const nodeBtn: CSSProperties = {
  position: 'absolute',
  display: 'flex',
  alignItems: 'center',
  gap: 12,
  height: 58,
  width: 220,
  borderRadius: 10,
  borderWidth: 1,
  padding: '0 12px',
  background: '#fff',
  textAlign: 'left',
};

const relatedChip: CSSProperties = {
  borderRadius: 4,
  background: 'rgba(0,0,0,0.05)',
  padding: '1px 4px',
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: 0.3,
  color: '#717182',
};

const emptyOverlay: CSSProperties = {
  position: 'absolute',
  inset: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: 'rgba(250,250,250,0.92)',
};

const zoomControls: CSSProperties = {
  position: 'absolute',
  bottom: 12,
  right: 12,
  display: 'flex',
  alignItems: 'center',
  gap: 4,
  borderRadius: 10,
  border: '1px solid #e2e8f0',
  background: '#fff',
  padding: 4,
  boxShadow: '0 1px 3px rgba(15,23,42,0.08)',
};

const zoomBtn: CSSProperties = {
  width: 32,
  height: 32,
  border: 'none',
  background: 'transparent',
  borderRadius: 8,
  cursor: 'pointer',
  display: 'grid',
  placeItems: 'center',
};
