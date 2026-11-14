import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowLeftToLine,
  ArrowRight,
  ArrowRightToLine,
  ArrowUp,
  ArrowUpToLine,
  GripHorizontal,
  GripVertical,
  PanelLeft,
  PanelTop,
  Copy,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  columnCount,
  deleteColumn,
  deleteRow,
  inlineCellHtml,
  insertColumn,
  insertRow,
  moveColumn,
  moveRow,
  setCell,
  setColumnAlign,
  setHeaderColumn,
  setHeaderRow,
  type TableAlign,
  type TableData,
} from '../blocks/table/wiki-table-model';
import {
  applyTablePasteAt,
  classifyWikiClipboard,
} from '../utils/wiki-external-clipboard';
import '../styles/wiki-table.css';

type Props = {
  data: TableData;
  onChange: (data: TableData) => void;
  onCopy?: () => void;
  onDelete: () => void;
};

type MenuState = { kind: 'row' | 'col'; index: number; top: number; left: number };

type CellProps = {
  value: string;
  header: boolean;
  align: TableAlign;
  className: string;
  placeholder?: string;
  registerRef: (el: HTMLDivElement | null) => void;
  onCommit: (value: string) => void;
  onKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => void;
  onPasteGrid?: (clipboard: DataTransfer | null) => boolean;
};

function readCellText(el: HTMLElement): string {
  return el.innerText.replace(/\n$/, '');
}

function placeCaretAtEnd(el: HTMLElement) {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
}

function TableCell({
  value,
  header,
  align,
  className,
  placeholder,
  registerRef,
  onCommit,
  onKeyDown,
  onPasteGrid,
}: CellProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const focusedRef = useRef(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || focusedRef.current) return;
    el.innerHTML = value ? inlineCellHtml(value) : '';
  }, [value]);

  const Tag = header ? 'th' : 'td';
  return (
    <Tag className={className} style={align ? { textAlign: align } : undefined}>
      <div
        ref={(el) => {
          ref.current = el;
          registerRef(el);
        }}
        className="wiki-table-cell-input"
        contentEditable="plaintext-only"
        suppressContentEditableWarning
        role="textbox"
        aria-label={header ? 'Header cell' : 'Table cell'}
        data-placeholder={placeholder}
        onFocus={(event) => {
          focusedRef.current = true;
          event.currentTarget.textContent = value;
          placeCaretAtEnd(event.currentTarget);
        }}
        onBlur={(event) => {
          focusedRef.current = false;
          const next = readCellText(event.currentTarget);
          if (next !== value) onCommit(next);
          event.currentTarget.innerHTML = next ? inlineCellHtml(next) : '';
        }}
        onInput={(event) => onCommit(readCellText(event.currentTarget))}
        onPaste={(event) => {
          if (onPasteGrid?.(event.clipboardData)) {
            event.preventDefault();
            event.stopPropagation();
            return;
          }
          event.preventDefault();
          const text = event.clipboardData.getData('text/plain').replace(/\r?\n/g, ' ');
          document.execCommand('insertText', false, text);
        }}
        onClick={(event) => {
          if ((event.target as Element).closest('a')) event.preventDefault();
        }}
        onKeyDown={onKeyDown}
      />
    </Tag>
  );
}

function MenuItem({
  icon: Icon,
  label,
  onClick,
  disabled,
  danger,
}: {
  icon: typeof Plus;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      className={`wiki-table-menu-item${danger ? ' is-danger' : ''}`}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon size={14} />
      <span>{label}</span>
    </button>
  );
}

