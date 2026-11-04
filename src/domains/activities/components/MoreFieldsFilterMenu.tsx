import { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import { activityActionsMenuPanelStyle } from './activity-actions-menu.constants';
import type { MoreFilterFieldOption } from '../lib/moreFilterFields';

type Props = {
  options: MoreFilterFieldOption[];
  selectedTokens: string[];
  onChange: (next: string[]) => void;
};

/** Actions-style ▾ menu to add/remove extra Search filters (NG-740). */
export default function MoreFieldsFilterMenu({ options, selectedTokens, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selectedSet = useMemo(() => new Set(selectedTokens), [selectedTokens]);

  const needle = query.trim().toLowerCase();
  const visible = needle
    ? options.filter(
        (f) =>
          f.label.toLowerCase().includes(needle) ||
          f.token.toLowerCase().includes(needle) ||
          (f.description || '').toLowerCase().includes(needle),
      )
    : options;

  const toggle = (token: string) => {
    if (selectedSet.has(token)) onChange(selectedTokens.filter((x) => x !== token));
    else onChange([...selectedTokens, token]);
  };

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <div style={{ position: 'relative', flexShrink: 0 }}>
      <ActionButton
        text="More fields"
        icon={ChevronDown}
        color="gray"
        enabled
        onClick={() => setOpen((v) => !v)}
        title="Add additional filter fields"
      />
      {open ? (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 1000 }} onClick={close} />
          <div
            style={{
              ...activityActionsMenuPanelStyle,
              position: 'absolute',
              top: '100%',
              right: 0,
              marginTop: 8,
              zIndex: 1001,
              width: 300,
              padding: 12,
            }}
            role="dialog"
            aria-label="More filter fields"
          >
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search fields"
              style={searchStyle}
              autoFocus
            />
            <div style={{ maxHeight: 320, overflowY: 'auto' }}>
              {visible.length === 0 ? (
                <div style={{ fontSize: 13, color: '#667085', padding: '8px 0' }}>No fields match that search.</div>
              ) : null}
              {visible.map((field) => (
                <label
                  key={field.token}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    padding: '8px 4px',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selectedSet.has(field.token)}
                    onChange={() => toggle(field.token)}
                    style={{ marginTop: 2 }}
                  />
                  <span>
                    <span style={{ display: 'block', fontSize: 14, fontWeight: 600, color: '#101828' }}>
                      {field.label}
                    </span>
                    {field.description ? (
                      <span style={{ display: 'block', fontSize: 12, color: '#667085', marginTop: 2 }}>
                        {field.description}
                      </span>
                    ) : null}
                  </span>
                </label>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

const searchStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  marginBottom: 8,
  padding: '8px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  fontSize: 14,
  outline: 'none',
};
