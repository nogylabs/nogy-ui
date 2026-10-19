import { useLayoutEffect, useRef, useState } from 'react';
import type { PlanBlockEdgeApi } from '../model/planApi.types';

const ELBOW_OFFSET = 24;
const EXIT_OFFSET = 16;
const APPROACH_OFFSET = 24;
const ROW_GAP_OFFSET = 12;
const RADIUS = 12;
const ARROW_LENGTH = 8;
const ARROW_HALF_HEIGHT = 4;

export type PlanDependencyBarMeta = {
  rowIndex: number;
  dims: { leftPct: number; widthPct: number } | null;
};

export type PlanDependencyPreview = {
  sourceActivityId: string;
  pointerX: number;
  pointerY: number;
  valid: boolean;
} | null;

type DependencyPath = {
  key: string;
  edge: PlanBlockEdgeApi | null;
  d: string;
  arrow: string;
  warning?: boolean;
  preview?: 'valid' | 'invalid';
};

type Props = {
  edges: PlanBlockEdgeApi[];
  visibleRowMeta: Map<string, PlanDependencyBarMeta>;
  warningEdgeKeys?: Set<string>;
  height: number;
  rowWidth: number;
  timelineWidth: number;
  preview?: PlanDependencyPreview;
  onEdgeClick?: (edge: PlanBlockEdgeApi, point: { x: number; y: number }) => void;
};

type BarRect = {
  left: number;
  right: number;
  top: number;
  bottom: number;
  centerY: number;
};

function findBarElement(container: HTMLElement, activityId: string): HTMLElement | null {
  return (
    Array.from(container.querySelectorAll<HTMLElement>('[data-plan-bar-id]')).find(
      (element) => element.dataset.planBarId === activityId
    ) || null
  );
}

function barRectInOverlay(overlay: SVGSVGElement, container: HTMLElement, activityId: string): BarRect | null {
  const bar = findBarElement(container, activityId);
  if (!bar) return null;
  const overlayRect = overlay.getBoundingClientRect();
  const barRect = bar.getBoundingClientRect();
  const top = barRect.top - overlayRect.top;
  const bottom = barRect.bottom - overlayRect.top;
  return {
    left: barRect.left - overlayRect.left,
    right: barRect.right - overlayRect.left,
    top,
    bottom,
    centerY: top + barRect.height / 2,
  };
}

