import type { WikiTreeNode } from '../api/wiki-api';
import type { WikiAttachment } from '../api/wiki-attachments-api';
import { blockRegistry } from '../blocks/registry/macro-registry';
import type { MacroBlock } from '../blocks/types';
import type { ReactNode } from 'react';
import { Copy, Settings, Trash2 } from 'lucide-react';
import WikiLayoutBlock from './WikiLayoutBlock';

type Props = {
  block: MacroBlock;
  markdown: string;
  pageId: string;
  childNodes: WikiTreeNode[];
  attachments: WikiAttachment[];
  isEditing: boolean;
  onConfigure?: (blockId: string, macroType: string) => void;
  onCopy?: (blockId: string) => void;
  onDelete?: (blockId: string) => void;
  onUpdate?: (blockId: string, patch: Partial<MacroBlock>) => void;
  onNavigate?: (pageId: string) => void;
  onDownloadAttachment?: (attachmentId: string) => void;
  onOpenActivity?: (activityId: string, workspaceId: string) => void;
  /** Rendered next to the Settings icon (e.g. layout column picker). */
  settingsPopover?: ReactNode;
};

export default function WikiMacroBlock({
  block,
  markdown,
  pageId,
  childNodes,
  attachments,
  isEditing,
  onConfigure,
  onCopy,
  onDelete,
  onUpdate,
  onNavigate,
  onDownloadAttachment,
  onOpenActivity,
  settingsPopover,
}: Props) {
  const definition = blockRegistry.resolve(block.macroType);

  return (
    <div className="wiki-block wiki-macro-block" data-macro-type={block.macroType}>
      {block.macroType === 'layout' ? (
        <WikiLayoutBlock
          block={block}
          pageId={pageId}
          isEditing={isEditing}
          onConfigure={() => onConfigure?.(block.id, block.macroType)}
          onUpdate={(patch) => onUpdate?.(block.id, patch)}
          onNavigate={onNavigate}
        />
      ) : (
        definition.render({
          block,
          isEditing,
          context: {
            pageId,
            markdown,
            childNodes,
            attachments,
            onNavigate,
            onDownloadAttachment,
            onOpenActivity,
          },
          onConfigure: undefined,
          onUpdate: (patch) => onUpdate?.(block.id, patch),
        })
      )}
      {isEditing && (
        <div
          className={`wiki-macro-block-controls${settingsPopover ? ' is-open' : ''}`}
          aria-label={`${block.macroType} controls`}
        >
          <button
            type="button"
            className="wiki-macro-block-icon-btn"
            title={block.macroType === 'layout' ? 'Columns' : 'Configure'}
            aria-label={block.macroType === 'layout' ? 'Section columns' : 'Configure macro'}
            data-wiki-columns-trigger={block.macroType === 'layout' ? true : undefined}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onConfigure?.(block.id, block.macroType)}
          >
            <Settings size={15} />
          </button>
          {onCopy ? (
            <button
              type="button"
              className="wiki-macro-block-icon-btn"
              title="Copy"
              aria-label="Copy macro"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onCopy(block.id)}
            >
              <Copy size={15} />
            </button>
          ) : null}
          <button
            type="button"
            className="wiki-macro-block-icon-btn"
            title="Delete"
            aria-label="Delete macro"
            onClick={() => onDelete?.(block.id)}
          >
            <Trash2 size={15} />
          </button>
          {settingsPopover}
        </div>
      )}
    </div>
  );
}
