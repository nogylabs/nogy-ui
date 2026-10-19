import { isPlanningDueField, isPlanningStartField, toDateInputValue } from './activity-rail-fields';

/** NG-402: PATCH responses omit `fields[]`; merge optimistic value for rail selectors. */
export function mergeActivityFieldValue<T extends { fields?: Array<{ fieldId: string; value: unknown }> }>(
  activity: T,
  fieldId: string,
  value: unknown,
): T {
  if (!activity?.fields?.length) return activity;
  return {
    ...activity,
    fields: activity.fields.map((field) =>
      field.fieldId === fieldId ? { ...field, value } : field,
    ),
  };
}

/** Sync native `startDate` / `dueDate` column into matching screen field rows. */
export function mergeNativePlanningDate(
  activity: Record<string, unknown>,
  which: 'startDate' | 'dueDate',
  raw: string | null,
): Record<string, unknown> {
  const ymd = raw ? String(raw).slice(0, 10) : null;
  const next: Record<string, unknown> = { ...activity, [which]: ymd };
  const fields = next.fields;
  if (!Array.isArray(fields)) return next;
  const match = which === 'startDate' ? isPlanningStartField : isPlanningDueField;
  next.fields = fields.map((field) => {
    if (!field || typeof field !== 'object') return field;
    const row = field as { fieldId?: string; fieldKey?: string; fieldName?: string; value?: unknown };
    return match(row as Parameters<typeof isPlanningStartField>[0])
      ? { ...row, value: ymd }
      : field;
  });
  return next;
}

export function planningDateYmdFromActivity(
  which: 'startDate' | 'dueDate',
  activity: { startDate?: unknown; dueDate?: unknown },
): string {
  const raw = which === 'startDate' ? activity.startDate : activity.dueDate;
  return toDateInputValue(raw as string | Date | null | undefined);
}
