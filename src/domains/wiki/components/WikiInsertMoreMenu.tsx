import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import type { SlashCommandOption } from '../../../shared/rich-document/slash/slash-command-types';
import { WIKI_INSERT_COMMANDS } from '../utils/wiki-slash-commands';

type Props = {
  onPickCommand: (command: SlashCommandOption) => void;
  onBeforeOpen?: () => void;
};

export default function WikiInsertMoreMenu({ onPickCommand, onBeforeOpen }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  return (
    <div ref={rootRef} className="wiki-format-toolbar-more">
      <button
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
      {open ? (
        <>
          <div className="wiki-dropdown-backdrop" onClick={() => setOpen(false)} />
          <div className="wiki-insert-more-dropdown" role="menu">
            {WIKI_INSERT_COMMANDS.map((cmd) => (
              <button
                key={cmd.id}
                type="button"
                role="menuitem"
                className="wiki-insert-more-item"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setOpen(false);
                  onPickCommand(cmd);
                }}
              >
                <span className="wiki-insert-more-item-title">/{cmd.id}</span>
                {cmd.description ? (
                  <span className="wiki-insert-more-item-sub">{cmd.description}</span>
                ) : null}
              </button>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
