import type { FieldConfiguration } from '../components/ScreenField/SortableScreenField';

export type ScreenFieldLayoutPayload = {
  creationDefaultValue?: string | null;
  creationRequiredTo?: string | null;
  creationHideTo?: string | null;
  viewHideTo?: string | null;
  viewEditableBy?: string | null;
};

export function layoutSettingsToFieldConfiguration(layout: ScreenFieldLayoutPayload | null | undefined): FieldConfiguration {
  return {
    defaultValue: layout?.creationDefaultValue ?? '',
    requiredTo: layout?.creationRequiredTo === 'Everyone' ? 'everyone' : 'none',
    hideToCreation: layout?.creationHideTo === 'All' ? 'all' : 'none',
    hideToView: layout?.viewHideTo === 'All' ? 'all' : 'none',
    editableBy: layout?.viewEditableBy === 'None' ? 'none' : 'all',
  };
}

export function fieldConfigurationToLayout(config: FieldConfiguration): ScreenFieldLayoutPayload {
  return {
    creationDefaultValue: config.defaultValue || null,
    creationRequiredTo: config.requiredTo === 'everyone' ? 'Everyone' : 'None',
    creationHideTo: config.hideToCreation === 'all' ? 'All' : 'None',
    viewHideTo: config.hideToView === 'all' ? 'All' : 'None',
    viewEditableBy: config.editableBy === 'none' ? 'None' : 'All',
  };
}

export function buildFieldConfigurationsFromScreenFields(
  fields: Array<{ field: { id: string }; layoutSettings?: ScreenFieldLayoutPayload | null }>,
): Record<string, FieldConfiguration> {
  const out: Record<string, FieldConfiguration> = {};
  for (const row of fields) {
    if (row.layoutSettings) {
      out[row.field.id] = layoutSettingsToFieldConfiguration(row.layoutSettings);
    }
  }
  return out;
}