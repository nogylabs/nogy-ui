import * as LucideIcons from 'lucide-react';

export interface TypeSelectionPanelProps {
  activityTypes: any[];
  selectedTypeId: string | null;
  assignments: Array<{ activityTypeId: string }>;
  onSelectType: (typeId: string) => void;
}

export default function TypeSelectionPanel({
  activityTypes,
  selectedTypeId,
  assignments,
  onSelectType,
}: TypeSelectionPanelProps) {
  const renderIcon = (iconName: string) => {
    if (!iconName) return null;
    const IconComponent = (LucideIcons as any)[iconName];
    return IconComponent ? <IconComponent size={14} /> : null;
  };

  return (
    <div style={typesColumnStyle}>
      <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: '#111827' }}>Activity Types</h3>
      {activityTypes.map(type => {
        const hasAssignment = assignments.find(a => a.activityTypeId === type.id);

        return (
          <div
            key={type.id}
            onClick={() => onSelectType(type.id)}
            style={{
              ...typeItemStyle,
              background: selectedTypeId === type.id ? '#F0F9FF' : '#fff',
              borderColor: selectedTypeId === type.id ? '#6C8EBF' : '#EAECF0',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{
                display: 'inline-flex',
                width: 20,
                height: 20,
                borderRadius: 4,
                background: type.color || '#6C8EBF',
                color: '#fff',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
                {renderIcon(type.icon)}
              </span>
              <span style={{ fontWeight: 500, fontSize: 13 }}>{type.name}</span>
            </div>
            {hasAssignment && <span style={{ fontSize: 11, color: '#10B981' }}>✓</span>}
          </div>
        );
      })}
    </div>
  );
}

const typesColumnStyle: React.CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 8,
  padding: 16,
  background: 'var(--ng-surface-panel, #fff)',
  maxHeight: 600,
  overflowY: 'auto',
};

const typeItemStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: 10,
  border: '1px solid #EAECF0',
  borderRadius: 6,
  marginBottom: 8,
  cursor: 'pointer',
};
