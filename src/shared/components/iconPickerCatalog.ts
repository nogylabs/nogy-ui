import type { LucideIcon } from 'lucide-react';

export type IconPickerCatalog = Readonly<Record<string, LucideIcon>>;

const iconsPerPage = 25;

function normalizeName(name: string) {
  return name.toLowerCase().replace(/[\s_-]+/g, '');
}

export function getIconPage(catalog: IconPickerCatalog, search: string, page: number) {
  const query = normalizeName(search);
  const entries = Object.entries(catalog);
  const matches = query ? entries.filter(([name, Icon]) =>
    normalizeName(name).includes(query) ||
    (Icon.displayName && normalizeName(Icon.displayName).includes(query))
  ) : entries;
  const totalPages = Math.ceil(matches.length / iconsPerPage);
  const start = page * iconsPerPage;

  return { entries: matches.slice(start, start + iconsPerPage), totalPages };
}
