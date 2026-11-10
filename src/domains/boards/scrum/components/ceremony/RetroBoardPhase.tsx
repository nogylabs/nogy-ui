import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCenter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { ChevronLeft, GripVertical, Lightbulb, MessageSquare, Plus, ThumbsDown, ThumbsUp } from 'lucide-react';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import type { LucideIcon } from 'lucide-react';
import ActionButton from '../../../../../shared/components/ActionButton';
import { createRetroCardApi, fetchRetroCards, updateRetroCardApi } from '../../api/scrum-api';
import { retroColumnFromApi, retroColumnToApi } from '../../lib/scrum-retro-columns';
import type { RetroCard, RetroColumnKey } from '../../lib/scrum-types';

const RETRO_COLUMN_DEFS: {
  key: RetroColumnKey;
  dropId: string;
  title: string;
  icon: LucideIcon;
  borderTop: string;
  iconBg: string;
  iconColor: string;
}[] = [
  { key: 'wentWell', dropId: 'retro-wentWell', title: 'What Went Well', icon: ThumbsUp, borderTop: '#12B76A', iconBg: '#ECFDF3', iconColor: '#12B76A' },
  { key: 'toImprove', dropId: 'retro-toImprove', title: 'To Improve', icon: ThumbsDown, borderTop: '#F59E0B', iconBg: '#FFF6ED', iconColor: '#F59E0B' },
  { key: 'actionItems', dropId: 'retro-actionItems', title: 'Action Items', icon: Lightbulb, borderTop: '#3B82F6', iconBg: '#EFF8FF', iconColor: '#3B82F6' },
  { key: 'shoutouts', dropId: 'retro-shoutouts', title: 'Shoutouts', icon: MessageSquare, borderTop: '#7C3AED', iconBg: '#F4F3FF', iconColor: '#7C3AED' },
];

type Props = {
  sprintId: string;
  onComplete: () => void;
  onBack: () => void;
};

export default function RetroBoardPhase({ sprintId, onComplete, onBack }: Props) {
  const [cards, setCards] = useState<RetroCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Record<RetroColumnKey, string>>({
    wentWell: '',
    toImprove: '',
    actionItems: '',
    shoutouts: '',
  });
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const loadCards = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await fetchRetroCards(sprintId);
      setCards(
        rows.map((r) => ({
          id: r.id,
          column: retroColumnFromApi(r.columnKey),
          text: r.content,
          votes: 0,
        })),
      );
    } finally {
      setLoading(false);
    }
  }, [sprintId]);

  useEffect(() => {
    void loadCards();
  }, [loadCards]);

  const addCard = async (col: RetroColumnKey) => {
    const text = draft[col].trim();
    if (!text) return;
    const created = await createRetroCardApi(sprintId, {
      columnKey: retroColumnToApi(col),
      content: text,
    });
    setCards((prev) => [
      ...prev,
      { id: created.id, column: retroColumnFromApi(created.columnKey), text: created.content, votes: 0 },
    ]);
    setDraft((d) => ({ ...d, [col]: '' }));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;
    const cardId = String(active.id);
    const targetCol = RETRO_COLUMN_DEFS.find((c) => c.dropId === over.id)?.key;
    if (!targetCol) return;
    const card = cards.find((c) => c.id === cardId);
    if (!card || card.column === targetCol) return;
    setCards((prev) => prev.map((c) => (c.id === cardId ? { ...c, column: targetCol } : c)));
    void updateRetroCardApi(sprintId, cardId, { columnKey: retroColumnToApi(targetCol) });
  };

  const activeCard = activeId ? cards.find((c) => c.id === activeId) : null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={(e) => setActiveId(String(e.active.id))}
      onDragEnd={handleDragEnd}
    >
      <p style={{ margin: '0 0 16px', fontSize: 14, color: '#667085' }}>
        Share your thoughts. Add cards and drag them between columns.
        {loading ? ' Loading…' : ''}
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16, marginBottom: 16 }}>
        {RETRO_COLUMN_DEFS.map((col) => (
          <RetroColumn
            key={col.key}
            def={col}
            cards={cards.filter((c) => c.column === col.key)}
            draft={draft[col.key]}
            onDraftChange={(v) => setDraft((d) => ({ ...d, [col.key]: v }))}
            onAdd={() => void addCard(col.key)}
          />
        ))}
      </div>

      <div style={{ padding: 14, background: '#F9FAFB', border: '1px solid #EAECF0', borderRadius: 8, marginBottom: 20 }}>
        <p style={{ margin: 0, fontSize: 13, fontWeight: 500, color: '#344054' }}>Total cards: {cards.length}</p>
        <p style={{ margin: '4px 0 0', fontSize: 12, color: '#667085' }}>Tip: drag cards between columns to organize your thoughts</p>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 16, borderTop: '1px solid #EAECF0' }}>
        <ActionButton text="Back" icon={ChevronLeft} color="gray" onClick={onBack} />
        <ActionButton text="Complete retrospective" color="black" onClick={onComplete} />
      </div>

      <DragOverlay>
        {activeCard ? <RetroDraggableCard card={activeCard} overlay /> : null}
      </DragOverlay>
    </DndContext>
  );
}

