import { useEffect, useMemo, useRef, useState } from 'react';
import type { SlashCommandOption } from '../../../shared/rich-document/slash/slash-command-types';
import {
  catalogCategoryLabel,
  getWikiInsertionCatalog,
} from '../utils/wiki-insertion-catalog';
import type { InsertionCatalogEntry } from '../blocks/registry/macro-definition';
import { wikiInsertionIcon } from '../utils/wiki-insertion-icons';

type Props = {
  open: boolean;
  anchorRect: DOMRect | null;
  filterText?: string;
  /** When set (toolbar menu), show an inline search box. Slash mode uses caret filterText. */
  searchable?: boolean;
  onPickCommand: (command: SlashCommandOption) => void;
  onClose: () => void;
};

function matchesEntry(entry: InsertionCatalogEntry, q: string): boolean {
  if (!q) return true;
  return (
    entry.id.includes(q) ||
    entry.label.toLowerCase().includes(q) ||
    entry.description.toLowerCase().includes(q) ||
    entry.keywords.some((kw) => kw.toLowerCase().includes(q))
  );
}

export default function WikiComponentPicker({
  open,
  anchorRect,
  filterText = '',
  searchable = false,
  onPickCommand,
  onClose,
}: Props) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    setSelectedIndex(0);
    if (searchable) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open, searchable, filterText]);

  const effectiveQuery = (searchable ? query : filterText).trim().toLowerCase();

  const filtered = useMemo(() => {
    return getWikiInsertionCatalog().filter((entry) => matchesEntry(entry, effectiveQuery));
  }, [effectiveQuery]);

  const grouped = useMemo(() => {
    const map = new Map<string, InsertionCatalogEntry[]>();
    for (const entry of filtered) {
      const label = catalogCategoryLabel(entry.category);
      const list = map.get(label) ?? [];
      list.push(entry);
      map.set(label, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (filtered.length === 0) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => (i + 1) % filtered.length);
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => (i - 1 + filtered.length) % filtered.length);
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const entry = filtered[selectedIndex];
        if (entry) {
          onPickCommand({
            id: entry.id,
            label: entry.label,
            description: entry.description,
          });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [filtered, onClose, onPickCommand, open, selectedIndex]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open, onClose]);

  if (!open || !anchorRect) return null;

  const viewportH = window.innerHeight;
  const menuHeight = 360;
  const belowTop = anchorRect.bottom + 6;
  const placeAbove = belowTop + menuHeight > viewportH - 12;
  const top = placeAbove ? Math.max(12, anchorRect.top - menuHeight - 6) : belowTop;

  let flatIndex = 0;

  return (
    <div
      ref={rootRef}
      className="wiki-component-picker"
      role="listbox"
      aria-label="Insert component"
      style={{
        position: 'fixed',
        left: Math.max(12, Math.min(anchorRect.left, window.innerWidth - 372)),
        top,
        zIndex: 1300,
        width: 360,
        maxHeight: menuHeight,
        overflowY: 'auto',
      }}
    >
      {searchable ? (
        <div className="wiki-component-picker-search">
          <input
            ref={inputRef}
            type="search"
            value={query}
            placeholder="Search components…"
            aria-label="Search components"
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
          />
        </div>
      ) : null}
      {filtered.length === 0 ? (
        <div className="wiki-component-picker-empty">No matching components</div>
      ) : (
        grouped.map(([category, entries]) => (
          <div key={category} className="wiki-component-picker-group">
            <div className="wiki-component-picker-group-label">{category}</div>
            {entries.map((entry) => {
              const index = flatIndex++;
              const selected = index === selectedIndex;
              const Icon = wikiInsertionIcon(entry.id);
              return (
                <button
                  key={entry.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`wiki-component-picker-item${selected ? ' is-selected' : ''}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setSelectedIndex(index)}
                  onClick={() =>
                    onPickCommand({
                      id: entry.id,
                      label: entry.label,
                      description: entry.description,
                    })
                  }
                >
                  <span className="wiki-component-picker-item-icon" aria-hidden>
                    <Icon size={16} />
                  </span>
                  <span className="wiki-component-picker-item-text">
                    <span className="wiki-component-picker-item-title">{entry.label}</span>
                    <span className="wiki-component-picker-item-sub">{entry.description}</span>
                  </span>
                </button>
              );
            })}
          </div>
        ))
      )}
    </div>
  );
}
