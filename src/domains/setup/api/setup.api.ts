const base = () => (window as any)._env_?.REACT_APP_API_BASE_URL || '';

export type SetupLifecycleState =
  | 'UNCONFIGURED'
  | 'DB_REQUIRED'
  | 'DB_INVALID'
  | 'BOOTSTRAPPING'
  | 'ADMIN_REQUIRED'
  | 'INITIALIZED'
  | 'UPGRADE_REQUIRED'
  | 'RECOVERY_MODE';

export type SetupStatus = {
  state: SetupLifecycleState;
  setupCompleted: boolean;
  databaseConfigured: boolean;
  bootstrapPhase: string | null;
  message: string | null;
  loginEnabled: boolean;
  phaseLabels?: Record<string, string>;
};

/** Setup wizard — bootstrap phases (NG-510). */
export async function fetchSetupStatus(): Promise<SetupStatus> {
  const res = await fetch(`${base()}/api/setup/status`);
  if (!res.ok) throw new Error('Failed to load setup status');
  return res.json();
}

/** App shell gate — lite endpoint; poll only while setup incomplete (NG-510). */
export async function fetchSetupStatusLite(): Promise<SetupStatus> {
  const res = await fetch(`${base()}/api/setup/status-lite`);
  if (!res.ok) throw new Error('Failed to load setup status');
  return res.json();
}

export async function testDatabaseConnection(body: {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
}): Promise<void> {
  const res = await fetch(`${base()}/api/setup/test-database`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Connection failed');
  }
}

export async function saveDatabaseConnection(body: {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
}): Promise<SetupStatus> {
  const res = await fetch(`${base()}/api/setup/database`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to save database');
  }
  return data.status;
}

export async function createSetupAdmin(body: {
  fullName: string;
  email: string;
  password: string;
}): Promise<SetupStatus> {
  const res = await fetch(`${base()}/api/setup/admin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to create administrator');
  }
  return data.status;
}
