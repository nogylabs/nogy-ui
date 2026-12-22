import FieldCustomizationModal from '../../../shared/components/FieldCustomizationModal';
import { buildConfigureColumnsFieldList } from '../lib/activityTableColumns';

type FieldDefinition = {
  id: string;
  key: string;
  name: string;
  type: string;
  isSystem: boolean;
};

type FieldCustomizationModalProps = {
  availableFields: FieldDefinition[];
  selectedFields: string[];
  onSave: (fields: string[]) => void;
  onClose: () => void;
  /** e.g. Search global list includes Workspace first. */
  leadingColumns?: string[];
};

export default function ActivityFieldCustomizationModal({
  availableFields,
  selectedFields,
  onSave,
  onClose,
  leadingColumns = [],
}: FieldCustomizationModalProps) {
  return (
    <FieldCustomizationModal
      columnNames={buildConfigureColumnsFieldList({
        leadingColumns,
        availableFieldNames: availableFields.map((f) => f.name),
      })}
      selectedFields={selectedFields}
      onSave={onSave}
      onClose={onClose}
      description="Select which columns to display in the activities table. Checked columns stay at the top."
    />
  );
}
