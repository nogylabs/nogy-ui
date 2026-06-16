import type { WikiTreeNode } from '../api/wiki-api';
import type { WikiAttachment } from '../api/wiki-attachments-api';
import { blockRegistry } from '../blocks/registry/macro-registry';
import type { MacroBlock } from '../blocks/types';
import { Settings, Trash2 } from 'lucide-react';

type Props = {
  block: MacroBlock;
  markdown: string;
  pageId: string;
  childNodes: WikiTreeNode[];
  attachments: WikiAttachment[];
  isEditing: boolean;
  onConfigure?: (blockId: string, macroType: string) => void;
  onDelete?: (blockId: string) => void;
  onUpdate?: (blockId: string, patch: Partial<MacroBlock>) => void;
  onNavigate?: (pageId: string) => void;
  onDownloadAttachment?: (attachmentId: string) => void;
  onOpenActivity?: (activityId: string, workspaceId: string) => void;
};

export default function WikiMacroBlock({
  block,
  markdown,
  pageId,
  childNodes,
  attachments,
  isEditing,
  onConfigure,
  onDelete,
  onUpdate,
  onNavigate,
  onDownloadAttachment,
  onOpenActivity,
}: Props) {
  const definition = blockRegistry.resolve(block.macroType);

  return (
    <div className="wiki-block wiki-macro-block" data-macro-type={block.macroType}>
      {definition.render({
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
      })}
      {isEditing && (
        <div className="wiki-macro-block-controls" aria-label={`${block.macroType} controls`}>
          <button
            type="button"
            className="wiki-macro-block-icon-btn"
            title="Configure"
            aria-label="Configure macro"
            onClick={() => onConfigure?.(block.id, block.macroType)}
          >
            <Settings size={15} />
          </button>
          <button
            type="button"
            className="wiki-macro-block-icon-btn"
            title="Delete"
            aria-label="Delete macro"
            onClick={() => onDelete?.(block.id)}
          >
            <Trash2 size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
