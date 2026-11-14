import type { SlashCommandOption } from '../../../shared/rich-document/slash/slash-command-types';
import { MacroCategory, type InsertionCatalogEntry } from '../blocks/registry/macro-definition';
import { blockRegistry } from '../blocks/registry/macro-registry';

/** Extra non-macro inserts that share the picker (NG-772-P3). Columns deferred to P4. */
const STATIC_CATALOG: InsertionCatalogEntry[] = [
  {
    id: 'heading-2',
    label: 'Heading 2',
    description: 'Convert selection to a level-2 heading',
    category: MacroCategory.CONTENT,
    keywords: ['heading', 'h2', 'title'],
    order: 10,
    macroType: '',
    supportedPresentations: ['editor'],
    configurationMode: 'none',
  },
  {
    id: 'checklist',
    label: 'Checklist',
    description: 'Insert a task checklist',
    category: MacroCategory.CONTENT,
    keywords: ['todo', 'task', 'check', 'checkbox'],
    order: 20,
    macroType: '',
    supportedPresentations: ['editor'],
    configurationMode: 'none',
  },
  {
    id: 'code',
    label: 'Code block',
    description: 'Insert a fenced code block',
    category: MacroCategory.CONTENT,
    keywords: ['code', 'fence', 'pre'],
    order: 30,
    macroType: '',
    supportedPresentations: ['editor'],
    configurationMode: 'none',
  },
  {
    id: 'table',
    label: 'Table',
    description: 'Insert a table',
    category: MacroCategory.CONTENT,
    keywords: ['table', 'grid'],
    order: 40,
    macroType: '',
    supportedPresentations: ['editor'],
    configurationMode: 'none',
  },
  {
    id: 'separator',
    label: 'Separator',
    description: 'Insert a horizontal rule (---)',
    category: MacroCategory.CONTENT,
    keywords: ['hr', 'rule', 'divider', 'separator'],
    order: 50,
    macroType: '',
    supportedPresentations: ['editor', 'markdown'],
    configurationMode: 'none',
  },
  {
    id: 'image',
    label: 'Image',
    description: 'Insert an image from attachments or URL',
    category: MacroCategory.MEDIA,
    keywords: ['image', 'picture', 'photo', 'media'],
    order: 60,
    macroType: '',
    supportedPresentations: ['editor'],
    configurationMode: 'none',
  },
  {
    id: 'mermaid',
    label: 'Mermaid',
    description: 'Insert a Mermaid diagram',
    category: MacroCategory.MEDIA,
    keywords: ['mermaid', 'diagram', 'chart'],
    order: 70,
    macroType: '',
    supportedPresentations: ['editor'],
    configurationMode: 'none',
  },
  {
    id: 'activity',
    label: 'Activity',
    description: 'Embed activity card (Reference link)',
    category: MacroCategory.REPORTING,
    keywords: ['activity', 'issue', 'mention', 'work'],
    order: 80,
    macroType: '',
    supportedPresentations: ['editor'],
    configurationMode: 'none',
  },
  {
    id: 'callout-info',
    label: 'Callout — info',
    description: 'Info callout panel',
    category: MacroCategory.CONTENT,
    keywords: ['callout', 'info'],
    order: 90,
    macroType: 'callout',
    supportedPresentations: ['editor', 'markdown'],
    configurationMode: 'panel',
  },
  {
    id: 'callout-warning',
    label: 'Callout — warning',
    description: 'Warning callout panel',
    category: MacroCategory.CONTENT,
    keywords: ['callout', 'warning'],
    order: 91,
    macroType: 'callout',
    supportedPresentations: ['editor', 'markdown'],
    configurationMode: 'panel',
  },
  {
    id: 'callout-tip',
    label: 'Callout — tip',
    description: 'Tip callout panel',
    category: MacroCategory.CONTENT,
    keywords: ['callout', 'tip'],
    order: 92,
    macroType: 'callout',
    supportedPresentations: ['editor', 'markdown'],
    configurationMode: 'panel',
  },
  {
    id: 'callout-success',
    label: 'Callout — success',
    description: 'Success callout panel',
    category: MacroCategory.CONTENT,
    keywords: ['callout', 'success'],
    order: 93,
    macroType: 'callout',
    supportedPresentations: ['editor', 'markdown'],
    configurationMode: 'panel',
  },
  {
    id: 'callout-decision',
    label: 'Callout — decision',
    description: 'Decision callout panel',
    category: MacroCategory.CONTENT,
    keywords: ['callout', 'decision'],
    order: 94,
    macroType: 'callout',
    supportedPresentations: ['editor', 'markdown'],
    configurationMode: 'panel',
  },
];

const CATEGORY_LABEL: Record<MacroCategory, string> = {
  [MacroCategory.NAVIGATION]: 'Macros',
  [MacroCategory.CONTENT]: 'Text & structure',
  [MacroCategory.REPORTING]: 'Work',
  [MacroCategory.APPS]: 'Apps',
  [MacroCategory.MEDIA]: 'Media',
};

export function getWikiInsertionCatalog(): InsertionCatalogEntry[] {
  // Prefer typed callout variants from STATIC over the generic registry `callout` row.
  const staticIds = new Set(STATIC_CATALOG.map((e) => e.id));
  const fromRegistry = blockRegistry
    .getInsertionCatalog()
    .filter((entry) => entry.id !== 'callout' && !staticIds.has(entry.id));
  const merged = [...STATIC_CATALOG, ...fromRegistry];
  const seen = new Set<string>();
  return merged
    .filter((entry) => {
      if (seen.has(entry.id)) return false;
      seen.add(entry.id);
      return true;
    })
    .sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
}

export function catalogCategoryLabel(category: MacroCategory): string {
  return CATEGORY_LABEL[category] ?? 'Other';
}

/** Compatibility shape for slash / toolbar pick handlers. */
export function getWikiInsertCommands(): SlashCommandOption[] {
  return getWikiInsertionCatalog().map((entry) => ({
    id: entry.id,
    label: entry.label,
    description: entry.description,
  }));
}