function roundedOrthogonalPath(points: Array<{ x: number; y: number }>): string {
  if (points.length < 2) return '';
  let d = `M ${points[0]!.x} ${points[0]!.y}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1]!;
    const current = points[i]!;
    const next = points[i + 1];
    if (!next) {
      d += ` L ${current.x} ${current.y}`;
      continue;
    }

    const inDx = Math.sign(current.x - prev.x);
    const inDy = Math.sign(current.y - prev.y);
    const outDx = Math.sign(next.x - current.x);
    const outDy = Math.sign(next.y - current.y);
    const before = {
      x: current.x - inDx * Math.min(RADIUS, Math.abs(current.x - prev.x) / 2),
      y: current.y - inDy * Math.min(RADIUS, Math.abs(current.y - prev.y) / 2),
    };
    const after = {
      x: current.x + outDx * Math.min(RADIUS, Math.abs(next.x - current.x) / 2),
      y: current.y + outDy * Math.min(RADIUS, Math.abs(next.y - current.y) / 2),
    };
    d += ` L ${before.x} ${before.y} Q ${current.x} ${current.y} ${after.x} ${after.y}`;
  }
  return d;
}

function arrowPolygon(targetX: number, targetY: number): string {
  return `${targetX},${targetY} ${targetX - ARROW_LENGTH},${targetY - ARROW_HALF_HEIGHT} ${targetX - ARROW_LENGTH},${targetY + ARROW_HALF_HEIGHT}`;
}

function buildDependencyPath(
  key: string,
  edge: PlanBlockEdgeApi | null,
  source: BarRect,
  target: Pick<BarRect, 'left' | 'right' | 'centerY'>,
  warning: boolean,
  preview?: 'valid' | 'invalid'
): DependencyPath {
  const sourceX = source.right;
  const sourceY = source.centerY;
  const targetX = target.left;
  const targetY = target.centerY;
  const pathTargetX = targetX - ARROW_LENGTH;
  const sameRow = Math.abs(sourceY - targetY) < 1;
  const overlaps = target.left <= source.right;

  let points: Array<{ x: number; y: number }>;
  if (sameRow && overlaps) {
    const loopY = Math.max(ROW_GAP_OFFSET, source.top - ROW_GAP_OFFSET);
    const elbowX = Math.max(source.right, target.right) + ELBOW_OFFSET;
    points = [
      { x: sourceX, y: sourceY },
      { x: elbowX, y: sourceY },
      { x: elbowX, y: loopY },
      { x: pathTargetX - ELBOW_OFFSET, y: loopY },
      { x: pathTargetX - ELBOW_OFFSET, y: targetY },
      { x: pathTargetX, y: targetY },
    ];
  } else if (overlaps) {
    const midY = (sourceY + targetY) / 2;
    const sourceCurveX = sourceX + EXIT_OFFSET;
    const targetApproachX = targetX - APPROACH_OFFSET;
    const d = [
      `M ${sourceX} ${sourceY}`,
      `C ${sourceCurveX} ${sourceY} ${sourceCurveX} ${midY} ${sourceX} ${midY}`,
      `L ${targetApproachX} ${midY}`,
      `C ${targetApproachX - EXIT_OFFSET} ${midY} ${targetApproachX - EXIT_OFFSET} ${targetY} ${targetApproachX} ${targetY}`,
      `L ${pathTargetX} ${targetY}`,
    ].join(' ');
    return {
      key,
      edge,
      d,
      arrow: arrowPolygon(targetX, targetY),
      warning,
      preview,
    };
  } else {
    const elbowX = Math.max(sourceX + ELBOW_OFFSET, pathTargetX - ELBOW_OFFSET);
    points = [
      { x: sourceX, y: sourceY },
      { x: elbowX, y: sourceY },
      { x: elbowX, y: targetY },
      { x: pathTargetX, y: targetY },
    ];
  }

  return {
    key,
    edge,
    d: roundedOrthogonalPath(points),
    arrow: arrowPolygon(targetX, targetY),
    warning,
    preview,
  };
}

export default function PlanTimelineDependencyOverlay({
  edges,
  visibleRowMeta,
  warningEdgeKeys,
  height,
  rowWidth,
  timelineWidth,
  preview,
  onEdgeClick,
}: Props) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [paths, setPaths] = useState<DependencyPath[]>([]);

  useLayoutEffect(() => {
    const svg = svgRef.current;
    const container = svg?.parentElement;
    if (!svg || !container || height <= 0) {
      setPaths([]);
      return;
    }

    const calculatePaths = () => {
      const nextPaths = edges
        .map((edge) => {
          const source = barRectInOverlay(svg, container, edge.sourceActivityId);
          const target = barRectInOverlay(svg, container, edge.targetActivityId);
          if (!source || !target) return null;
          const key = `${edge.sourceActivityId}-${edge.targetActivityId}`;
          return buildDependencyPath(key, edge, source, target, Boolean(warningEdgeKeys?.has(key)));
        })
        .filter((item): item is DependencyPath => Boolean(item));

      if (preview) {
        const source = barRectInOverlay(svg, container, preview.sourceActivityId);
        if (source) {
          nextPaths.push(
            buildDependencyPath(
              `preview-${preview.sourceActivityId}`,
              null,
              source,
              { left: preview.pointerX, right: preview.pointerX, centerY: preview.pointerY },
              false,
              preview.valid ? 'valid' : 'invalid'
            )
          );
        }
      }

      setPaths(nextPaths);
    };

    calculatePaths();
    const frame = window.requestAnimationFrame(calculatePaths);
    const resizeObserver = new ResizeObserver(calculatePaths);
    resizeObserver.observe(container);
    window.addEventListener('resize', calculatePaths);
    return () => {
      window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      window.removeEventListener('resize', calculatePaths);
    };
  }, [edges, height, preview, rowWidth, timelineWidth, visibleRowMeta, warningEdgeKeys]);

  if ((edges.length === 0 && !preview) || height <= 0) return null;

  return (
    <svg
      ref={svgRef}
      width={rowWidth}
      height={height}
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 4,
        overflow: 'visible',
      }}
    >
      {paths.map((path) => {
        const hovered = hoveredKey === path.key;
        const stroke = path.preview === 'invalid' ? '#EF4444' : path.preview === 'valid' ? '#2563EB' : path.warning ? '#B42318' : hovered ? '#64748B' : '#9CA3AF';
        const opacity = path.preview === 'invalid' ? 0.85 : path.preview === 'valid' ? 0.9 : path.warning ? 0.95 : hovered ? 1 : 0.8;
        return (
          <g
            key={path.key}
            onPointerEnter={() => setHoveredKey(path.key)}
            onPointerLeave={() => setHoveredKey((current) => (current === path.key ? null : current))}
            onClick={(event) => {
              if (!path.edge || !onEdgeClick) return;
              event.stopPropagation();
              onEdgeClick(path.edge, { x: event.clientX, y: event.clientY });
            }}
            style={{ pointerEvents: path.edge ? 'auto' : 'none', cursor: path.edge ? 'pointer' : 'default' }}
          >
            <path
              d={path.d}
              fill="none"
              stroke={stroke}
              strokeOpacity={opacity}
              strokeWidth={hovered ? 2.5 : 2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polygon points={path.arrow} fill={stroke} opacity={opacity} />
          </g>
        );
      })}
    </svg>
  );
}
