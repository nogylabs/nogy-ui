import { useEffect, useMemo, useRef, useState } from 'react';
import type { SlashCommandOption } from './slash-command-types';

type Props = {
  open: boolean;
  anchorRect: DOMRect | null;
  commands: SlashCommandOption[];
  filterText?: string;
  onPickCommand: (command: SlashCommandOption) => void;
  onClose: () => void;
};

export default function SlashCommandPicker({
  open,
  anchorRect,
  commands,
  filterText = '',
  onPickCommand,
  onClose,
}: Props) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);

  const filteredCommands = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (cmd) => cmd.id.includes(q) || cmd.label.toLowerCase().includes(q),
    );
  }, [commands, filterText]);

  useEffect(() => {
    if (!open) return;
    setSelectedIndex(0);
  }, [open, filterText, filteredCommands.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (filteredCommands.length === 0) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => (i + 1) % filteredCommands.length);
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => (i - 1 + filteredCommands.length) % filteredCommands.length);
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const cmd = filteredCommands[selectedIndex];
        if (cmd) onPickCommand(cmd);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [filteredCommands, onClose, onPickCommand, open, selectedIndex]);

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
    paddingBottom: 4,
  };

  return (
    <div ref={rootRef} style={style} role="listbox" aria-label="Slash commands">
      {filteredCommands.length === 0 ? (
        <div style={emptyStyle}>No matching commands</div>
      ) : (
        filteredCommands.map((cmd, index) => (
          <button
            key={cmd.id}
            type="button"
            role="option"
            aria-selected={index === selectedIndex}
            className="wiki-entity-modal-item"
            style={{
              width: '100%',
              border: 'none',
              background: index === selectedIndex ? '#F9FAFB' : 'transparent',
            }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPickCommand(cmd)}
          >
            <span className="wiki-entity-modal-item-title">/{cmd.id}</span>
            {cmd.description ? (
              <span className="wiki-entity-modal-item-sub">{cmd.description}</span>
            ) : null}
          </button>
        ))
      )}
    </div>
  );
}

const emptyStyle: React.CSSProperties = {
  padding: '10px 12px',
  fontSize: 13,
  color: '#667085',
};
