import { useEffect, useMemo, useState } from 'react';
import FilterOptionMultiSelector from '../../../../shared/components/FilterOptionMultiSelector';
import { getToken } from '../../../../shared/lib/auth';
import {
  CARD_EXTRA_FIELDS_MAX,
  isCardFieldSelectable,
  type BoardCardExtraFieldsV1,
} from '../lib/board-card-extra-fields';
import { getRuntimeApiBase } from '../../../../shared/lib/runtime-api-base';

type FieldOption = {
  id: string;
  key: string;
  name: string;
  type: string;
};

type Props = {
  workspaceId: string;
  value: BoardCardExtraFieldsV1;
  onChange: (next: BoardCardExtraFieldsV1) => void;
};

/** NG-743 — searchable field picker (Search More-fields chrome), max 3; all scheme fields except standard layout keys. */
export default function BoardCardExtraFieldsPicker({ workspaceId, value, onChange }: Props) {
  const [fields, setFields] = useState<FieldOption[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const token = getToken();
        const base = getRuntimeApiBase();
        const res = await fetch(`${base}/api/workspaces/${workspaceId}/field-scheme`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          credentials: 'include',
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const rows: FieldOption[] = [];
        const schemeFields = data?.fields ?? data?.fieldScheme?.fields ?? [];
        for (const row of Array.isArray(schemeFields) ? schemeFields : []) {
          const f = row.field ?? row;
          if (!f?.id) continue;
          if (!isCardFieldSelectable(f.key)) continue;
          rows.push({
            id: f.id,
            key: f.key || '',
            name: f.name || f.key || 'Field',
            type: f.type || '',
          });
        }
        rows.sort((a, b) => a.name.localeCompare(b.name));
        if (!cancelled) setFields(rows);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  const options = useMemo(
    () =>
      fields.map((f) => ({
        id: f.id,
        label: f.name,
      })),
    [fields],
  );

  // Keep display order = selection order; drop stale ids if scheme changed.
  const knownIds = useMemo(() => new Set(fields.map((f) => f.id)), [fields]);
  const selectedIds = useMemo(
    () => value.fieldIds.filter((id) => knownIds.has(id)).slice(0, CARD_EXTRA_FIELDS_MAX),
    [value.fieldIds, knownIds],
  );

  return (
    <div style={{ marginTop: 16 }}>
      <div style={{ fontSize: 14, fontWeight: 600, color: '#111827' }}>Card fields</div>
      <div style={{ fontSize: 12, color: '#667085', marginTop: 4, marginBottom: 10, lineHeight: 1.45 }}>
        Search and pick up to {CARD_EXTRA_FIELDS_MAX} fields to show on each card between the summary and assignee.
        Empty values show as None.
      </div>
      {loading ? (
        <div style={{ fontSize: 12, color: '#98A2B3' }}>Loading fields…</div>
      ) : options.length === 0 ? (
        <div style={{ fontSize: 12, color: '#667085' }}>No selectable fields in this workspace scheme.</div>
      ) : (
        <FilterOptionMultiSelector
          options={options}
          value={selectedIds}
          onChange={(ids) => onChange({ version: 1, fieldIds: ids.slice(0, CARD_EXTRA_FIELDS_MAX) })}
          placeholder="Select fields…"
          searchPlaceholder="Search fields by name"
          aria-label="Card fields"
          maxSelected={CARD_EXTRA_FIELDS_MAX}
          maxResults={80}
        />
      )}
      {selectedIds.length > 0 ? (
        <div style={{ marginTop: 8, fontSize: 11, color: '#98A2B3' }}>
          {selectedIds.length}/{CARD_EXTRA_FIELDS_MAX} selected
        </div>
      ) : null}
    </div>
  );
}
