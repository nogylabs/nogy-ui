import type { CSSProperties } from 'react';
import { renderStickyContentWithMentions } from './WhiteboardSlashCommand';
import WhiteboardAuthImage from './editor/WhiteboardAuthImage';
import { resolveConnectorPoints } from '../lib/whiteboard-connector-math';
import type { WBElement, WhiteboardTool } from '../lib/whiteboard-document-adapter';

type Props = {
  elements: WBElement[];
  workspaceId?: string;
  whiteboardId?: string;
  selectedId: string | null;
  editingTextId: string | null;
  connectorFrom: string | null;
  tool: WhiteboardTool;
  cursor: string;
  readOnly?: boolean;
  onConnectorClick?: (id: string) => void;
  onStartEditText?: (id: string) => void;
  onStopEditText?: () => void;
  onContentChange?: (id: string, content: string) => void;
  onStickyInput?: (id: string, content: string, target: HTMLTextAreaElement) => void;
};

export default function WhiteboardDocumentCanvas({
  elements,
  workspaceId,
  whiteboardId,
  selectedId,
  editingTextId,
  connectorFrom,
  tool,
  cursor,
  readOnly = false,
  onConnectorClick,
  onStartEditText,
  onStopEditText,
  onContentChange,
  onStickyInput,
}: Props) {
  const connectors = elements.filter((el) => el.type === 'connector');
  const nodes = elements.filter((el) => el.type !== 'connector');

  return (
    <>
      <svg style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none' }}>
        <g style={{ pointerEvents: readOnly ? 'none' : 'all' }}>
          {connectors.map((conn) => {
            const from = elements.find((el) => el.id === conn.fromId);
            const to = elements.find((el) => el.id === conn.toId);
            if (!from || !to) return null;
            const { p1, p2 } = resolveConnectorPoints(from, to, conn.fromAnchor, conn.toAnchor);
            const color = conn.borderColor ?? '#6B7280';
            const isSelected = selectedId === conn.id;
            const mx = (p1.x + p2.x) / 2;
            const my = (p1.y + p2.y) / 2;
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const cx = mx - dy * 0.1;
            const cy = my + dx * 0.1;
            const d = `M ${p1.x} ${p1.y} Q ${cx} ${cy} ${p2.x} ${p2.y}`;
            const markerId = `arrow-${conn.id}`;
            return (
              <g key={conn.id}>
                <defs>
                  <marker id={markerId} markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                    <polygon points="0 0, 10 3.5, 0 7" fill={color} />
                  </marker>
                </defs>
                <path
                  d={d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth="12"
                  style={{ cursor: readOnly ? 'inherit' : 'pointer' }}
                  data-el-id={readOnly ? undefined : conn.id}
                  onClick={readOnly ? undefined : () => onConnectorClick?.(conn.id)}
                />
                <path d={d} fill="none" stroke={color} strokeWidth={isSelected ? 2.5 : 1.5} markerEnd={`url(#${markerId})`} style={{ pointerEvents: 'none' }} />
              </g>
            );
          })}
        </g>
      </svg>
      {nodes.map((el) => renderNode(el))}
    </>
  );

  function renderNode(el: WBElement) {
    const isSelected = selectedId === el.id;
    const isEditing = !readOnly && editingTextId === el.id;
    const isConnSource = connectorFrom === el.id;
    const base: CSSProperties = {
      position: 'absolute',
      left: el.x,
      top: el.y,
      width: el.width,
      height: el.height,
      userSelect: 'none',
      boxSizing: 'border-box',
      zIndex: el.zIndex ?? (isSelected ? 50 : 1),
      cursor: readOnly ? 'inherit' : tool === 'select' ? 'grab' : cursor,
      pointerEvents: readOnly ? 'none' : undefined,
    };
    const commonProps = readOnly
      ? {}
      : {
          'data-el-id': el.id,
          onDoubleClick: () => {
            if (tool === 'select') onStartEditText?.(el.id);
          },
        };

    if (el.type === 'sticky') {
      return (
        <div key={el.id} {...commonProps} style={{
          ...base, background: el.color ?? '#FEF08A', border: `1.5px solid ${el.borderColor ?? '#EAB308'}`,
          borderRadius: 6, boxShadow: isSelected ? '0 0 0 2.5px #22C55E, 0 8px 24px rgba(0,0,0,0.15)' : '0 4px 12px rgba(0,0,0,0.12)',
          padding: '14px 14px 20px', display: 'flex', flexDirection: 'column',
          outline: isConnSource ? '2px dashed #22C55E' : undefined,
        }}>
          {isEditing ? (
            <textarea
              autoFocus
              data-wb-sticky-id={el.id}
              value={el.content ?? ''}
              onChange={(ev) => onStickyInput?.(el.id, ev.target.value, ev.target)}
              style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', resize: 'none', fontSize: el.fontSize ?? 13, color: el.textColor ?? '#713F12', fontFamily: 'inherit', lineHeight: 1.5 }}
              onBlur={() => onStopEditText?.()}
              onMouseDown={(e) => e.stopPropagation()}
            />
          ) : (
            <p style={{ margin: 0, fontSize: el.fontSize ?? 13, color: el.textColor ?? '#713F12', lineHeight: 1.55, whiteSpace: 'pre-wrap', flex: 1, overflow: 'hidden' }}>
              {renderStickyContentWithMentions(el.content ?? '')}
            </p>
          )}
        </div>
      );
    }

    if (el.type === 'text') {
      return (
        <div key={el.id} {...commonProps} style={{ ...base, outline: isSelected ? '2px solid #22C55E' : isConnSource ? '2px dashed #22C55E' : 'none', outlineOffset: 2, minHeight: 30 }}>
          {isEditing ? (
            <textarea
              autoFocus
              value={el.content ?? ''}
              onChange={(ev) => onContentChange?.(el.id, ev.target.value)}
              style={{ width: '100%', height: '100%', background: 'transparent', border: 'none', outline: 'none', resize: 'none', fontSize: el.fontSize ?? 16, color: el.textColor ?? '#111827', fontFamily: 'inherit', lineHeight: 1.4, textAlign: el.textAlign ?? 'left', fontWeight: (el.fontSize ?? 16) >= 20 ? 700 : 400 }}
              onBlur={() => onStopEditText?.()}
              onMouseDown={(e) => e.stopPropagation()}
            />
          ) : (
            <p style={{ margin: 0, fontSize: el.fontSize ?? 16, color: el.textColor ?? '#111827', textAlign: el.textAlign ?? 'left', lineHeight: 1.4, whiteSpace: 'pre-wrap', fontWeight: (el.fontSize ?? 16) >= 20 ? 700 : 400 }}>{el.content}</p>
          )}
        </div>
      );
    }

    if (el.type === 'rect' || el.type === 'circle') {
      return (
        <div key={el.id} {...commonProps} style={{
          ...base, background: el.color ?? '#DBEAFE', border: `${el.borderWidth ?? 1.5}px solid ${el.borderColor ?? '#3B82F6'}`,
          borderRadius: el.type === 'circle' ? '50%' : 8,
          boxShadow: isSelected ? '0 0 0 2.5px #22C55E, 0 4px 16px rgba(0,0,0,0.1)' : '0 2px 8px rgba(0,0,0,0.08)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          outline: isConnSource ? '2px dashed #22C55E' : undefined,
        }}>
          {!isEditing ? (
            <p style={{ margin: 0, fontSize: el.fontSize ?? 13, color: el.textColor ?? '#1E3A8A', textAlign: 'center', whiteSpace: 'pre-wrap', lineHeight: 1.4, fontWeight: 500, pointerEvents: 'none' }}>{el.content}</p>
          ) : (
            <textarea
              autoFocus
              value={el.content ?? ''}
              onChange={(ev) => onContentChange?.(el.id, ev.target.value)}
              style={{ position: 'absolute', inset: 0, background: 'transparent', border: 'none', outline: 'none', resize: 'none', fontSize: el.fontSize ?? 13, color: el.textColor ?? '#1E3A8A', fontFamily: 'inherit', lineHeight: 1.4, textAlign: 'center', padding: 8 }}
              onBlur={() => onStopEditText?.()}
              onMouseDown={(e) => e.stopPropagation()}
            />
          )}
        </div>
      );
    }

    if (el.type === 'image' && el.fileId && workspaceId && whiteboardId) {
      return (
        <div key={el.id} {...commonProps} style={{ ...base, outline: isSelected ? '2.5px solid #22C55E' : 'none', outlineOffset: 2, borderRadius: 6, overflow: 'hidden' }}>
          <WhiteboardAuthImage workspaceId={workspaceId} whiteboardId={whiteboardId} fileId={el.fileId} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', pointerEvents: 'none' }} />
        </div>
      );
    }

    return null;
  }
}
