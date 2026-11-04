/** Extra Search filter fields addable via More fields (NG-740). */

export const SEARCH_FILTERABLE_FIELD_TYPES = [
  'SINGLE_SELECT',
  'MULTI_SELECT',
  'USER_SINGLE',
  'USER_MULTI',
] as const;

export type SearchFilterableFieldType = (typeof SEARCH_FILTERABLE_FIELD_TYPES)[number];

export type MoreFilterFieldOption = {
  /** URL token: `labels` | `priority` | `f:<fieldId>` */
  token: string;
  label: string;
  description?: string;
  kind: 'labels' | 'priority' | 'field';
  fieldId?: string;
  fieldType?: SearchFilterableFieldType;
};

export type FilterableCatalogueField = {
  id: string;
  key: string;
  name: string;
  type: string;
  isSystem?: boolean;
  options?: Array<{ id: string; key: string; label: string; color?: string | null }>;
};

export function isSearchFilterableFieldType(type: string): type is SearchFilterableFieldType {
  return (SEARCH_FILTERABLE_FIELD_TYPES as readonly string[]).includes(type);
}

export function buildMoreFilterFieldOptions(filterFields: FilterableCatalogueField[]): MoreFilterFieldOption[] {
  const fields = filterFields
    .filter((f) => isSearchFilterableFieldType(f.type))
    .map((f) => ({
      token: `f:${f.id}`,
      label: f.name,
      description: f.type.replace(/_/g, ' ').toLowerCase(),
      kind: 'field' as const,
      fieldId: f.id,
      fieldType: f.type as SearchFilterableFieldType,
    }));

  return [
    { token: 'labels', label: 'Labels', description: 'Activity tags', kind: 'labels' },
    { token: 'priority', label: 'Priority', description: 'Priority options', kind: 'priority' },
    ...fields,
  ];
}

export function parseMoreFieldsCsv(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const token of raw.split(',')) {
    const t = token.trim();
    if (!t || seen.has(t)) continue;
    seen.add(t);
    out.push(t);
  }
  return out;
}

export function csvMoreFields(tokens: string[]): string {
  return tokens.join(',');
}

export function resolveVisibleMoreFields(args: {
  moreFieldsCsv: string;
  priorityIds: string;
  labels: string;
  ff: string;
}): string[] {
  const base = parseMoreFieldsCsv(args.moreFieldsCsv);
  const next = [...base];
  const ensure = (token: string) => {
    if (!next.includes(token)) next.push(token);
  };
  if (args.priorityIds) ensure('priority');
  if (args.labels) ensure('labels');
  if (args.ff) {
    for (const chunk of args.ff.split(';')) {
      const fieldId = chunk.split(':')[0]?.trim();
      if (fieldId) ensure(`f:${fieldId}`);
    }
  }
  return next;
}

export function fieldIdFromMoreToken(token: string): string | null {
  if (!token.startsWith('f:')) return null;
  const id = token.slice(2).trim();
  return id || null;
}
