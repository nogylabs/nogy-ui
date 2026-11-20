export type OverlapLayoutInput = {
  id: string;
  startMinute: number;
  endMinute: number;
};

export type OverlapLayoutResult = OverlapLayoutInput & {
  columnIndex: number;
  columnCount: number;
};

const MAX_VISIBLE_COLUMNS = 2;

function overlaps(a: OverlapLayoutInput, b: OverlapLayoutInput): boolean {
  return a.startMinute < b.endMinute && b.startMinute < a.endMinute;
}

/** Cluster events that overlap (transitively) and assign column indices within each cluster. */
export function layoutCalendarOverlaps(events: OverlapLayoutInput[]): OverlapLayoutResult[] {
  if (!events.length) return [];

  const sorted = [...events].sort(
    (a, b) => a.startMinute - b.startMinute || a.endMinute - b.endMinute || a.id.localeCompare(b.id),
  );

  const clusters: OverlapLayoutInput[][] = [];
  for (const ev of sorted) {
    const touching = clusters.filter((cluster) => cluster.some((c) => overlaps(c, ev)));
    if (!touching.length) {
      clusters.push([ev]);
      continue;
    }
    const merged = [ev];
    for (const cluster of touching) {
      merged.push(...cluster);
      const idx = clusters.indexOf(cluster);
      if (idx >= 0) clusters.splice(idx, 1);
    }
    clusters.push(merged);
  }

  let mergedAgain = true;
  while (mergedAgain) {
    mergedAgain = false;
    for (let i = 0; i < clusters.length; i++) {
      for (let j = i + 1; j < clusters.length; j++) {
        if (clusters[i].some((a) => clusters[j].some((b) => overlaps(a, b)))) {
          clusters[i] = [...clusters[i], ...clusters[j]];
          clusters.splice(j, 1);
          mergedAgain = true;
          break;
        }
      }
      if (mergedAgain) break;
    }
  }

  const results: OverlapLayoutResult[] = [];

  for (const cluster of clusters) {
    const colEnds: number[] = [];
    const assigned: Array<OverlapLayoutInput & { columnIndex: number }> = [];
    const clusterSorted = [...cluster].sort(
      (a, b) => a.startMinute - b.startMinute || a.endMinute - b.endMinute,
    );

    for (const ev of clusterSorted) {
      let col = colEnds.findIndex((end) => end <= ev.startMinute);
      if (col === -1) {
        col = colEnds.length;
        colEnds.push(ev.endMinute);
      } else {
        colEnds[col] = ev.endMinute;
      }
      assigned.push({ ...ev, columnIndex: col });
    }

    const columnCount = Math.max(1, colEnds.length);
    for (const row of assigned) {
      results.push({ ...row, columnCount });
    }
  }

  return results;
}

export function splitVisibleAndOverflow<T extends OverlapLayoutResult>(
  laidOut: T[],
): { visible: T[]; overflow: T[] } {
  const visible = laidOut.filter((e) => e.columnIndex < MAX_VISIBLE_COLUMNS);
  const overflow = laidOut.filter((e) => e.columnIndex >= MAX_VISIBLE_COLUMNS);
  return { visible, overflow };
}

/**
 * Column count for painting visible events after overflow split.
 * Uses only columns present among visibles (1–MAX_VISIBLE), not the full
 * cluster columnCount (which would leave empty space beside +N).
 */
export function visibleColumnCount(visible: Array<{ columnIndex: number }>): number {
  if (!visible.length) return 1;
  const maxIdx = Math.max(...visible.map((e) => e.columnIndex));
  return Math.max(1, Math.min(MAX_VISIBLE_COLUMNS, maxIdx + 1));
}

export { MAX_VISIBLE_COLUMNS };