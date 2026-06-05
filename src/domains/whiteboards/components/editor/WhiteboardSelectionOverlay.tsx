import type { AnchorSide } from '../../lib/whiteboard-connector-math';
import type { ResizeCorner } from '../../lib/whiteboard-hit-test';
import type { WBElement } from '../../lib/whiteboard-document-adapter';

type Props = {
  element: WBElement;
  canEdit: boolean;
  onResizeStart: (corner: ResizeCorner, e: React.MouseEvent) => void;
  onAnchorStart: (side: AnchorSide, e: React.MouseEvent) => void;
};

const CORNERS: { corner: ResizeCorner; style: React.CSSProperties }[] = [
  { corner: 'nw', style: { left: -5, top: -5, cursor: 'nwse-resize' } },
  { corner: 'ne', style: { right: -5, top: -5, cursor: 'nesw-resize' } },
  { corner: 'sw', style: { left: -5, bottom: -5, cursor: 'nesw-resize' } },
  { corner: 'se', style: { right: -5, bottom: -5, cursor: 'nwse-resize' } },
];

const ANCHORS: { side: AnchorSide; style: React.CSSProperties }[] = [
  { side: 'north', style: { left: '50%', top: -6, transform: 'translateX(-50%)', cursor: 'crosshair' } },
  { side: 'east', style: { right: -6, top: '50%', transform: 'translateY(-50%)', cursor: 'crosshair' } },
  { side: 'south', style: { left: '50%', bottom: -6, transform: 'translateX(-50%)', cursor: 'crosshair' } },
  { side: 'west', style: { left: -6, top: '50%', transform: 'translateY(-50%)', cursor: 'crosshair' } },
];

const handleStyle: React.CSSProperties = {
  position: 'absolute',
  width: 10,
  height: 10,
  background: '#FFFFFF',
  border: '2px solid #22C55E',
  borderRadius: 2,
  pointerEvents: 'auto',
  zIndex: 110,
};

const anchorStyle: React.CSSProperties = {
  position: 'absolute',
  width: 10,
  height: 10,
  background: '#22C55E',
  border: '2px solid #FFFFFF',
  borderRadius: '50%',
  pointerEvents: 'auto',
  zIndex: 109,
  boxShadow: '0 1px 4px rgba(0,0,0,0.2)',
};

export default function WhiteboardSelectionOverlay({ element, canEdit, onResizeStart, onAnchorStart }: Props) {
  const borderRadius = element.type === 'circle' ? '50%' : element.type === 'sticky' ? 6 : 8;

  return (
    <div
      style={{
        position: 'absolute',
        left: element.x,
        top: element.y,
        width: element.width,
        height: element.height,
        pointerEvents: 'none',
        zIndex: 100,
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: -2,
          border: '2px solid #22C55E',
          borderRadius,
          pointerEvents: 'none',
        }}
      />
      {canEdit
        ? CORNERS.map(({ corner, style }) => (
            <div
              key={corner}
              data-resize-corner={corner}
              style={{ ...handleStyle, ...style }}
              onMouseDown={(e) => {
                e.stopPropagation();
                onResizeStart(corner, e);
              }}
            />
          ))
        : null}
      {canEdit
        ? ANCHORS.map(({ side, style }) => (
            <div
              key={side}
              data-anchor-side={side}
              style={{ ...anchorStyle, ...style }}
              onMouseDown={(e) => {
                e.stopPropagation();
                onAnchorStart(side, e);
              }}
            />
          ))
        : null}
    </div>
  );
}
