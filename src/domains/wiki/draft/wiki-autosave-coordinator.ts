/** NG-774-P2 — hybrid autosave: memory → IDB → shared server draft. */

import {
  WikiDraftApiError,
  acquireWikiEditLease,
  discardWikiPageDraft,
  fetchWikiDraftClientConfig,
  fetchWikiEditLease,
  fetchWikiPageDraft,
  putWikiPageDraft,
  releaseWikiEditLease,
  renewWikiEditLease,
  type WikiDraftDto,
  type WikiEditLeaseDto,
} from '../api/wiki-api';
import {
  deleteWikiDraftIdbSnapshot,
  putWikiDraftIdbSnapshot,
  type WikiDraftIdbSnapshot,
} from './wiki-draft-idb';
import {
  getWikiEditorUserId,
  newWikiEditSessionId,
  type WikiDraftSaveStatus,
} from './wiki-draft-identities';
import {
  DEFAULT_WIKI_DRAFT_TIMINGS,
  timingsFromEnvBootstrap,
  type WikiDraftTimings,
} from './wiki-draft-timing';

export type WikiAutosaveCoordinatorOptions = {
  workspaceId: string;
  pageId: string;
  publishedVersion: number;
  getMarkdown: () => string;
  onStatus?: (status: WikiDraftSaveStatus) => void;
  onLease?: (lease: WikiEditLeaseDto | null) => void;
  onDraft?: (draft: WikiDraftDto | null) => void;
  onRecoveryOffer?: (local: WikiDraftIdbSnapshot, server: WikiDraftDto | null) => void;
};

export class WikiAutosaveCoordinator {
  private readonly opts: WikiAutosaveCoordinatorOptions;
  private enabled = true;
  private timings: WikiDraftTimings = { ...DEFAULT_WIKI_DRAFT_TIMINGS };
  private sessionId = newWikiEditSessionId();
  private userId: string | null = null;
  private fencingToken: number | null = null;
  private draftVersion: number | null = null;
  private basePublishedVersion: number | null = null;
  private publishedVersion: number;
  private localChangeSeq = 0;
  private lastAckedLocalSeq = 0;
  private dirty = false;
  private inFlight = false;
  private coalesce = false;
  private disposed = false;
  private hasLease = false;
  private localTimer: ReturnType<typeof setTimeout> | null = null;
  private serverTimer: ReturnType<typeof setTimeout> | null = null;
  private maxAgeTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private dirtySince: number | null = null;
  private status: WikiDraftSaveStatus = 'idle';

  constructor(opts: WikiAutosaveCoordinatorOptions) {
    this.opts = opts;
    this.publishedVersion = opts.publishedVersion;
  }

  getSessionId() {
    return this.sessionId;
  }

  getFencingToken() {
    return this.fencingToken;
  }

  getDraftVersion() {
    return this.draftVersion;
  }

  getPublishedVersion() {
    return this.publishedVersion;
  }

  isLifecycleEnabled() {
    return this.enabled;
  }

  isHolder() {
    return this.hasLease;
  }

  private setStatus(s: WikiDraftSaveStatus) {
    this.status = s;
    this.opts.onStatus?.(s);
  }

