import { useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUpToLine,
  Columns2,
  Rows3,
  Trash2,
  X,
} from 'lucide-react';
import type { WikiEditorHandle } from './wiki-block-editor-types';

type Props = {
  cell: HTMLTableCellElement;
  editorRef: React.RefObject<WikiEditorHandle | null>;
  onClose: () => void;
};

function ContextBtn({
  icon: Icon,
  label,
  onClick,
  danger,
  disabled,
}: {
  icon: React.ElementType;
  label: string;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={`wiki-table-context-btn${danger ? ' is-danger' : ''}`}
      title={label}
      aria-label={label}
      disabled={disabled}
      onMouseDown={(e) => {
        e.preventDefault();
        if (!disabled) onClick();
      }}
    >
      <Icon size={14} />
    </button>
  );
}

function rowCount(cell: HTMLTableCellElement): number {
  return cell.closest('table')?.querySelectorAll('tr').length ?? 0;
}

function colCount(cell: HTMLTableCellElement): number {
  const row = cell.closest('table')?.querySelector('tr');
  return row?.querySelectorAll('th, td').length ?? 0;
}

export default function WikiTableContextBar({ cell, editorRef, onClose }: Props) {
  const [pos, setPos] = useState({ top: 0, left: 0 });

  useEffect(() => {
    const update = () => {
      const rect = cell.getBoundingClientRect();
      setPos({ top: Math.max(8, rect.top - 44), left: rect.left });
    };
    update();
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [cell]);

  const run = (command: string) => {
    cell.focus();
    editorRef.current?.exec(command);
    editorRef.current?.focus();
    requestAnimationFrame(() => {
      const rect = cell.getBoundingClientRect();
      setPos({ top: Math.max(8, rect.top - 44), left: rect.left });
    });
  };

  const canDeleteRow = rowCount(cell) > 2;
  const canDeleteCol = colCount(cell) > 1;

  return (
    <div
      className="wiki-table-context-bar"
      style={{ top: pos.top, left: pos.left }}
      onMouseDown={(e) => e.preventDefault()}
    >
      <ContextBtn icon={ArrowUpToLine} label="Add row above" onClick={() => run('addRowToUp')} />
      <ContextBtn icon={ArrowDownToLine} label="Add row below" onClick={() => run('addRowToDown')} />
      <ContextBtn
        icon={Rows3}
        label="Delete row"
        danger
        disabled={!canDeleteRow}
        onClick={() => run('removeRow')}
      />
      <span className="wiki-table-context-sep" />
      <ContextBtn icon={ArrowLeftToLine} label="Add column left" onClick={() => run('addColumnToLeft')} />
      <ContextBtn icon={ArrowRightToLine} label="Add column right" onClick={() => run('addColumnToRight')} />
      <ContextBtn
        icon={Columns2}
        label="Delete column"
        danger
        disabled={!canDeleteCol}
        onClick={() => run('removeColumn')}
      />
      <span className="wiki-table-context-sep" />
      <ContextBtn
        icon={Trash2}
        label="Delete table"
        danger
        onClick={() => {
          run('removeTable');
          onClose();
        }}
      />
      <span className="wiki-table-context-sep" />
      <ContextBtn icon={X} label="Close" onClick={onClose} />
    </div>
  );
}
