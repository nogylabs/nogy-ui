/** UserOrigin display labels (NG-708 / NG-713.3). */
export const USER_ORIGIN_OPTIONS = [
  { value: 'SELF_REGISTERED', label: 'Self-registered' },
  { value: 'INVITED', label: 'Invited' },
  { value: 'ADMIN_CREATED', label: 'Admin created' },
  { value: 'IMPORTED', label: 'Imported' },
  { value: 'SYSTEM', label: 'System' },
] as const;

export type UserOriginValue = (typeof USER_ORIGIN_OPTIONS)[number]['value'];

export function userOriginLabel(origin: string | null | undefined): string {
  if (!origin) return '—';
  return USER_ORIGIN_OPTIONS.find((o) => o.value === origin)?.label ?? origin;
}
