/** Default 8h working day; overridden via setDailyHoursMinutes from Working Calendar. */
let dailyHoursMinutes = 480;

export function setDailyHoursMinutes(minutes: number) {
  dailyHoursMinutes = minutes > 0 ? Math.round(minutes) : 480;
}

export function getDailyHoursMinutes(): number {
  return dailyHoursMinutes;
}

/**
 * Format minutes using working-day length. Always at most two units
 * (e.g. 1d 4h, 3h 10m, 45m).
 */
export function formatMinutes(
  minutes: number | null | undefined,
  opts?: { dailyHoursMinutes?: number; maxParts?: number },
): string {
  const m = Math.max(0, Math.round(minutes || 0));
  if (m === 0) return '0m';
  const dayLen = opts?.dailyHoursMinutes && opts.dailyHoursMinutes > 0
    ? opts.dailyHoursMinutes
    : dailyHoursMinutes;
  const maxParts = opts?.maxParts ?? 2;
  let rem = m;
  const d = Math.floor(rem / dayLen);
  rem %= dayLen;
  const h = Math.floor(rem / 60);
  const mins = rem % 60;
  const parts: string[] = [];
  if (d) parts.push(`${d}d`);
  if (h) parts.push(`${h}h`);
  if (mins) parts.push(`${mins}m`);
  return parts.slice(0, Math.max(1, Math.min(3, maxParts))).join(' ') || '0m';
}

/**
 * Parse d/h/m (decimals OK). Bare integer = minutes.
 * Examples: 1.5d → 1d*daily + 0.5*daily; 180m → 180; 3h 10m → 190.
 */
export function parseDurationToMinutes(
  value: string,
  dayLen: number = dailyHoursMinutes,
): number {
  const raw = value.trim();
  if (!raw) return 0;
  if (/^\d+$/.test(raw)) return Number(raw);

  const re = /(\d+(?:\.\d+)?)\s*([dhm])/gi;
  let match: RegExpExecArray | null;
  let minutes = 0;
  let matched = false;
  const seen = new Set<string>();
  while ((match = re.exec(raw)) !== null) {
    matched = true;
    const n = Number(match[1]);
    const unit = match[2].toLowerCase();
    if (seen.has(unit) || !Number.isFinite(n) || n < 0) return 0;
    seen.add(unit);
    if (unit === 'd') minutes += n * dayLen;
    else if (unit === 'h') minutes += n * 60;
    else minutes += n;
  }
  const leftover = raw.replace(/(\d+(?:\.\d+)?)\s*([dhm])/gi, '').replace(/\s+/g, '');
  if (!matched || leftover.length > 0) return 0;
  return Math.round(minutes);
}

export function formatWorkDateLabel(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
