import { pickAccessibleFg } from '../../../shared/theme/contrast';

const namedAccents: Record<string, string> = {
  light: '#111827',
  standard: '#16834a',
  slate: '#344054',
  blue: '#175cd3',
  teal: '#087e77',
  violet: '#6941c6',
};

const hex = /^#[\da-f]{6}$/i;

export function resolvePortalAccent(accent?: string, colour?: string): string {
  if (accent === 'custom' && colour && hex.test(colour)) return colour.toLowerCase();
  if (accent && namedAccents[accent]) return namedAccents[accent];
  if (colour && hex.test(colour)) return colour.toLowerCase();
  return namedAccents.standard;
}

export function applyPortalAccent(accent?: string, colour?: string, target?: HTMLElement | null) {
  const value = resolvePortalAccent(accent, colour);
  const onAccent = pickAccessibleFg(value)?.fg || '#ffffff';
  const root = document.documentElement;
  if (accent) root.dataset.accent = accent;
  else delete root.dataset.accent;
  root.style.setProperty('--portal-accent', value);
  root.style.setProperty('--portal-on-accent', onAccent);
  if (target) {
    target.style.setProperty('--portal-accent', value);
    target.style.setProperty('--portal-on-accent', onAccent);
  }
}
