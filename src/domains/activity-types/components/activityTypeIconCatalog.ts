import { icons } from 'lucide-react';
import { curatedIcons } from '../../../shared/components/curatedIcons';
import type { IconPickerCatalog } from '../../../shared/components/iconPickerCatalog';

// Keep familiar picker names first, including existing aliases for canonical glyphs.
const curatedGlyphs = new Set(Object.values(curatedIcons));

export const activityTypeIconCatalog: IconPickerCatalog = {
  ...curatedIcons,
  ...Object.fromEntries(Object.entries(icons).filter(([, Icon]) => !curatedGlyphs.has(Icon))),
};
