/** Client mirror of Board.configuration.cardExtraFields (NG-743). */

export const CARD_EXTRA_FIELDS_MAX = 3;

/** Standard card / layout fields — not offered as card extras (Q743.8 A). */
export const CARD_FIELD_EXCLUDED_KEYS = new Set([
  'SUMMARY',
  'DESCRIPTION',
  'ACTIVITY_TYPE',
  'TYPE',
  'PRIORITY',
  'ASSIGNEE',
  'STATUS',
]);

export type BoardCardExtraFieldsV1 = {
  version: 1;
  fieldIds: string[];
};

export type BoardCardFieldDisplay = {
  fieldId: string;
  key: string;
  name: string;
  kind: 'text' | 'option' | 'chips';
  text?: string | null;
  chips?: Array<{ label: string; color?: string | null }>;
  empty?: boolean;
};

export function parseBoardCardExtraFields(raw: unknown): BoardCardExtraFieldsV1 {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { version: 1, fieldIds: [] };
  }
  const root = raw as Record<string, unknown>;
  const block =
    'fieldIds' in root && Array.isArray(root.fieldIds)
      ? root
      : (root.cardExtraFields as Record<string, unknown> | undefined);
  if (!block || typeof block !== 'object' || Array.isArray(block)) {
    return { version: 1, fieldIds: [] };
  }
  const ids = Array.isArray(block.fieldIds)
    ? block.fieldIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
    : [];
  const unique: string[] = [];
  for (const id of ids) {
    if (!unique.includes(id)) unique.push(id);
    if (unique.length >= CARD_EXTRA_FIELDS_MAX) break;
  }
  return { version: 1, fieldIds: unique };
}

export function boardCardExtraFieldsPayload(ds: BoardCardExtraFieldsV1): { version: 1; fieldIds: string[] } {
  return { version: 1, fieldIds: ds.fieldIds.slice(0, CARD_EXTRA_FIELDS_MAX) };
}

export function isCardFieldSelectable(key: string | undefined | null): boolean {
  if (!key) return true;
  return !CARD_FIELD_EXCLUDED_KEYS.has(String(key).toUpperCase());
}
