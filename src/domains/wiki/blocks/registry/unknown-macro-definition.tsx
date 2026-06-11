import { HelpCircle } from 'lucide-react';
import type { MacroBlock } from '../types';
import {
  MacroCategory,
  type MacroConfigProps,
  type MacroDefinition,
  type MacroRenderProps,
} from './macro-definition';

export const UNKNOWN_MACRO_TYPE = '__unknown__';

export const unknownMacroDefinition: MacroDefinition = {
  type: UNKNOWN_MACRO_TYPE,
  version: 1,
  parse(token) {
    return {
      id: '',
      position: 0,
      type: 'macro',
      macroType: token.macroType,
      attributes: token.attributes,
      body: token.body,
      raw: token.raw,
      definitionVersion: 1,
    };
  },
  serialize(block: MacroBlock) {
    return block.raw ?? '';
  },
  render({ block }: MacroRenderProps) {
    return (
      <div className="wiki-macro-unknown" data-macro-type={block.macroType}>
        Unknown macro: {block.macroType}
      </div>
    );
  },
  configure({ block }: MacroConfigProps) {
    return (
      <div style={{ fontSize: 13, color: '#667085' }}>
        This macro is not registered in this NoGira build. It will be preserved exactly
        on save.
        <pre style={{ whiteSpace: 'pre-wrap' }}>{block.raw}</pre>
      </div>
    );
  },
  supportsBody() {
    return true;
  },
  icon() {
    return <HelpCircle size={16} />;
  },
  displayName() {
    return 'Unknown macro';
  },
  category() {
    return MacroCategory.APPS;
  },
  description() {
    return 'Preserves an unregistered macro without changing its markdown.';
  },
  defaultAttributes() {
    return {};
  },
  slashMetadata() {
    return { keywords: [], order: Number.MAX_SAFE_INTEGER };
  },
  includeInSlashMenu: false,
};
