/** Cross-surface sync when the activity detail panel/modal saves (NG-401 Phase G). */

export type ActivityUpdatedDetail = {
  activityId: string;
};

const EVENT_NAME = 'nogira:activity-updated';

export function emitActivityUpdated(detail: ActivityUpdatedDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<ActivityUpdatedDetail>(EVENT_NAME, { detail }));
}

export function subscribeActivityUpdated(
  handler: (detail: ActivityUpdatedDetail) => void,
): () => void {
  if (typeof window === 'undefined') return () => {};
  const listener = (event: Event) => {
    handler((event as CustomEvent<ActivityUpdatedDetail>).detail);
  };
  window.addEventListener(EVENT_NAME, listener);
  return () => window.removeEventListener(EVENT_NAME, listener);
}
