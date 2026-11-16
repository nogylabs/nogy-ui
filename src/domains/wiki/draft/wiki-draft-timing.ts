/** NG-774-P2 — client timings from P1 /client-config (Q774.8). */

export type WikiDraftTimings = {
  localIdleMs: number;
  serverIdleMs: number;
  maxUnsavedMs: number;
  heartbeatMs: number;
  leaseTtlMs: number;
  inactiveReleaseMs: number;
};

export const DEFAULT_WIKI_DRAFT_TIMINGS: WikiDraftTimings = {
  localIdleMs: 500,
  serverIdleMs: 30_000,
  maxUnsavedMs: 60_000,
  heartbeatMs: 30_000,
  leaseTtlMs: 120_000,
  inactiveReleaseMs: 300_000,
};

export function timingsFromEnvBootstrap(): WikiDraftTimings {
  const env = (window as any)._env_ || {};
  const read = (key: string, fallback: number) => {
    const n = Number(env[key]);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
  };
  return {
    localIdleMs: read('WIKI_DRAFT_LOCAL_IDLE_MS', DEFAULT_WIKI_DRAFT_TIMINGS.localIdleMs),
    serverIdleMs: read('WIKI_DRAFT_AUTOSAVE_IDLE_MS', DEFAULT_WIKI_DRAFT_TIMINGS.serverIdleMs),
    maxUnsavedMs: read('WIKI_DRAFT_MAX_UNSAVED_MS', DEFAULT_WIKI_DRAFT_TIMINGS.maxUnsavedMs),
    heartbeatMs: read('WIKI_EDIT_HEARTBEAT_MS', DEFAULT_WIKI_DRAFT_TIMINGS.heartbeatMs),
    leaseTtlMs: read('WIKI_EDIT_LEASE_TTL_MS', DEFAULT_WIKI_DRAFT_TIMINGS.leaseTtlMs),
    inactiveReleaseMs: read(
      'WIKI_EDIT_INACTIVE_RELEASE_MS',
      DEFAULT_WIKI_DRAFT_TIMINGS.inactiveReleaseMs
    ),
  };
}
