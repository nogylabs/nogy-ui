/** NG-604 Ph0 — safe sprint date range label (never "Invalid Date"). */
export function formatSprintDateRange(start?: string, end?: string): string | null {
  const fmt = (iso: string | undefined): string | null => {
    if (!iso?.trim()) return null;
    const ymd = iso.trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
    const d = new Date(`${ymd}T12:00:00`);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const fs = fmt(start);
  const fe = fmt(end);

  if (fs && fe) return `${fs} – ${fe}`;
  if (fs) return fs;
  if (fe) return fe;
  if (start?.trim() || end?.trim()) return 'No dates defined';
  return null;
}
