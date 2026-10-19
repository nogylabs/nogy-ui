import type { SlashCommandOption } from '../../../shared/rich-document/slash/slash-command-types';

/** Slash / toolbar insert commands for wiki editor (NG-721). */
export const WIKI_INSERT_COMMANDS: SlashCommandOption[] = [
  { id: 'separator', label: 'Separator', description: 'Insert a horizontal rule (---)' },
  { id: 'image', label: 'Image', description: 'Insert an image from attachments or URL' },
  { id: 'mermaid', label: 'Mermaid', description: 'Insert a Mermaid diagram' },
  { id: 'activity', label: 'Activity', description: 'Embed activity card (Reference link)' },
  { id: 'toc', label: 'Table of contents', description: 'Insert {{toc}} macro' },
  { id: 'child-pages', label: 'Child pages', description: 'Insert {{child-pages}} macro' },
  { id: 'activity-list', label: 'Activity list', description: 'Insert {{activity-list}} macro' },
  { id: 'attachments-list', label: 'Attachments list', description: 'Insert {{attachments-list}} macro' },
  { id: 'callout-info', label: 'Callout — info', description: 'Info callout panel' },
  { id: 'callout-warning', label: 'Callout — warning', description: 'Warning callout panel' },
  { id: 'callout-tip', label: 'Callout — tip', description: 'Tip callout panel' },
  { id: 'callout-success', label: 'Callout — success', description: 'Success callout panel' },
  { id: 'callout-decision', label: 'Callout — decision', description: 'Decision callout panel' },
];

const MODAL_COMMANDS = new Set(['image', 'mermaid', 'activity']);

export function isWikiModalInsertCommand(id: string): boolean {
  return MODAL_COMMANDS.has(id);
}

/** Markdown snippet inserted at caret (macros + callouts). */
export function wikiInsertMarkdownForCommand(id: string): string | null {
  switch (id) {
    case 'separator':
      return '\n\n---\n\n';
    case 'toc':
      return '\n\n{{toc}}\n\n';
    case 'child-pages':
      return '{{child-pages}}';
    case 'activity-list':
      return '{{activity-list}}';
    case 'attachments-list':
      return '{{attachments-list}}';
    case 'callout-info':
      return '{{callout type="info"}}\n\n{{/callout}}';
    case 'callout-warning':
      return '{{callout type="warning"}}\n\n{{/callout}}';
    case 'callout-tip':
      return '{{callout type="tip"}}\n\n{{/callout}}';
    case 'callout-success':
      return '{{callout type="success"}}\n\n{{/callout}}';
    case 'callout-decision':
      return '{{callout type="decision"}}\n\n{{/callout}}';
    default:
      return null;
  }
}
