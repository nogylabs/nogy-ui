import ScreenMappingTable from '../../activity-screens/components/ScreenMappingTable';
import ScreenFieldsPreviewModal from '../../activity-screens/components/ScreenFieldsPreviewModal';
import { useState } from 'react';

type ActivityType = {
  id: string;
  key: string;
  name: string;
  icon: string;
  color: string;
};

type ScreenRow = {
  id: string;
  name: string;
  fields?: Array<{
    required?: boolean;
    field?: { id: string; name: string; type?: string; isSystem?: boolean };
  }>;
};

type ScreenMapping = {
  activityTypeId: string;
  screenId: string;
};

type Props = {
  activityTypes: ActivityType[];
  screens: ScreenRow[];
  mappings: ScreenMapping[];
  onChange: (mappings: ScreenMapping[]) => void;
};

export function allScreensMapped(types: ActivityType[], mappings: ScreenMapping[]): boolean {
  if (types.length === 0) return false;
  return types.every((t) => mappings.some((m) => m.activityTypeId === t.id && m.screenId));
}

export default function TypeSchemeScreenMapStep({
  activityTypes,
  screens,
  mappings,
  onChange,
}: Props) {
  const [preview, setPreview] = useState<{
    screenName: string;
    fields: Array<{
      id: string;
      name: string;
      type?: string;
      isSystem?: boolean;
      required?: boolean;
    }>;
  } | null>(null);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: 1, minHeight: 0 }}>
      <div>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: '#111827' }}>
          Map new types to screens
        </h3>
        <p style={{ margin: '6px 0 0', fontSize: 13, color: '#667085', lineHeight: 1.5 }}>
          Choose which screen each new type uses. Eye opens a read-only field preview.
        </p>
      </div>
      <ScreenMappingTable
        activityTypes={activityTypes}
        screens={screens}
        mappings={mappings}
        onUpdateMapping={(activityTypeId, screenId) => {
          const rest = mappings.filter((m) => m.activityTypeId !== activityTypeId);
          onChange(screenId ? [...rest, { activityTypeId, screenId }] : rest);
        }}
        onPreviewScreen={(screenId) => {
          const screen = screens.find((s) => s.id === screenId);
          if (!screen) return;
          setPreview({
            screenName: screen.name,
            fields: (screen.fields || [])
              .map((row) => ({
                id: row.field?.id || '',
                name: row.field?.name || 'Field',
                type: row.field?.type,
                isSystem: row.field?.isSystem,
                required: row.required,
              }))
              .filter((f) => f.id),
          });
        }}
        compact
      />
      <ScreenFieldsPreviewModal
        isOpen={Boolean(preview)}
        screenName={preview?.screenName || ''}
        fields={preview?.fields || []}
        onClose={() => setPreview(null)}
      />
    </div>
  );
}
