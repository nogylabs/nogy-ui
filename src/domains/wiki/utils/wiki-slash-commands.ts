import type { SlashCommandOption } from '../../../shared/rich-document/slash/slash-command-types';
import { createEmptyLayoutMacroMarkdown } from '../blocks/layout/wiki-layout-contract';
import { getWikiInsertCommands } from './wiki-insertion-catalog';

/** Slash / toolbar insert commands for wiki editor — registry-derived (NG-772-P3). */
export const WIKI_INSERT_COMMANDS: SlashCommandOption[] = getWikiInsertCommands();

const MODAL_COMMANDS = new Set(['image', 'mermaid', 'activity', 'table']);

export function isWikiModalInsertCommand(id: string): boolean {
  return MODAL_COMMANDS.has(id);
}

/** Markdown snippet inserted at caret (macros + callouts + simple text inserts). */
export function wikiInsertMarkdownForCommand(id: string): string | null {
  switch (id) {
    case 'separator':
      return '\n\n---\n\n';
    case 'layout':
      return createEmptyLayoutMacroMarkdown('50/50');
    case 'checklist':
      return '\n\n- [ ] \n';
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
