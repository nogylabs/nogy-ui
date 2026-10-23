import AvailableFieldItem from '../../activity-screens/components/ScreenField/AvailableFieldItem';

type ScreenField = { id: string; key: string; name: string; type: string };

export default function FormFieldPicker({
  available,
  selectedIds,
  onAdd,
}: {
  available: ScreenField[];
  selectedIds: string[];
  onAdd: (field: ScreenField) => void;
}) {
  const remaining = available.filter((field) => !selectedIds.includes(field.id) && field.key !== 'SUMMARY');
  return (
    <div>
      <h3 style={{ fontSize: 14, fontWeight: 600, margin: '0 0 8px' }}>Available fields</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {remaining.length === 0 ? <div style={{ color: '#667085', fontSize: 13 }}>Every allowed screen field is on the form.</div> : null}
        {remaining.map((field) => (
          <AvailableFieldItem
            key={field.id}
            field={{ ...field, isSystem: false }}
            onAdd={() => onAdd(field)}
          />
        ))}
      </div>
    </div>
  );
}
