/** Client encode/decode for GET /api/search `ff` (NG-740). */

export type FieldFilterValueMap = Record<string, string[]>;

export function parseFfParam(raw: string | null | undefined): FieldFilterValueMap {
  if (!raw) return {};
  const out: FieldFilterValueMap = {};
  for (const chunk of raw.split(';')) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;
    const colon = trimmed.indexOf(':');
    if (colon <= 0) continue;
    const fieldId = trimmed.slice(0, colon).trim();
    const values = trimmed
      .slice(colon + 1)
      .split('|')
      .map((v) => v.trim())
      .filter(Boolean);
    if (!fieldId || values.length === 0) continue;
    out[fieldId] = values;
  }
  return out;
}

export function encodeFfParam(map: FieldFilterValueMap): string | null {
  const parts = Object.entries(map)
    .filter(([, values]) => values.length > 0)
    .map(([fieldId, values]) => `${fieldId}:${values.join('|')}`);
  return parts.length ? parts.join(';') : null;
}

export function parsePipeList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function encodePipeList(values: string[]): string | null {
  return values.length ? values.join('|') : null;
}
