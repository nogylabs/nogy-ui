import { useEffect, useState } from 'react';
import { fetchBoardSprints } from '../api/scrum-api';

type BoardRow = { id: string; type: string };

/** Per SCRUM board id — whether an ACTIVE sprint exists (sidebar / Home → Boards tab hints). */
export function useScrumBoardActiveSprintMap(boards: BoardRow[]): Map<string, boolean> {
  const [map, setMap] = useState<Map<string, boolean>>(new Map());

  useEffect(() => {
    const scrumBoards = (Array.isArray(boards) ? boards : []).filter((b) => b.type === 'SCRUM');
    if (scrumBoards.length === 0) {
      setMap(new Map());
      return;
    }

    let cancelled = false;
    void Promise.all(
      scrumBoards.map(async (b) => {
        try {
          const sprints = await fetchBoardSprints(b.id);
          return [b.id, sprints.some((s) => s.status === 'ACTIVE')] as const;
        } catch {
          return [b.id, false] as const;
        }
      }),
    ).then((entries) => {
      if (!cancelled) setMap(new Map(entries));
    });

    return () => {
      cancelled = true;
    };
  }, [boards]);

  return map;
}
