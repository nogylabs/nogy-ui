/** Verified login literals from auth-shell.css / AuthStyles.ts — do not invent. */
export const LOGIN_TOKENS = {
  wash: '#f6f7f9',
  aside: '#0a0a0a',
  accent: '#16a34a',
  text: '#111827',
  muted: '#667085',
  card: '#ffffff',
  border: '#eaecf0',
  borderStrong: '#D0D5DD',
  label: '#344054',
  placeholder: '#98a2b3',
  asideFg: '#ffffff',
  asideMuted: 'rgba(255, 255, 255, 0.58)',
  asideItemBg: 'rgba(255, 255, 255, 0.05)',
  asideBorder: 'rgba(255, 255, 255, 0.08)',
  selectedLight: '#F2F4F7', // Layout interactive (not login) — Light chrome only
} as const;

export type AppearancePreset = 'LIGHT' | 'STANDARD' | 'CUSTOM';

/** FOLLOW_ORG = enterprise org shell; CUSTOM = personal layout.configure; LIGHT/DARK/MATCH_DEVICE retained for prefs. */
export type AppearanceMode = 'FOLLOW_ORG' | 'CUSTOM' | 'LIGHT' | 'DARK' | 'MATCH_DEVICE';
