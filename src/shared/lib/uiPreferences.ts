export type UiPreferencesV1 = {
  version: 1;
  appearance?: {
    version: 1;
    mode: 'FOLLOW_ORG' | 'CUSTOM' | 'LIGHT' | 'DARK' | 'MATCH_DEVICE';
  };
  layout?: {
    version: 1;
    sidebarCollapsed?: boolean;
    /** Sample-aligned Configure layout shell (NG-756-PX3). */
    configure?: {
      mode: 'light' | 'standard' | 'custom';
      sidebarBackground: string;
      sidebarText: string;
      accentColor: string;
      accentText: string;
      pageBackground: string;
      density: 'comfortable' | 'compact';
      primaryButton?: string;
      primaryButtonText?: string;
    };
  };
  myWork?: {
    version: 1;
    quadrants?: Partial<
      Record<
        'needsAttention' | 'activeWork' | 'readyToStart' | 'waiting',
        {
          statusCategory?: Array<'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'WAITING' | 'DONE'>;
          statusKeys?: string[];
        }
      >
    >;
    columns?: {
      recentlyCompletedFilter?: 'all' | 'assigned' | 'reported';
      order?: string[];
      visibility?: Record<string, boolean>;
      cardFieldKeys?: string[];
      labels?: Partial<
        Record<
          'needsAttention' | 'readyToStart' | 'activeWork' | 'waiting' | 'recentlyCompleted',
          string
        >
      >;
      colors?: Partial<
        Record<
          'needsAttention' | 'readyToStart' | 'activeWork' | 'waiting' | 'recentlyCompleted',
          string
        >
      >;
    };
  };
  favorites?: {
    version: 1;
    workspaceIds?: string[];
    boardIds?: string[];
  };
  wikiTree?: {
    version: 1;
    byWorkspace: Record<
      string,
      {
        expandedPageIds: string[];
        collapsedPageIds?: string[];
        treeCollapsed?: boolean;
        /** NG-773-P6 — last opened wiki page in this workspace (cross-browser). */
        lastOpenedPageId?: string;
        /** NG-773-P7 — desktop Wiki tree sidebar width in px (240–520). */
        sidebarWidthPx?: number;
      }
    >;
  };
  /** NG-772-P2 — reading/composition width for Wiki page body (CSS only). */
  wikiPage?: {
    version: 1;
    width: 'standard' | 'wide';
  };
  /** NGDEV-403-P1 — shared activity detail (right) panel width. */
  activityDetail?: {
    version: 1;
    panelWidthPx?: number;
  };
};

const STORAGE_KEY = 'nogira.ui.preferences.v1';
const LEGACY_MY_WORK_KEY = 'nogira.ui.myWork.status-mapping.v1';

function safeJsonParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export function loadUiPreferences(): UiPreferencesV1 {
  const raw = localStorage.getItem(STORAGE_KEY);
  const parsed = raw ? (safeJsonParse(raw) as any) : null;
  if (parsed && parsed.version === 1) return parsed as UiPreferencesV1;

  // Initialize with defaults and run legacy migrations best-effort.
  const prefs: UiPreferencesV1 = { version: 1 };
  migrateLegacyMyWorkStatusMapping(prefs);
  return prefs;
}

export function saveUiPreferences(next: UiPreferencesV1) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

function migrateLegacyMyWorkStatusMapping(prefs: UiPreferencesV1) {
  // Legacy stored display names per section: { needsAttention: ["Blocked", ...], inProgress: ... }
  // We cannot reliably convert display names -> DB keys without a canonical mapping table.
  // Preserve intent with a small best-effort mapping for built-in labels.
  const legacyRaw = localStorage.getItem(LEGACY_MY_WORK_KEY);
  if (!legacyRaw) return;
  const legacy = safeJsonParse(legacyRaw) as any;
  if (!legacy || typeof legacy !== 'object') return;

  const mapLabelToKey: Record<string, string> = {
    'To Do': 'TODO',
    'In Progress': 'IN_PROGRESS',
    'In Review': 'IN_REVIEW',
    Done: 'DONE',
    Blocked: 'BLOCKED',
    Waiting: 'WAITING',
  };

  const toKeys = (arr: unknown) =>
    Array.isArray(arr)
      ? (arr as unknown[])
          .map((x) => (typeof x === 'string' ? mapLabelToKey[x] : null))
          .filter((x): x is string => !!x)
      : [];

  const legacyNeedsAttention = toKeys(legacy.needsAttention);
  const legacyInProgress = toKeys(legacy.inProgress);
  const legacyNextUp = toKeys(legacy.nextUp);
  const legacyWaiting = toKeys(legacy.waitingForOthers);

  // Only write migration if we have at least one recognized key.
  const hasAny =
    legacyNeedsAttention.length + legacyInProgress.length + legacyNextUp.length + legacyWaiting.length > 0;
  if (!hasAny) return;

  prefs.myWork = {
    version: 1,
    quadrants: {
      needsAttention: { statusKeys: legacyNeedsAttention },
      activeWork: { statusKeys: legacyInProgress },
      readyToStart: { statusKeys: legacyNextUp },
      waiting: { statusKeys: legacyWaiting },
    },
  };
  saveUiPreferences(prefs);
}

