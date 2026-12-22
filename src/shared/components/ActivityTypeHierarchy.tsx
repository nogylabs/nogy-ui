import { getLucideIconByName } from '../lib/lucideIcon';

type HierarchyType = {
  id: string;
  name: string;
  icon?: string | null;
  color?: string | null;
};

export type ActivityTypeHierarchyLevel = {
  level: number;
  assignments?: readonly { type: HierarchyType }[];
};

export default function ActivityTypeHierarchy({ levels }: { levels: readonly ActivityTypeHierarchyLevel[] }) {
  const sortedLevels = [...levels].sort((a, b) => b.level - a.level);

  return (
    <section
      aria-label="Activity type hierarchy"
      style={{
        padding: 12,
        background: 'var(--ng-surface-chrome, #F9FAFB)',
        border: '1px solid var(--ng-border, #EAECF0)',
        borderRadius: 6,
        color: 'var(--ng-fg, #344054)',
      }}
    >
      <div style={{ fontWeight: 500, marginBottom: 12, fontSize: 13 }}>Hierarchy:</div>
      {sortedLevels.map(({ level, assignments }) => (
        <div key={level} style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--ng-fg-muted, #667085)', marginBottom: 4 }}>
            Level {level}:
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {assignments?.map(({ type }) => {
              const Icon = getLucideIconByName(type.icon);
              return (
                <span
                  key={type.id}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 8px',
                    background: 'var(--ng-surface-panel, #fff)',
                    border: '1px solid var(--ng-border, #EAECF0)', borderRadius: 4, fontSize: 12,
                  }}
                >
                  {Icon ? <Icon size={16} color={type.color || undefined} aria-hidden /> : null}
                  <span>{type.name}</span>
                </span>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}
