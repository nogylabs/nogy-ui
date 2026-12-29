export type MultiSelectOption = {
  id: string;
  label: string;
};

function flattenMultiSelectTokens(raw: unknown): string[] {
  if (raw == null || raw === '') return [];
  if (Array.isArray(raw)) return raw.flatMap((item) => flattenMultiSelectTokens(item));
  if (typeof raw !== 'string') return [String(raw)];
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[') || (trimmed.startsWith('"') && trimmed.endsWith('"'))) {
    try {
      return flattenMultiSelectTokens(JSON.parse(trimmed));
    } catch {
      // Keep the raw token so option matching can still recover labels or ids.
    }
  }
  return [trimmed];
}

function matchOptionId(token: string, options: MultiSelectOption[]): string | null {
  const cleaned = token.trim().replace(/^"+|"+$/g, '');
  const match = options.find(
    (option) =>
      option.id === token ||
      option.id === cleaned ||
      option.label.toLowerCase() === cleaned.toLowerCase(),
  );
  return match?.id ?? null;
}

export function optionIdsFromMultiSelectValue(raw: unknown, options: MultiSelectOption[]): string[] {
  if (!options.length) return flattenMultiSelectTokens(raw);
  const ids: string[] = [];
  const add = (id: string | null) => {
    if (id && !ids.includes(id)) ids.push(id);
  };
  for (const token of flattenMultiSelectTokens(raw)) {
    add(matchOptionId(token, options));
    for (const part of token.split(/[\[\]",\\]+/)) add(matchOptionId(part, options));
  }
  const haystack = typeof raw === 'string' ? raw.toLowerCase() : JSON.stringify(raw ?? '').toLowerCase();
  for (const option of options) {
    if (haystack.includes(option.id.toLowerCase()) || haystack.includes(option.label.toLowerCase())) {
      add(option.id);
    }
  }
  return ids.length > 0 ? ids : flattenMultiSelectTokens(raw);
}

export function optionLabelForId(id: string, options: MultiSelectOption[]): string {
  return options.find((option) => option.id === id)?.label || id;
}
