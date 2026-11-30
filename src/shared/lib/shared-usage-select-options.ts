import {
  sharedUsageIfShared,
  type SearchableSingleSelectOption,
} from '../components/SearchableSingleSelect';

export type UsageCountable = {
  id: string;
  name: string;
  usageCount?: number;
  _count?: { assignments?: number; workspaces?: number; screenSchemes?: number };
};

/** Activity flow → searchable option with shared-usage warning when used by >1 flow schemes. */
export function flowSelectOption(
  flow: UsageCountable & {
    version?: number;
    latestPublishedVersionNumber?: number;
  },
  opts?: { includeVersion?: boolean }
): SearchableSingleSelectOption {
  const includeVersion = opts?.includeVersion !== false;
  const version = flow.latestPublishedVersionNumber ?? flow.version;
  const label =
    includeVersion && version != null ? `${flow.name} v${version}` : flow.name;
  const count = flow.usageCount ?? flow._count?.assignments ?? 0;
  return {
    id: flow.id,
    label,
    sharedUsage: sharedUsageIfShared('Activity flow', count, 'flow schemes'),
  };
}

/** Screen → searchable option with shared-usage warning when used by >1 screen schemes. */
export function screenSelectOption(screen: UsageCountable): SearchableSingleSelectOption {
  const count = screen.usageCount ?? screen._count?.assignments ?? 0;
  return {
    id: screen.id,
    label: screen.name,
    sharedUsage: sharedUsageIfShared('Screen', count, 'screen schemes'),
  };
}

/** Keep usage fields when normalizing published-flow list rows for mapping tables. */
export function preserveFlowUsageFields<T extends UsageCountable>(flow: T): T & {
  usageCount: number;
} {
  return {
    ...flow,
    usageCount: flow.usageCount ?? flow._count?.assignments ?? 0,
  };
}