  async start(): Promise<{ lease: WikiEditLeaseDto; draft: WikiDraftDto | null }> {
    this.userId = getWikiEditorUserId();
    try {
      const cfg = await fetchWikiDraftClientConfig();
      this.enabled = cfg.enabled;
      this.timings = cfg.timings;
    } catch {
      this.timings = timingsFromEnvBootstrap();
    }

    if (!this.enabled) {
      this.setStatus('idle');
      return {
        lease: {
          pageId: this.opts.pageId,
          holderUserId: null,
          holderName: null,
          sessionId: null,
          fencingToken: null,
          expiresAt: null,
          isHolder: false,
          pendingHandoff: null,
        },
        draft: null,
      };
    }

    let lease: WikiEditLeaseDto;
    try {
      lease = await acquireWikiEditLease(this.opts.pageId, { sessionId: this.sessionId });
    } catch (e) {
      // Another editor holds the lease — surface ownership UX (do not throw into classic edit).
      if (e instanceof WikiDraftApiError && (e.code === 'LEASE_HELD' || e.status === 409)) {
        lease = await fetchWikiEditLease(this.opts.pageId);
        this.hasLease = false;
        this.fencingToken = null;
        this.opts.onLease?.(lease);
        this.setStatus('idle');
        return { lease, draft: null };
      }
      throw e;
    }
    this.opts.onLease?.(lease);
    if (!lease.isHolder || lease.sessionId == null || lease.fencingToken == null) {
      this.hasLease = false;
      this.fencingToken = null;
      this.setStatus('idle');
      return { lease, draft: null };
    }

    this.hasLease = true;
    this.sessionId = lease.sessionId;
    this.fencingToken = lease.fencingToken;
    this.startHeartbeat();

    const draft = await fetchWikiPageDraft(this.opts.pageId, { ensure: true });
    if (draft) {
      this.draftVersion = draft.draftVersion;
      this.basePublishedVersion = draft.basePublishedVersion;
      this.publishedVersion = draft.publishedVersion;
      this.opts.onDraft?.(draft);
    }

    this.setStatus('idle');
    return { lease, draft };
  }

  /** Call when the editor reports a user-driven dirty change (not every keystroke serialize). */
  notifyDirty(localChangeSeq?: number) {
    if (this.disposed || !this.enabled || !this.hasLease) return;
    this.dirty = true;
    this.localChangeSeq = localChangeSeq ?? this.localChangeSeq + 1;
    if (this.dirtySince == null) this.dirtySince = Date.now();
    this.setStatus('dirty');
    this.scheduleLocal();
    this.scheduleServer();
    this.scheduleMaxAge();
  }

  private scheduleLocal() {
    if (this.localTimer) clearTimeout(this.localTimer);
    this.localTimer = setTimeout(() => {
      void this.flushLocal();
    }, this.timings.localIdleMs);
  }

  private scheduleServer() {
    if (this.serverTimer) clearTimeout(this.serverTimer);
    this.serverTimer = setTimeout(() => {
      void this.flushServer();
    }, this.timings.serverIdleMs);
  }

