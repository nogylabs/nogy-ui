export type RailDetailField = {
  fieldId: string;
  fieldName: string;
  fieldKey: string;
  fieldType: string;
  isSystem: boolean;
  value?: unknown;
  isEditable?: boolean;
  required?: boolean;
};

const RAIL_MANAGED_KEYS = new Set(['ASSIGNEE', 'REPORTER', 'PARENT', 'LABELS', 'PRIORITY']);

/** Calculated SLA fields pinned under Status on service requests. */
export function getSlaPropertyFields<T extends RailDetailField>(fields: T[]): T[] {
  return fields.filter((field) => field.fieldType === 'SLA');
}

export function isRailManagedFieldKey(field: RailDetailField): boolean {
  const key = field.fieldKey?.toUpperCase();
  if (key && RAIL_MANAGED_KEYS.has(key)) return true;
  const name = field.fieldName?.trim().toLowerCase();
  return name === 'assignee' || name === 'reporter' || name === 'parent' || name === 'labels';
}

export function fieldNormalized(field: RailDetailField): string {
  return `${field.fieldKey} ${field.fieldName}`.toLowerCase();
}

export function isPlanningStartField(field: RailDetailField): boolean {
  if (field.fieldKey === 'START_DATE') return true;
  const n = fieldNormalized(field);
  return n.includes('start') && n.includes('date');
}

export function isPlanningDueField(field: RailDetailField): boolean {
  if (field.fieldKey === 'DUE_DATE') return true;
  const n = fieldNormalized(field);
  return (n.includes('due') || n.includes('end')) && n.includes('date');
}

export function isDateFieldType(field: RailDetailField): boolean {
  return field.fieldType === 'DATE' || field.fieldType === 'DATETIME';
}

/** Non-system custom fields on screen, in API order (below Reporter). */
export function getAdditionalPropertyFields<T extends RailDetailField>(fields: T[]): T[] {
  return fields.filter(
    (field) =>
      !field.isSystem &&
      field.fieldType !== 'SLA' &&
      field.fieldName !== 'Summary' &&
      field.fieldName !== 'Description' &&
      !isRailManagedFieldKey(field),
  );
}

/** DATE fields on screen after Start/Due, in screen order. */
export function getExtraPlanningDateFields<T extends RailDetailField>(fields: T[]): T[] {
  return fields.filter(
    (field) =>
      isDateFieldType(field) &&
      !isPlanningStartField(field) &&
      !isPlanningDueField(field) &&
      field.fieldName !== 'Summary' &&
      field.fieldName !== 'Description',
  );
}

export function toDateInputValue(value: string | Date | null | undefined): string {
  if (!value) return '';
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().slice(0, 10);
}
