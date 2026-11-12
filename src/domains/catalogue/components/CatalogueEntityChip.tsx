import type { CSSProperties } from 'react';
import type { CatalogueKind } from '../api/catalogue.api';
import CatalogueTypeIcon, { catalogueKindMeta } from './CatalogueTypeIcon';

type Props = {
  kind: CatalogueKind;
  name: string;
  onClick?: () => void;
  compact?: boolean;
};

/** Icon + name chip; click navigates/switches to that entity’s detail panel. */
export default function CatalogueEntityChip({ kind, name, onClick, compact }: Props) {
  const meta = catalogueKindMeta(kind);
  const interactive = Boolean(onClick);
  return (
    <button
      type="button"
      disabled={!interactive}
      onClick={onClick}
      title={name}
      style={{
        ...chipStyle,
        cursor: interactive ? 'pointer' : 'default',
        opacity: interactive ? 1 : 0.95,
        padding: compact ? '3px 8px 3px 4px' : '4px 10px 4px 4px',
      }}
    >
      <CatalogueTypeIcon kind={kind} size={compact ? 12 : 14} box={compact ? 22 : 26} />
      <span style={{ fontSize: compact ? 12 : 13, fontWeight: 500, color: 'var(--ng-text, #0f172a)' }}>
        {name}
      </span>
      <span style={{ fontSize: 10, color: meta.color, fontWeight: 600, textTransform: 'uppercase' }}>
        {meta.label.slice(0, 1)}
      </span>
    </button>
  );
}

const chipStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  border: '1px solid var(--ng-border, #e2e8f0)',
  borderRadius: 999,
  background: 'var(--ng-surface, #fff)',
  maxWidth: '100%',
};
