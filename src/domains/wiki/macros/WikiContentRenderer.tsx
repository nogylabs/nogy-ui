import { useMemo } from 'react';
import type { WikiTreeNode } from '../api/wiki-api';
import type { WikiAttachment } from '../api/wiki-attachments-api';
import type { MacroBlock } from '../blocks/types';
import { markdownToBlocks } from '../blocks/wiki-block-parse';
import WikiCodeBlock from '../components/WikiCodeBlock';
import WikiDiagramBlock from '../components/WikiDiagramBlock';
import WikiImageBlock from '../components/WikiImageBlock';
import WikiMacroBlock from '../components/WikiMacroBlock';
import WikiSeparatorBlock from '../components/WikiSeparatorBlock';
import WikiTableView from '../components/WikiTableView';
import { WikiLayoutViewContext } from '../blocks/layout/wiki-layout-nested-context';
import { normalizeCalloutMarkdown } from '../utils/wiki-callout-markdown';
import WikiMarkdownRenderer from '../utils/WikiMarkdownRenderer';
import '../styles/wiki-macros.css';

type Props = {
  markdown: string;
  pageId: string;
  childNodes: WikiTreeNode[];
  attachments: WikiAttachment[];
  isEditing: boolean;
  onMacroConfigOpen?: (macroType: string) => void;
  onNavigate?: (pageId: string) => void;
  onImageClick?: (src: string) => void;
  onDiagramOpen?: (source: string) => void;
  onDownloadAttachment?: (attachmentId: string) => void;
  onOpenActivity?: (activityId: string, workspaceId: string) => void;
};

export default function WikiContentRenderer({
  markdown,
  pageId,
  childNodes,
  attachments,
  isEditing,
  onMacroConfigOpen,
  onNavigate,
  onImageClick,
  onDiagramOpen,
  onDownloadAttachment,
  onOpenActivity,
}: Props) {
  const normalizedMarkdown = useMemo(() => normalizeCalloutMarkdown(markdown), [markdown]);
  const blocks = useMemo(() => markdownToBlocks(normalizedMarkdown), [normalizedMarkdown]);
  const viewContext = useMemo(
    () => ({
      childNodes,
      attachments,
      onImageClick,
      onDiagramOpen,
      onDownloadAttachment,
      onOpenActivity,
    }),
    [childNodes, attachments, onImageClick, onDiagramOpen, onDownloadAttachment, onOpenActivity]
  );

  return (
    <WikiLayoutViewContext.Provider value={viewContext}>
    <div className="wiki-content-renderer">
      {blocks.map((block) => {
        if (block.type === 'text') {
          return (
            <WikiMarkdownRenderer
              key={block.id}
              markdown={block.markdown}
              onImageClick={onImageClick}
            />
          );
        }

        if (block.type === 'macro') {
          return (
            <WikiMacroBlock
              key={block.id}
              block={block as MacroBlock}
              markdown={normalizedMarkdown}
              pageId={pageId}
              childNodes={childNodes}
              attachments={attachments}
              isEditing={isEditing}
              onConfigure={(_blockId, macroType) => onMacroConfigOpen?.(macroType)}
              onNavigate={onNavigate}
              onDownloadAttachment={onDownloadAttachment}
              onOpenActivity={onOpenActivity}
            />
          );
        }

        if (block.type === 'separator') return <WikiSeparatorBlock key={block.id} />;

        if (block.type === 'code') {
          return <WikiCodeBlock key={block.id} lang={block.lang} source={block.source} />;
        }

        if (block.type === 'diagram') {
          return (
            <WikiDiagramBlock
              key={block.id}
              source={block.source}
              onOpenModal={onDiagramOpen ? () => onDiagramOpen(block.source) : undefined}
            />
          );
        }

        if (block.type === 'image') {
          return (
            <WikiImageBlock
              key={block.id}
              src={block.src}
              alt={block.alt}
              width={block.width}
              align={block.align}
              crop={block.crop}
              onClick={onImageClick}
            />
          );
        }

        if (block.type === 'table') {
          return <WikiTableView key={block.id} data={block} onImageClick={onImageClick} />;
        }

        if (block.type === 'unknown') {
          return (
            <div key={block.id} className="wiki-macro-unknown">
              {block.raw}
            </div>
          );
        }

        const exhaustive: never = block;
        return exhaustive;
      })}
    </div>
    </WikiLayoutViewContext.Provider>
  );
}
