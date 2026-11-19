import type { UiPreferencesV1 } from '../../../shared/lib/uiPreferences';

export type WikiPageWidth = 'standard' | 'wide';

export function getWikiPageWidth(preferences: UiPreferencesV1 | null | undefined): WikiPageWidth {
  const width = preferences?.wikiPage?.width;
  return width === 'wide' ? 'wide' : 'standard';
}

export function wikiPageWidthNamespace(width: WikiPageWidth): NonNullable<UiPreferencesV1['wikiPage']> {
  return { version: 1, width };
}