export default function WikiTableBlock({ data, onChange, onCopy, onDelete }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  const dataRef = useRef(data);
  dataRef.current = data;
  const cellRefs = useRef(new Map<string, HTMLDivElement>());
  const [pendingFocus, setPendingFocus] = useState<{ row: number; col: number } | null>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [lineVars, setLineVars] = useState<CSSProperties>({});

  const cols = columnCount(data);
  const rowCount = data.rows.length;

  const apply = useCallback(
    (next: TableData) => {
      dataRef.current = next;
      onChange(next);
    },
    [onChange]
  );

  useLayoutEffect(() => {
    const table = tableRef.current;
    const body = bodyRef.current;
    if (!table || !body) return;
    const measure = () => {
      const handle = body.querySelector<HTMLElement>('.wiki-table-row-handle');
      setLineVars({
        ['--wiki-table-body-h' as string]: `${body.getBoundingClientRect().height}px`,
        ['--wiki-table-body-w' as string]: `${
          table.getBoundingClientRect().width - (handle?.getBoundingClientRect().width ?? 0)
        }px`,
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(table);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!pendingFocus) return;
    cellRefs.current.get(`${pendingFocus.row}:${pendingFocus.col}`)?.focus();
    setPendingFocus(null);
  }, [pendingFocus, data]);

  useEffect(() => {
    if (!menu) return;
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (target?.closest('.wiki-table-menu') || target?.closest('[data-wiki-table-grip]')) return;
      setMenu(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenu(null);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  const openMenu = (kind: MenuState['kind'], index: number, anchor: HTMLElement) => {
    if (menu?.kind === kind && menu.index === index) {
      setMenu(null);
      return;
    }
    const root = rootRef.current?.getBoundingClientRect();
    const rect = anchor.getBoundingClientRect();
    if (!root) return;
    setMenu({
      kind,
      index,
      top: rect.bottom - root.top + 4,
      left: Math.max(0, rect.left - root.left),
    });
  };

  const runMenu = (next: TableData, focus?: { row: number; col: number }) => {
    apply(next);
    setMenu(null);
    if (focus) setPendingFocus(focus);
  };

  const onCellKeyDown = (row: number, col: number) => (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const current = dataRef.current;
    const lastRow = current.rows.length - 1;
    const lastCol = columnCount(current) - 1;
    if (event.key === 'Tab') {
      event.preventDefault();
      const commit = setCell(current, row, col, readCellText(event.currentTarget));
      if (event.shiftKey) {
        if (col > 0) setPendingFocus({ row, col: col - 1 });
        else if (row > 0) setPendingFocus({ row: row - 1, col: lastCol });
        return;
      }
      if (col < lastCol) {
        setPendingFocus({ row, col: col + 1 });
      } else if (row < lastRow) {
        setPendingFocus({ row: row + 1, col: 0 });
      } else {
        apply(insertRow(commit, lastRow + 1));
        setPendingFocus({ row: lastRow + 1, col: 0 });
      }
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (row < lastRow) {
        setPendingFocus({ row: row + 1, col });
      } else {
        apply(insertRow(setCell(current, row, col, readCellText(event.currentTarget)), lastRow + 1));
        setPendingFocus({ row: lastRow + 1, col });
      }
    }
  };

  const insertButton = (kind: 'row' | 'col', at: number, edge: 'start' | 'end'): ReactNode => (
    <button
      type="button"
      className={`wiki-table-insert wiki-table-insert-${kind} is-${edge}`}
      title={kind === 'col' ? 'Insert column' : 'Insert row'}
      aria-label={kind === 'col' ? `Insert column at ${at + 1}` : `Insert row at ${at + 1}`}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() =>
        runMenu(
          kind === 'col' ? insertColumn(dataRef.current, at) : insertRow(dataRef.current, at),
          kind === 'col' ? { row: 0, col: at } : { row: at, col: 0 }
        )
      }
    >
      <Plus size={10} strokeWidth={3} />
    </button>
  );

  const selectedCol = menu?.kind === 'col' ? menu.index : -1;
  const selectedRow = menu?.kind === 'row' ? menu.index : -1;

  const renderMenu = () => {
    if (!menu) return null;
    const current = dataRef.current;
    const style = { top: menu.top, left: menu.left };
    if (menu.kind === 'col') {
      const j = menu.index;
      const total = columnCount(current);
      const isHeaderCol = j === 0 && current.headerColumn;
      return (
        <div className="wiki-table-menu" role="menu" style={style}>
          <MenuItem icon={ArrowLeftToLine} label="Insert column left" onClick={() => runMenu(insertColumn(current, j), { row: 0, col: j })} />
          <MenuItem icon={ArrowRightToLine} label="Insert column right" onClick={() => runMenu(insertColumn(current, j + 1), { row: 0, col: j + 1 })} />
          <div className="wiki-table-menu-sep" />
          <MenuItem icon={ArrowLeft} label="Move left" disabled={j === 0} onClick={() => runMenu(moveColumn(current, j, -1))} />
          <MenuItem icon={ArrowRight} label="Move right" disabled={j >= total - 1} onClick={() => runMenu(moveColumn(current, j, 1))} />
          <div className="wiki-table-menu-sep" />
          <MenuItem
            icon={PanelLeft}
            label={isHeaderCol ? 'Remove header column' : 'Set as header column'}
            onClick={() =>
              runMenu(isHeaderCol ? { ...current, headerColumn: false } : setHeaderColumn(current, j))
            }
          />
          <div className="wiki-table-menu-align" role="group" aria-label="Column alignment">
            {(
              [
                ['left', AlignLeft],
                ['center', AlignCenter],
                ['right', AlignRight],
              ] as const
            ).map(([value, Icon]) => (
              <button
                key={value}
                type="button"
                className={`wiki-table-menu-align-btn${current.align[j] === value ? ' is-active' : ''}`}
                title={`Align ${value}`}
                aria-label={`Align ${value}`}
                aria-pressed={current.align[j] === value}
                onClick={() =>
                  runMenu(setColumnAlign(current, j, current.align[j] === value ? null : value))
                }
              >
                <Icon size={14} />
              </button>
            ))}
          </div>
          <div className="wiki-table-menu-sep" />
          <MenuItem icon={Trash2} label="Delete column" danger disabled={total <= 1} onClick={() => runMenu(deleteColumn(current, j))} />
        </div>
      );
    }
    const i = menu.index;
    const total = current.rows.length;
    const isHeaderRow = i === 0 && current.headerRow;
    return (
      <div className="wiki-table-menu" role="menu" style={style}>
        <MenuItem icon={ArrowUpToLine} label="Insert row above" onClick={() => runMenu(insertRow(current, i), { row: i, col: 0 })} />
        <MenuItem icon={ArrowDownToLine} label="Insert row below" onClick={() => runMenu(insertRow(current, i + 1), { row: i + 1, col: 0 })} />
        <div className="wiki-table-menu-sep" />
        <MenuItem icon={ArrowUp} label="Move up" disabled={i === 0} onClick={() => runMenu(moveRow(current, i, -1))} />
        <MenuItem icon={ArrowDown} label="Move down" disabled={i >= total - 1} onClick={() => runMenu(moveRow(current, i, 1))} />
        <div className="wiki-table-menu-sep" />
        <MenuItem
          icon={PanelTop}
          label={isHeaderRow ? 'Remove header row' : 'Set as header row'}
          onClick={() => runMenu(isHeaderRow ? { ...current, headerRow: false } : setHeaderRow(current, i))}
        />
        <div className="wiki-table-menu-sep" />
        <MenuItem icon={Trash2} label="Delete row" danger disabled={total <= 1} onClick={() => runMenu(deleteRow(current, i))} />
      </div>
    );
  };

  return (
    <div ref={rootRef} className="wiki-block wiki-table-block" style={lineVars}>
      <div className="wiki-table-block-controls">
        {onCopy ? (
          <button
            type="button"
            className="wiki-macro-block-icon-btn"
            title="Copy table"
            aria-label="Copy table"
            onMouseDown={(event) => event.preventDefault()}
            onClick={onCopy}
          >
            <Copy size={15} />
          </button>
        ) : null}
        <button
          type="button"
          className="wiki-macro-block-icon-btn"
          title="Delete table"
          aria-label="Delete table"
          onMouseDown={(event) => event.preventDefault()}
          onClick={onDelete}
        >
          <Trash2 size={15} />
        </button>
      </div>
      <div className="wiki-table-scroll">
        <table ref={tableRef} className="wiki-table-editor">
          <thead>
            <tr className="wiki-table-col-handles">
              <th className="wiki-table-corner" aria-hidden />
              {Array.from({ length: cols }, (_, j) => (
                <th key={j} className={`wiki-table-col-handle${selectedCol === j ? ' is-selected' : ''}`}>
                  {insertButton('col', j, 'start')}
                  <span className="wiki-table-col-tools">
                    <button
                      type="button"
                      data-wiki-table-grip
                      className="wiki-table-grip wiki-table-col-grip"
                      title="Column options"
                      aria-label={`Column ${j + 1} options`}
                      aria-haspopup="menu"
                      aria-expanded={selectedCol === j}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={(event) => openMenu('col', j, event.currentTarget)}
                    >
                      <GripHorizontal size={14} />
                    </button>
                    <button
                      type="button"
                      className="wiki-table-grip wiki-table-col-delete"
                      title="Delete column"
                      aria-label={`Delete column ${j + 1}`}
                      disabled={cols <= 1}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => runMenu(deleteColumn(dataRef.current, j))}
                    >
                      <Trash2 size={12} />
                    </button>
                  </span>
                  {j === cols - 1 ? insertButton('col', cols, 'end') : null}
                </th>
              ))}
            </tr>
          </thead>
          <tbody ref={bodyRef}>
            {data.rows.map((cells, i) => {
              const headerRow = i === 0 && data.headerRow;
              return (
                <tr key={i} className={headerRow ? 'is-header-row' : undefined}>
                  <td className={`wiki-table-row-handle${selectedRow === i ? ' is-selected' : ''}`}>
                    {insertButton('row', i, 'start')}
                    <button
                      type="button"
                      data-wiki-table-grip
                      className="wiki-table-grip wiki-table-row-grip"
                      title="Row options"
                      aria-label={`Row ${i + 1} options`}
                      aria-haspopup="menu"
                      aria-expanded={selectedRow === i}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={(event) => openMenu('row', i, event.currentTarget)}
                    >
                      <GripVertical size={14} />
                    </button>
                    {i === rowCount - 1 ? insertButton('row', rowCount, 'end') : null}
                  </td>
                  {cells.map((cell, j) => {
                    const header = headerRow || (j === 0 && data.headerColumn);
                    const classes = [
                      'wiki-table-cell',
                      header ? 'is-header' : '',
                      i === 0 ? 'is-first-row' : '',
                      i === rowCount - 1 ? 'is-last-row' : '',
                      j === 0 ? 'is-first-col' : '',
                      j === cols - 1 ? 'is-last-col' : '',
                      selectedCol === j || selectedRow === i ? 'is-selected' : '',
                    ]
                      .filter(Boolean)
                      .join(' ');
                    return (
                      <TableCell
                        key={j}
                        value={cell}
                        header={header}
                        align={data.align[j] ?? null}
                        className={classes}
                        placeholder={headerRow ? `Column ${j + 1}` : undefined}
                        registerRef={(el) => {
                          const key = `${i}:${j}`;
                          if (el) cellRefs.current.set(key, el);
                          else cellRefs.current.delete(key);
                        }}
                        onCommit={(value) => apply(setCell(dataRef.current, i, j, value))}
                        onKeyDown={onCellKeyDown(i, j)}
                        onPasteGrid={(clipboard) => {
                          const classified = classifyWikiClipboard(clipboard);
                          if (classified.kind !== 'table' || !classified.table) return false;
                          if (
                            classified.table.rows.length === 1 &&
                            (classified.table.rows[0]?.length ?? 0) <= 1
                          ) {
                            return false;
                          }
                          apply(applyTablePasteAt(dataRef.current, classified.table, i, j));
                          return true;
                        }}
                      />
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {renderMenu()}
    </div>
  );
}
