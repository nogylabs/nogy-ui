/** Client-side next sprint name preview (`{boardName} - Sprint N`). */
export function collectSprintNumbers(boardName: string, names: string[]): number[] {
  const trimmedBoard = boardName.trim();
  const legacyRe = /^Sprint\s+(\d+)$/i;
  const escaped = trimmedBoard.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const prefixedRe = new RegExp(`^${escaped}\\s*-\\s*Sprint\\s+(\\d+)$`, 'i');
  const nums: number[] = [];

  for (const raw of names) {
    const name = raw.trim();
    const legacy = name.match(legacyRe);
    if (legacy) {
      nums.push(Number(legacy[1]));
      continue;
    }
    const prefixed = name.match(prefixedRe);
    if (prefixed) nums.push(Number(prefixed[1]));
  }

  return nums.filter((n) => Number.isFinite(n) && n > 0);
}

export function buildNextSprintName(boardName: string, existingNames: string[]): string {
  const nums = collectSprintNumbers(boardName, existingNames);
  const next = nums.length > 0 ? Math.max(...nums) + 1 : 1;
  return `${boardName.trim()} - Sprint ${next}`;
}

/** Default PLANNED sprint window (Q9.1): today → today + 2 weeks. */
export function defaultPlannedSprintDates(): { startDate: string; endDate: string } {
  const start = new Date();
  const end = new Date(start);
  end.setDate(end.getDate() + 14);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { startDate: iso(start), endDate: iso(end) };
}
