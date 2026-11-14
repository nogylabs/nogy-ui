import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import type { SlashCommandOption } from '../../../shared/rich-document/slash/slash-command-types';
import WikiComponentPicker from './WikiComponentPicker';

type Props = {
  onPickCommand: (command: SlashCommandOption) => void;
  onBeforeOpen?: () => void;
};

export default function WikiInsertMoreMenu({ onPickCommand, onBeforeOpen }: Props) {
  const [open, setOpen] = useState(false);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const btn = buttonRef.current;
    if (btn) setAnchorRect(btn.getBoundingClientRect());
  }, [open]);

  return (
    <div ref={rootRef} className="wiki-format-toolbar-more">
      <button
        ref={buttonRef}
        type="button"
        className="wiki-format-toolbar-btn"
        data-tooltip="Insert more"
        aria-label="Insert more"
        aria-expanded={open}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          onBeforeOpen?.();
          setOpen((v) => !v);
        }}
      >
        <Plus size={16} />
      </button>
      <WikiComponentPicker
        open={open}
        anchorRect={anchorRect}
        searchable
        onPickCommand={(cmd) => {
          setOpen(false);
          onPickCommand(cmd);
        }}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}
