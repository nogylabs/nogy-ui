import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { applyPersonalSurfaceTheme } from '../../../shared/theme/shellVars';

export type PortalTheme = 'light' | 'dark';
const themeKey = 'nogy:help-centre:theme';

function readPreference(): PortalTheme | null {
  try {
    const theme = localStorage.getItem(themeKey);
    return theme === 'light' || theme === 'dark' ? theme : null;
  } catch {
    return null;
  }
}

export function usePortalTheme() {
  const root = useRef<HTMLDivElement>(null);
  const [preference, setPreference] = useState(readPreference);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  const theme: PortalTheme = preference ?? (systemDark ? 'dark' : 'light');

  useLayoutEffect(() => {
    applyPersonalSurfaceTheme(theme, document.documentElement);
    document.documentElement.dataset.portalTheme = theme;
    if (root.current) {
      applyPersonalSurfaceTheme(theme, root.current);
      root.current.dataset.theme = theme;
    }
  }, [theme]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const syncSystem = () => setSystemDark(media.matches);
    const syncPreference = (event: StorageEvent) => {
      if (event.key === themeKey || event.key === null) setPreference(readPreference());
    };
    media.addEventListener('change', syncSystem);
    window.addEventListener('storage', syncPreference);
    return () => {
      media.removeEventListener('change', syncSystem);
      window.removeEventListener('storage', syncPreference);
    };
  }, []);

  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setPreference(next);
    try { localStorage.setItem(themeKey, next); } catch { /* Keep the current session usable. */ }
  };

  return { root, theme, toggle };
}
