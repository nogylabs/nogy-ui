import type { DraggableAttributes } from '@dnd-kit/core';
import type { SyntheticListenerMap } from '@dnd-kit/core/dist/hooks/utilities';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import * as LucideIcons from 'lucide-react';
import StatusLabel from '../StatusLabel';
import PriorityOptionLabel from '../PriorityOptionLabel';
import CardSpentChip from '../../../domains/activities/components/time/CardSpentChip';
import type { KanbanCardData, KanbanCardFieldKey } from './types';

function renderActivityTypeIcon(iconName?: string | null, color?: string | null, size = 14) {
  if (!iconName) return null;
  const IconComponent = (LucideIcons as any)[iconName];
  if (!IconComponent) return null;
  return <IconComponent size={size} color={color || 'currentColor'} style={{ flexShrink: 0 }} />;
}

type KanbanCardProps = {
  card: KanbanCardData;
  sortableId?: string;
  /** Attached to dnd-kit draggable data (My Work full card). */
  dragPayload?: unknown;
  fieldKeys?: KanbanCardFieldKey[];
  onClick?: () => void;
  dragging?: boolean;
  /** Shared board clock for live spent ticks. */
  nowMs?: number;
};

function formatDue(iso: string | null | undefined): string | null {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return null;
  }
}

function formatUpdated(iso: string | undefined): string | null {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return null;
  }
}

function FieldChip({ fieldKey, card }: { fieldKey: KanbanCardFieldKey; card: KanbanCardData }) {
  switch (fieldKey) {
    case 'status':
      return card.statusName && card.statusCategory ? (
        <StatusLabel size="compact" statusName={card.statusName} statusCategory={card.statusCategory} />
      ) : null;
    case 'priority':
      return (
        <span style={{ flexShrink: 0, maxWidth: 104, minWidth: 0 }}>
          {card.priorityName ? (
            <PriorityOptionLabel label={card.priorityName} density="compact" swatchPosition="end" size={13} />
          ) : (
            <PriorityOptionLabel label="None" color="#D1D5DB" density="compact" swatchPosition="end" size={13} />
          )}
        </span>
      );
    case 'dueDate': {
      const d = formatDue(card.dueDateIso);
      return d ? (
        <span style={{ fontSize: 11, color: '#667085', whiteSpace: 'nowrap' }} title={`Due ${d}`}>
          Due {d}
        </span>
      ) : (
        <span style={{ fontSize: 11, color: '#9CA3AF', whiteSpace: 'nowrap' }}>No due</span>
      );
    }
    case 'workspace':
      return card.workspaceName ? (
        <span
          style={{
            fontSize: 11,
            color: '#667085',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            maxWidth: 100,
          }}
        >
          {card.workspaceName}
        </span>
      ) : null;
    case 'assignee':
      return card.assignee ? (
        <span
          style={{
            fontSize: 11,
            color: '#667085',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            maxWidth: 100,
          }}
        >
          {card.assignee.fullName || card.assignee.email.split('@')[0]}
        </span>
      ) : (
        <span style={{ fontSize: 11, color: '#9CA3AF' }}>Unassigned</span>
      );
    case 'reporter':
      return card.reporter ? (
        <span style={{ fontSize: 11, color: '#667085' }}>
          Rep. {card.reporter.fullName || card.reporter.email.split('@')[0]}
        </span>
      ) : null;
    case 'updated': {
      const u = formatUpdated(card.updatedAtIso);
      return u ? <span style={{ fontSize: 11, color: '#667085' }}>Updated {u}</span> : null;
    }
    default:
      return null;
  }
}

function CardBody({
  card,
  fieldKeys,
  onClick,
  style,
  listeners,
  attributes,
  nowMs,
}: {
  card: KanbanCardData;
  fieldKeys: KanbanCardFieldKey[];
  onClick?: () => void;
  style?: React.CSSProperties;
  listeners?: SyntheticListenerMap;
  attributes?: DraggableAttributes;
  nowMs?: number;
}) {
  /** NG-757-P7 — status/priority/due always on; fieldKeys = optional extras only. */
  const midKeys = fieldKeys
    .filter((k) => k !== 'priority' && k !== 'dueDate' && k !== 'status')
    .slice(0, 3);

  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        width: '100%',
        textAlign: 'left',
        padding: 12,
        minHeight: 120,
        borderRadius: 6,
        border: '1px solid #EAECF0',
        background: 'var(--ng-surface-panel, #fff)',
        cursor: onClick ? 'pointer' : 'grab',
        boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
        display: 'flex',
        flexDirection: 'column',
        transition: 'box-shadow 0.2s',
        ...style,
      }}
      {...attributes}
      {...listeners}
      onMouseEnter={(e) => {
        e.currentTarget.style.boxShadow = '0 2px 4px rgba(0,0,0,0.1)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.05)';
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          marginBottom: 8,
          minWidth: 0,
        }}
      >
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            fontSize: 12,
            fontWeight: 600,
            color: '#111827',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            flex: 1,
            minWidth: 0,
          }}
        >
          {renderActivityTypeIcon(card.activityTypeIcon, card.activityTypeColor, 14)}
          <span
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              minWidth: 0,
            }}
          >
            {card.activityKey}
          </span>
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0, minWidth: 0 }}>
          <CardSpentChip
            spentMinutes={card.spentMinutes || 0}
            statusCategory={card.statusCategory}
            longRunning={card.longRunning}
            activeSessionStartedAt={card.activeSessionStartedAt}
            nowMs={nowMs}
          />
          <FieldChip fieldKey="priority" card={card} />
        </span>
      </div>

      <div
        style={{
          flex: 1,
          fontSize: 14,
          fontWeight: 500,
          color: '#111827',
          lineHeight: 1.4,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          marginBottom: 8,
        }}
      >
        {card.title}
      </div>

      {midKeys.length > 0 ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, minWidth: 0, width: '100%' }}>
          {midKeys.map((key) => (
            <FieldChip key={key} fieldKey={key} card={card} />
          ))}
        </div>
      ) : null}

      {/* Always-on footer: status left · due right */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          marginTop: 'auto',
          minHeight: 22,
          minWidth: 0,
          width: '100%',
        }}
      >
        <div style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', alignItems: 'center' }}>
          <FieldChip fieldKey="status" card={card} />
        </div>
        <div style={{ flex: '0 0 auto', display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
          <FieldChip fieldKey="dueDate" card={card} />
        </div>
      </div>
    </button>
  );
}

export default function KanbanCard({
  card,
  sortableId,
  dragPayload,
  fieldKeys = [],
  onClick,
  dragging,
  nowMs,
}: KanbanCardProps) {
  if (!sortableId) {
    return (
      <CardBody
        card={card}
        fieldKeys={fieldKeys}
        onClick={onClick}
        nowMs={nowMs}
        style={dragging ? { opacity: 0.5 } : undefined}
      />
    );
  }

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: sortableId,
    data: { type: 'card', card: dragPayload ?? card },
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.45 : 1,
  };

  return (
    <div ref={setNodeRef} style={style}>
      <CardBody
        card={card}
        fieldKeys={fieldKeys}
        onClick={onClick}
        listeners={listeners}
        attributes={attributes}
        nowMs={nowMs}
      />
    </div>
  );
}