  private scheduleMaxAge() {
    if (this.maxAgeTimer) clearTimeout(this.maxAgeTimer);
    if (this.dirtySince == null) return;
    const elapsed = Date.now() - this.dirtySince;
    const remain = Math.max(0, this.timings.maxUnsavedMs - elapsed);
    this.maxAgeTimer = setTimeout(() => {
      void this.flushServer();
    }, remain);
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      void this.renew();
    }, this.timings.heartbeatMs);
  }

  private stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private clearTimers() {
    if (this.localTimer) clearTimeout(this.localTimer);
    if (this.serverTimer) clearTimeout(this.serverTimer);
    if (this.maxAgeTimer) clearTimeout(this.maxAgeTimer);
    this.localTimer = this.serverTimer = this.maxAgeTimer = null;
  }

  async flushLocal(): Promise<void> {
    if (!this.dirty || !this.userId || !this.hasLease) return;
    this.setStatus('saving-local');
    await putWikiDraftIdbSnapshot({
      workspaceId: this.opts.workspaceId,
      pageId: this.opts.pageId,
      userId: this.userId,
      sessionId: this.sessionId,
      contentMarkdown: this.opts.getMarkdown(),
      localChangeSeq: this.localChangeSeq,
      draftVersion: this.draftVersion,
      fencingToken: this.fencingToken,
      basePublishedVersion: this.basePublishedVersion,
    });
    if (this.status === 'saving-local') this.setStatus('saved-local');
  }

  async flushServer(): Promise<void> {
    if (!this.enabled || !this.hasLease) return;
    if (!this.dirty && this.lastAckedLocalSeq === this.localChangeSeq) return;
    if (this.fencingToken == null || this.draftVersion == null) return;

    if (this.inFlight) {
      this.coalesce = true;
      return;
    }

    this.inFlight = true;
    this.setStatus('saving-server');
    const sentSeq = this.localChangeSeq;
    const expectedDraftVersion = this.draftVersion;
    const markdown = this.opts.getMarkdown();

    try {
      await this.flushLocal();
      const updated = await putWikiPageDraft(this.opts.pageId, {
        contentMarkdown: markdown,
        expectedDraftVersion,
        sessionId: this.sessionId,
        fencingToken: this.fencingToken,
      });
      // Ignore stale ack if a newer local edit landed while in flight
      if (sentSeq !== this.localChangeSeq) {
        /* keep dirty */
      } else if (updated) {
        this.draftVersion = updated.draftVersion;
        this.basePublishedVersion = updated.basePublishedVersion;
        this.publishedVersion = updated.publishedVersion;
        this.lastAckedLocalSeq = sentSeq;
        this.dirty = false;
        this.dirtySince = null;
        this.opts.onDraft?.(updated);
        this.setStatus('saved-server');
      } else {
        // 204 hash no-op
        this.lastAckedLocalSeq = sentSeq;
        this.dirty = false;
        this.dirtySince = null;
        this.setStatus('saved-server');
      }
    } catch (e) {
      if (
        e instanceof WikiDraftApiError &&
        (e.code === 'LEASE_REQUIRED' || e.code === 'LEASE_STALE' || e.code === 'LEASE_HELD' || e.status === 409)
      ) {
        this.hasLease = false;
        this.stopHeartbeat();
        this.setStatus('not-synced');
        this.opts.onLease?.(null);
      } else if (!navigator.onLine) {
        this.setStatus('offline');
      } else {
        this.setStatus('error');
      }
    } finally {
      this.inFlight = false;
      if (this.coalesce) {
        this.coalesce = false;
        if (this.dirty) void this.flushServer();
      }
    }
  }

  async renew(): Promise<void> {
    if (!this.hasLease || this.fencingToken == null || this.disposed) return;
    try {
      const lease = await renewWikiEditLease(this.opts.pageId, {
        sessionId: this.sessionId,
        fencingToken: this.fencingToken,
      });
      this.opts.onLease?.(lease);
      if (!lease.isHolder) {
        this.hasLease = false;
        this.stopHeartbeat();
        this.setStatus('not-synced');
      }
    } catch {
      this.hasLease = false;
      this.stopHeartbeat();
      this.setStatus('not-synced');
    }
  }

  async discardDraft(): Promise<void> {
    if (!this.hasLease || this.fencingToken == null) return;
    await discardWikiPageDraft(this.opts.pageId, {
      sessionId: this.sessionId,
      fencingToken: this.fencingToken,
    });
    this.draftVersion = null;
    this.opts.onDraft?.(null);
    if (this.userId) {
      await deleteWikiDraftIdbSnapshot({
        workspaceId: this.opts.workspaceId,
        pageId: this.opts.pageId,
        userId: this.userId,
        sessionId: this.sessionId,
      });
    }
  }

  async stop(opts?: { releaseLease?: boolean; flush?: boolean }): Promise<void> {
    const releaseLease = opts?.releaseLease !== false;
    const flush = opts?.flush !== false;
    this.disposed = true;
    this.clearTimers();
    this.stopHeartbeat();
    if (flush && this.hasLease && this.dirty) {
      try {
        await this.flushServer();
      } catch {
        /* best effort */
      }
    }
    if (releaseLease && this.hasLease && this.fencingToken != null) {
      try {
        await releaseWikiEditLease(this.opts.pageId, {
          sessionId: this.sessionId,
          fencingToken: this.fencingToken,
        });
      } catch {
        /* ignore */
      }
    }
    this.hasLease = false;
    this.opts.onLease?.(null);
  }
}
