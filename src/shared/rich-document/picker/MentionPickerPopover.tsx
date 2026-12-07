import { useEffect, useMemo, useRef, useState } from 'react';
import { UserSelectorMenu, type UserSelectorOption } from '../../components/UserSelector';
import type { MentionCandidateDto } from '../../lib/mention-candidates-api';

type Props = {
  open: boolean;
  anchorRect: DOMRect | null;
  trigger: '@' | '#';
  items: MentionCandidateDto[];
  loading: boolean;
  error?: string | null;
  onPick: (item: MentionCandidateDto) => void;
  onClose: () => void;
};

export default function MentionPickerPopover({
  open,
  anchorRect,
  trigger,
  items,
  loading,
  error,
  onPick,
  onClose,
}: Props) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);

  const userOptions: UserSelectorOption[] = useMemo(
    () =>
      items
        .filter((i) => i.kind === 'USER')
        .map((i) => ({
          id: i.id,
          email: i.email || i.secondary || '',
          fullName: i.label,
          avatarFileId: i.avatarFileId ?? null,
          lifecycleStatus: 'ACTIVE',
        })),
    [items],
  );

  const activityItems = useMemo(() => items.filter((i) => i.kind === 'ACTIVITY'), [items]);

  useEffect(() => {
    if (!open) return;
    setSelectedIndex(0);
  }, [open, items.length, trigger]);

  useEffect(() => {
    if (!open) return;
    if (trigger === '@') {
      const onEsc = (e: KeyboardEvent) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        onClose();
      };
      window.addEventListener('keydown', onEsc, true);
      return () => window.removeEventListener('keydown', onEsc, true);
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (activityItems.length === 0) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        setSelectedIndex((i) => (i + 1) % activityItems.length);
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setSelectedIndex((i) => (i - 1 + activityItems.length) % activityItems.length);
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        const item = activityItems[selectedIndex];
        if (item) onPick(item);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [activityItems, onClose, onPick, open, selectedIndex, trigger]);

  if (!open || !anchorRect) return null;

  const viewportH = window.innerHeight;
  const menuHeight = 320;
  const belowTop = anchorRect.bottom + 6;
  const placeAbove = belowTop + menuHeight > viewportH - 12;
  const top = placeAbove ? Math.max(12, anchorRect.top - menuHeight - 6) : belowTop;

  const style: React.CSSProperties = {
    position: 'fixed',
    left: Math.max(12, Math.min(anchorRect.left, window.innerWidth - 372)),
    top,
    zIndex: 1300,
    width: 360,
    maxHeight: menuHeight,
    overflowY: 'auto',
    background: 'var(--ng-surface-panel, #fff)',
    border: '1px solid #EAECF0',
    borderRadius: 10,
    boxShadow: '0 12px 32px rgba(15, 23, 42, 0.14)',
  };

  if (trigger === '@') {
    return (
      <div ref={rootRef} style={style} role="listbox" aria-label="Mention a person">
        {loading ? <div style={emptyStyle}>Searching…</div> : null}
        {!loading && error ? <div style={emptyStyle}>{error}</div> : null}
        {!loading && !error ? (
          <UserSelectorMenu
            users={userOptions}
            value={null}
            allowClear={false}
            searchPlaceholder="Search people…"
            maxResults={40}
            style={{ position: 'relative', top: 0, left: 0, right: 0, boxShadow: 'none', border: 'none' }}
            onChange={(userId) => {
              if (typeof userId !== 'string' || !userId) return;
              const item = items.find((i) => i.kind === 'USER' && i.id === userId);
              if (item) onPick(item);
            }}
            onRequestClose={onClose}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div ref={rootRef} style={{ ...style, paddingBottom: 4 }} role="listbox" aria-label="Reference an activity">
      <div style={headerStyle}>Reference an activity</div>
      {loading ? <div style={emptyStyle}>Searching…</div> : null}
      {!loading && error ? <div style={emptyStyle}>{error}</div> : null}
      {!loading && !error && activityItems.length === 0 ? (
        <div style={emptyStyle}>No matches</div>
      ) : null}
      {!loading &&
        activityItems.map((item, index) => (
          <button
            key={`${item.kind}-${item.id}`}
            type="button"
            role="option"
            aria-selected={index === selectedIndex}
            className="wiki-entity-modal-item"
            style={{
              width: '100%',
              border: 'none',
              background: index === selectedIndex ? '#F9FAFB' : 'transparent',
              textAlign: 'left',
            }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick(item)}
          >
            <span className="wiki-entity-modal-item-title">
              {item.activityKey ? `${item.activityKey}: ${item.label}` : item.label}
            </span>
            {item.secondary ? (
              <span className="wiki-entity-modal-item-sub">{item.secondary}</span>
            ) : null}
          </button>
        ))}
    </div>
  );
}

const headerStyle: React.CSSProperties = {
  padding: '8px 12px 4px',
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  color: '#98A2B3',
};

const emptyStyle: React.CSSProperties = {
  padding: '10px 12px',
  fontSize: 13,
  color: '#667085',
};
