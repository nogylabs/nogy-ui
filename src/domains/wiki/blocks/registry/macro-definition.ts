import type { ReactElement } from 'react';
import type { WikiTreeNode } from '../../api/wiki-api';
import type { WikiAttachment } from '../../api/wiki-attachments-api';
import type { MacroBlock, WikiMacroToken } from '../types';

export enum MacroCategory {
  NAVIGATION = 'navigation',
  CONTENT = 'content',
  REPORTING = 'reporting',
  APPS = 'apps',
  MEDIA = 'media',
}

export type MacroRenderContext = {
  pageId: string;
  markdown: string;
  childNodes: WikiTreeNode[];
  attachments: WikiAttachment[];
  onNavigate?: (pageId: string) => void;
  onDownloadAttachment?: (attachmentId: string) => void;
  onOpenActivity?: (activityId: string, workspaceId: string) => void;
};

export type MacroRenderProps = {
  block: MacroBlock;
  isEditing: boolean;
  context: MacroRenderContext;
  onConfigure?: () => void;
  onUpdate?: (patch: Partial<MacroBlock>) => void;
};

export type MacroConfigProps = {
  block: MacroBlock;
  onChange: (patch: Partial<MacroBlock>) => void;
};

export type SlashMetadata = {
  keywords: string[];
  order: number;
};

/** NG-772-P1 — registry-backed insertion catalog entry (picker consumes in P3). */
export type InsertionCatalogEntry = {
  id: string;
  label: string;
  description: string;
  category: MacroCategory;
  keywords: string[];
  order: number;
  macroType: string;
  supportedPresentations: Array<'editor' | 'markdown'>;
  configurationMode: 'panel' | 'none';
};

export interface MacroDefinition {
  type: string;
  version: number;
  parse(token: WikiMacroToken): MacroBlock;
  serialize(block: MacroBlock): string;
  render(props: MacroRenderProps): ReactElement;
  configure(props: MacroConfigProps): ReactElement;
  supportsBody(): boolean;
  icon(): ReactElement;
  displayName(): string;
  category(): MacroCategory;
  description(): string;
  defaultAttributes(): Record<string, string>;
  slashMetadata(): SlashMetadata;
  includeInSlashMenu?: boolean;
}

export interface MacroProvider {
  id: string;
  getMacros(): MacroDefinition[];
}
