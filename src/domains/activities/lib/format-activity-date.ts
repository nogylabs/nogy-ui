const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * Local calendar date as YYYY-MM-DD (activity detail surfaces).
 */
export function formatLocalDateYmd(value: string | null | undefined): string {
  if (!value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return `${parsed.getFullYear()}-${pad2(parsed.getMonth() + 1)}-${pad2(parsed.getDate())}`;
}

/**
 * Local date and time as YYYY-MM-DD HH:mm:ss (wiki history timestamps).
 */
export function formatLocalDateTimeYmdHms(value: string | null | undefined): string {
  if (!value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return `${formatLocalDateYmd(value)} ${pad2(parsed.getHours())}:${pad2(parsed.getMinutes())}:${pad2(parsed.getSeconds())}`;
}
