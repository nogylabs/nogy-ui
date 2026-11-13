import { loadUiPreferences, saveUiPreferences, type UiPreferencesV1 } from './uiPreferences';
import { getMyPreferences, patchMyPreferences } from './userPreferencesApi';

type SyncState = 'loading' | 'hydrated' | 'local-only';

type Listener = () => void;

let preferences: UiPreferencesV1 = loadUiPreferences();
let syncState: SyncState = 'loading';
let serverEnabled = true;
let initialized = false;
/** Token identity used for the last init — re-run when login sets a session (NG-766-P1). */
let initializedForToken: string | null | undefined = undefined;
const listeners = new Set<Listener>();

function emit() {
  for (const l of listeners) l();
}

function isAuthFailure(status?: number) {
  return status === 401 || status === 403;
}

export function getPreferencesSnapshot() {
  return { preferences, syncState, serverEnabled };
}

export function subscribePreferences(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function initPreferencesSync() {
  const token = localStorage.getItem('token');
  if (initialized && initializedForToken === token) return;
  initialized = true;
  initializedForToken = token;

  // Start from local cache/runtime
  preferences = loadUiPreferences();
  emit();

  // NG-766-P1: public routes (login) have no session — stay local-only until authenticated.
  if (!token) {
    serverEnabled = false;
    syncState = 'local-only';
    emit();
    return;
  }

  serverEnabled = true;
  syncState = 'loading';
  emit();

  try {
    const server = await getMyPreferences<UiPreferencesV1>();
    if (server?.preferences && (server.preferences as any).version === 1) {
      preferences = server.preferences;
      // Server wins: overwrite local cache after successful hydration.
      try {
        saveUiPreferences(preferences);
      } catch {
        // ignore cache write errors
      }
    }
    syncState = 'hydrated';
    emit();
  } catch (e: any) {
    const status = e?.status as number | undefined;
    if (isAuthFailure(status)) {
      // MVP0 behavior: keep local runtime state, disable server prefs for this session, avoid loops.
      serverEnabled = false;
      syncState = 'local-only';
      console.warn(`[preferences] server disabled due to auth failure (${status})`);
      emit();
      return;
    }

    syncState = 'local-only';
    console.warn('[preferences] failed to hydrate from server; using local cache/runtime');
    emit();
  }
}

export async function setPreferencesNamespace<K extends Exclude<keyof UiPreferencesV1, 'version'>>(
  namespace: K,
  value: NonNullable<UiPreferencesV1[K]>,
  opts?: { source?: 'user' | 'system' },
) {
  const next: UiPreferencesV1 = { ...(preferences || ({} as UiPreferencesV1)), version: 1, [namespace]: value } as UiPreferencesV1;
  preferences = next;
  try {
    saveUiPreferences(next);
  } catch {
    // ignore cache errors
  }
  emit();

  // Only write-through when hydrated and the update is user-driven.
  if (!serverEnabled || syncState !== 'hydrated' || opts?.source !== 'user') return;

  try {
    await patchMyPreferences<UiPreferencesV1>({ version: 1, [namespace]: value });
  } catch (e: any) {
    const status = e?.status as number | undefined;
    if (isAuthFailure(status)) {
      serverEnabled = false;
      syncState = 'local-only';
      console.warn(`[preferences] server disabled due to auth failure (${status})`);
      emit();
      return;
    }
    console.warn('[preferences] failed to save to server; keeping local runtime state');
  }
}

