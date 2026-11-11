import { PointerSensor, useSensor, useSensors } from '@dnd-kit/core';

/** Shared pointer sensor — 8px activation distance (NG-757-P2). */
export function useKanbanDndSensors() {
  return useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
  );
}
