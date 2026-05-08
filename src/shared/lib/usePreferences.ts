import { useEffect, useState } from 'react';
import type { UiPreferencesV1 } from './uiPreferences';
import { getPreferencesSnapshot, initPreferencesSync, setPreferencesNamespace, subscribePreferences } from './preferencesSync';

export function usePreferences() {
  const [{ preferences, syncState, serverEnabled }, setSnap] = useState(() => getPreferencesSnapshot());

  useEffect(() => {
    void initPreferencesSync();
    return subscribePreferences(() => setSnap(getPreferencesSnapshot()));
  }, []);

  const setNamespace = async <K extends Exclude<keyof UiPreferencesV1, 'version'>>(
    namespace: K,
    value: NonNullable<UiPreferencesV1[K]>,
    opts?: { source?: 'user' | 'system' },
  ) => setPreferencesNamespace(namespace, value, opts);

  return { preferences, syncState, serverEnabled, setNamespace };
}

