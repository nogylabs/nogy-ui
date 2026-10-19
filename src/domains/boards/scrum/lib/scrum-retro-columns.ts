import type { RetroColumnKey } from './scrum-types';

const API_TO_UI: Record<string, RetroColumnKey> = {
  WENT_WELL: 'wentWell',
  TO_IMPROVE: 'toImprove',
  ACTION_ITEMS: 'actionItems',
  SHOUTOUTS: 'shoutouts',
};

const UI_TO_API: Record<RetroColumnKey, string> = {
  wentWell: 'WENT_WELL',
  toImprove: 'TO_IMPROVE',
  actionItems: 'ACTION_ITEMS',
  shoutouts: 'SHOUTOUTS',
};

export function retroColumnFromApi(columnKey: string): RetroColumnKey {
  return API_TO_UI[columnKey] ?? 'wentWell';
}

export function retroColumnToApi(column: RetroColumnKey): string {
  return UI_TO_API[column];
}
