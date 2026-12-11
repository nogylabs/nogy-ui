const base = () => (window as any)._env_?.REACT_APP_API_BASE_URL || '';

/** Canonical sessionStorage keys (rebrand). Legacy keys dual-read below. */
export const SETUP_SESSION_KEY = 'nogy.setupSession';
export const INSTALL_JUST_COMPLETED_KEY = 'nogy.installJustCompleted';
const LEGACY_SETUP_SESSION_KEY = 'nogira.setupSession';
const LEGACY_INSTALL_JUST_COMPLETED_KEY = 'nogira.installJustCompleted';
/** Canonical install-wizard header; core also accepts legacy X-Nogira-Setup-Session. */
export const SETUP_SESSION_HEADER = 'X-Nogy-Setup-Session';

export type SetupLifecycleState =
  | 'UNCONFIGURED'
  | 'DB_REQUIRED'
  | 'DB_INVALID'
  | 'BOOTSTRAPPING'
  | 'ADMIN_REQUIRED'
  | 'INITIALIZED'
  | 'UPGRADE_REQUIRED'
  | 'RECOVERY_MODE';

export type SetupOperation = {
  id: string;
  label: string;
  status: 'pending' | 'running' | 'done' | 'failed';
};

export type SetupStatus = {
  state: SetupLifecycleState;
  setupCompleted: boolean;
  databaseConfigured: boolean;
  bootstrapPhase: string | null;
  message: string | null;
  loginEnabled: boolean;
  setupInProgress?: boolean;
  instanceInitialized?: boolean;
  errorCode?: string | null;
  operations?: SetupOperation[];
  phaseLabels?: Record<string, string>;
};

export class SetupNetworkError extends Error {
  constructor(message = 'Nogy server is unavailable') {
    super(message);
    this.name = 'SetupNetworkError';
  }
}

function getSetupSession(): string | null {
  try {
    return (
      sessionStorage.getItem(SETUP_SESSION_KEY) ||
      sessionStorage.getItem(LEGACY_SETUP_SESSION_KEY)
    );
  } catch {
    return null;
  }
}

export function saveSetupSession(sessionId: string): void {
  sessionStorage.setItem(SETUP_SESSION_KEY, sessionId);
  try {
    sessionStorage.removeItem(LEGACY_SETUP_SESSION_KEY);
  } catch {
    /* ignore */
  }
}

export function clearSetupSession(): void {
  sessionStorage.removeItem(SETUP_SESSION_KEY);
  try {
    sessionStorage.removeItem(LEGACY_SETUP_SESSION_KEY);
  } catch {
    /* ignore */
  }
}

export function hasSetupSession(): boolean {
  return Boolean(getSetupSession());
}

export function markInstallJustCompleted(): void {
  sessionStorage.setItem(INSTALL_JUST_COMPLETED_KEY, '1');
  try {
    sessionStorage.removeItem(LEGACY_INSTALL_JUST_COMPLETED_KEY);
  } catch {
    /* ignore */
  }
}

export function clearInstallJustCompleted(): void {
  sessionStorage.removeItem(INSTALL_JUST_COMPLETED_KEY);
  try {
    sessionStorage.removeItem(LEGACY_INSTALL_JUST_COMPLETED_KEY);
  } catch {
    /* ignore */
  }
}

export function hasInstallJustCompleted(): boolean {
  try {
    return (
      sessionStorage.getItem(INSTALL_JUST_COMPLETED_KEY) === '1' ||
      sessionStorage.getItem(LEGACY_INSTALL_JUST_COMPLETED_KEY) === '1'
    );
  } catch {
    return false;
  }
}

function sessionHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) };
  const session = getSetupSession();
  if (session) headers[SETUP_SESSION_HEADER] = session;
  return headers;
}

async function parseJson(res: Response): Promise<any> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

async function setupFetch(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(`${base()}${path}`, init);
  } catch {
    throw new SetupNetworkError();
  }
}

/** Setup wizard — bootstrap phases (NG-510 / NG-734). */
export async function fetchSetupStatus(): Promise<SetupStatus> {
  const res = await setupFetch('/api/setup/status', {
    headers: sessionHeaders(),
  });
  if (!res.ok) throw new Error('Failed to load setup status');
  return res.json();
}

/** App shell gate — lite endpoint; poll only while setup incomplete (NG-510). */
export async function fetchSetupStatusLite(): Promise<SetupStatus> {
  const res = await setupFetch('/api/setup/status-lite');
  if (!res.ok) throw new Error('Failed to load setup status');
  return res.json();
}

export async function authorizeSetupToken(token: string): Promise<{
  sessionId: string;
  expiresAt: string;
  status: SetupStatus;
}> {
  const res = await setupFetch('/api/setup/authorize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: token.trim() }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.message || 'Invalid installation token');
  }
  saveSetupSession(data.sessionId);
  return data;
}

export async function testDatabaseConnection(body: {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
}): Promise<void> {
  const res = await setupFetch('/api/setup/test-database', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.message || 'Connection failed');
  }
}

export async function saveDatabaseConnection(body: {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
}): Promise<SetupStatus> {
  const res = await setupFetch('/api/setup/database', {
    method: 'POST',
    headers: sessionHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.message || 'Failed to save database');
  }
  return data.status;
}

export async function createSetupAdmin(body: {
  fullName: string;
  email: string;
  password: string;
}): Promise<SetupStatus> {
  const res = await setupFetch('/api/setup/admin', {
    method: 'POST',
    headers: sessionHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.message || 'Failed to create administrator');
  }
  return data.status;
}