function RetroColumn({
  def,
  cards,
  draft,
  onDraftChange,
  onAdd,
}: {
  def: (typeof RETRO_COLUMN_DEFS)[number];
  cards: RetroCard[];
  draft: string;
  onDraftChange: (v: string) => void;
  onAdd: () => void;
}) {
  const Icon = def.icon;
  const { setNodeRef, isOver } = useDroppable({ id: def.dropId });

  return (
    <div
      ref={setNodeRef}
      style={{
        borderRadius: 8,
        border: '1px solid #EAECF0',
        borderTop: `4px solid ${def.borderTop}`,
        background: isOver ? '#F9FAFB' : '#fff',
        padding: 14,
        minHeight: 360,
        display: 'flex',
        flexDirection: 'column',
        boxShadow: isOver ? '0 0 0 2px #EFF8FF' : undefined,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <span
          style={{
            width: 32,
            height: 32,
            borderRadius: 8,
            background: def.iconBg,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Icon size={16} color={def.iconColor} />
        </span>
        <div>
          <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>{def.title}</h3>
          <p style={{ margin: 0, fontSize: 12, color: '#667085' }}>{cards.length} cards</p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <input
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onAdd()}
          placeholder="Add a card…"
          style={{
            flex: 1,
            fontSize: 13,
            padding: '8px 10px',
            border: '1px solid #D0D5DD',
            borderRadius: 8,
            boxSizing: 'border-box',
          }}
        />
        <ActionButton text="Add" icon={Plus} color="black" onClick={onAdd} enabled={Boolean(draft.trim())} title="Add card" />
      </div>

      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, minHeight: 120 }}>
        {cards.length === 0 ? (
          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '2px dashed #EAECF0',
              borderRadius: 8,
              fontSize: 13,
              color: '#98A2B3',
              minHeight: 100,
            }}
          >
            {isOver ? 'Drop here' : 'No cards yet'}
          </div>
        ) : (
          cards.map((card) => <RetroDraggableCard key={card.id} card={card} />)
        )}
      </div>
    </div>
  );
}

function RetroDraggableCard({ card, overlay }: { card: RetroCard; overlay?: boolean }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: card.id });
  const style: CSSProperties = {
    padding: 12,
    background: 'var(--ng-surface-panel, #fff)',
    border: '1px solid #EAECF0',
    borderRadius: 8,
    boxShadow: overlay ? '0 8px 24px rgba(16,24,40,0.12)' : '0 1px 2px rgba(16,24,40,0.06)',
    cursor: 'grab',
    opacity: isDragging && !overlay ? 0.4 : 1,
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
  };

  return (
    <div ref={setNodeRef} style={style} {...listeners} {...attributes}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
        <GripVertical size={16} color="#98A2B3" style={{ flexShrink: 0, marginTop: 2 }} />
        <p style={{ margin: 0, fontSize: 13, color: '#344054', lineHeight: 1.4, flex: 1 }}>{card.text}</p>
      </div>
    </div>
  );
}
