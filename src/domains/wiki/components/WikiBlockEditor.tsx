import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type MutableRefObject } from 'react';
import { Trash2 } from 'lucide-react';
import type { RichImageAlign, RichImageCrop } from '../../../shared/rich-document/types';
import type { WikiTreeNode } from '../api/wiki-api';
import type { WikiAttachment } from '../api/wiki-attachments-api';
import { blocksToMarkdown } from '../blocks/wiki-block-serialize';
import { markdownToBlocks } from '../blocks/wiki-block-parse';
import type { MacroBlock, TextBlock, WikiBlock } from '../blocks/types';
import WikiEditor from './WikiEditor';
import StaticMarkdownPreview from './StaticMarkdownPreview';
import WikiMacroBlock from './WikiMacroBlock';
import WikiCodeBlock from './WikiCodeBlock';
import WikiSeparatorBlock from './WikiSeparatorBlock';
import WikiDiagramBlock from './WikiDiagramBlock';
import WikiImageBlock, { WIKI_IMAGE_BLOCK_ID_ATTR } from './WikiImageBlock';
import WikiPlainTextBlock from './WikiPlainTextBlock';
import { stripToastTabChromeMarkdown } from '../../../shared/rich-document/editor/toast-tab-chrome';
import { buildMermaidFence } from '../../../shared/rich-document/mermaid/mermaid-validation';
import { formatCanonicalImageBlock } from '../../../shared/rich-document/serializer/format-canonical-image-block';
import {
  parseWikiAttachmentIdFromSrc,
  toWikiStoredImageSrc,
} from '../utils/wiki-image-markdown';
import { normalizeWikiMarkdown } from '../utils/normalize-wiki-markdown';
import type { WikiBlockEditorHandle, WikiEditorHandle } from './wiki-block-editor-types';
import '../styles/wiki-block-editor.css';

export type { WikiBlockEditorHandle } from './wiki-block-editor-types';

/** NG-769 — freeze Toast seed at handoff so live block.markdown echoes cannot rehydrate caret. */
function WikiToastTextBlock({
  seedMarkdown,
  editorRef,
  onMarkdownChange,
  onTableCellClick,
  onImageClick,
  onEditorInput,
}: {
  blockId: string;
  seedMarkdown: string;
  editorRef: MutableRefObject<WikiEditorHandle | null>;
  onMarkdownChange: (markdown: string) => void;
  onTableCellClick?: (cell: HTMLTableCellElement | null) => void;
  onImageClick?: (img: HTMLImageElement | null) => void;
  onEditorInput?: () => void;
}) {
  const [frozenSeed] = useState(seedMarkdown);
  return (
    <WikiEditor
      ref={editorRef}
      editorHeight="auto"
      initialMarkdown={frozenSeed}
      onMarkdownChange={onMarkdownChange}
      onTableCellClick={onTableCellClick}
      onImageClick={onImageClick}
      onEditorInput={onEditorInput}
    />
  );
}

type Props = {
  initialMarkdown: string;
  pageId: string;
  childNodes: WikiTreeNode[];
  attachments: WikiAttachment[];
  onMarkdownChange: (markdown: string) => void;
  onTableCellClick?: (cell: HTMLTableCellElement | null) => void;
  onImageClick?: (img: HTMLImageElement | null) => void;
  onEditorInput?: () => void;
  onMacroConfigure?: (blockId: string, macroType: string) => void;
  onReplaceImageBlock?: (blockId: string) => void;
  onNavigate?: (pageId: string) => void;
  onDownloadAttachment?: (attachmentId: string) => void;
  onOpenActivity?: (activityId: string, workspaceId: string) => void;
};

function sanitizeTextMarkdown(markdown: string): string {
  return stripToastTabChromeMarkdown(markdown);
}

function ensureBlocks(markdown: string): WikiBlock[] {
  const blocks = markdownToBlocks(markdown).map((block) =>
    block.type === 'text'
      ? { ...block, markdown: sanitizeTextMarkdown(block.markdown) }
      : block
  );
  if (blocks.length > 0) return blocks;
  return [{ id: 'wiki-block-empty', position: 0, type: 'text', markdown: '' }];
}

function renumberBlocks(blocks: WikiBlock[]): WikiBlock[] {
  return blocks.map((block, position) => ({ ...block, position }));
}

function isWhitespaceText(block: WikiBlock): block is TextBlock {
  return block.type === 'text' && block.markdown.trim() === '';
}

const WikiBlockEditor = forwardRef<WikiBlockEditorHandle, Props>(function WikiBlockEditor(
  {
    initialMarkdown,
    pageId,
    childNodes,
    attachments,
    onMarkdownChange,
    onTableCellClick,
    onImageClick,
    onEditorInput,
    onMacroConfigure,
    onReplaceImageBlock,
    onNavigate,
    onDownloadAttachment,
    onOpenActivity,
  },
  ref
) {
  const [blocks, setBlocks] = useState<WikiBlock[]>(() => ensureBlocks(initialMarkdown));
  const [activeBlockId, setActiveBlockId] = useState<string>(() => {
    const first = ensureBlocks(initialMarkdown).find((block) => block.type === 'text');
    return first?.id ?? '';
  });
  const blocksRef = useRef(blocks);
  const activeTextEditorRef = useRef<WikiEditorHandle | null>(null);
  const blockIdCounterRef = useRef(0);
  const plainTextBlockIdsRef = useRef(new Set<string>());

  const nextBlockId = () => `wiki-block-local-${Date.now()}-${blockIdCounterRef.current++}`;

  const emitBlocks = (nextBlocks: WikiBlock[]) => {
    const renumbered = renumberBlocks(nextBlocks);
    blocksRef.current = renumbered;
    setBlocks(renumbered);
    onMarkdownChange(blocksToMarkdown(renumbered));
  };

  const syncActiveTextBlock = () => {
    const handle = activeTextEditorRef.current;
    if (!handle || !activeBlockId) return blocksRef.current;
    const markdown = sanitizeTextMarkdown(handle.getMarkdownForSave());
    const nextBlocks = blocksRef.current.map((block) =>
      block.id === activeBlockId && block.type === 'text'
        ? { ...block, markdown }
        : block
    );
    blocksRef.current = nextBlocks;
    setBlocks(nextBlocks);
    onMarkdownChange(blocksToMarkdown(nextBlocks));
    return nextBlocks;
  };

  const updateMacroBlock = (blockId: string, patch: Partial<MacroBlock>) => {
    const next = blocksRef.current.map((block) =>
      block.id === blockId && block.type === 'macro'
        ? { ...block, ...patch, attributes: patch.attributes ?? block.attributes }
        : block
    );
    emitBlocks(next);
  };

  const updateDiagramBlock = (blockId: string, source: string) => {
    const next = blocksRef.current.map((block) =>
      block.id === blockId && block.type === 'diagram'
        ? { ...block, source, raw: buildMermaidFence(source) }
        : block
    );
    emitBlocks(next);
  };

  const replaceImageBlock = (
    blockId: string,
    params: { imageUrl: string; alt: string; width?: number }
  ) => {
    const storedSrc = toWikiStoredImageSrc(params.imageUrl);
    const attachmentId = parseWikiAttachmentIdFromSrc(storedSrc);
    const next = blocksRef.current.map((block) => {
      if (block.id !== blockId || block.type !== 'image') return block;
      return {
        ...block,
        src: storedSrc,
        alt: params.alt,
        width: params.width ?? block.width,
        attachmentId: attachmentId ?? undefined,
        crop: null,
        raw: undefined,
      };
    });
    emitBlocks(next);
  };

  const patchImageBlock = (
    blockId: string,
    patch: { width?: number; align?: RichImageAlign; crop?: RichImageCrop | null }
  ) => {
    const next = blocksRef.current.map((block) => {
      if (block.id !== blockId || block.type !== 'image') return block;
      return {
        ...block,
        width: patch.width ?? block.width,
        align: patch.align ?? block.align,
        crop: patch.crop !== undefined ? patch.crop : block.crop,
        raw: undefined,
      };
    });
    emitBlocks(next);
  };

  const insertBlocksAtActiveBoundary = (insertion: WikiBlock[]) => {
    activeTextEditorRef.current?.saveMentionInsertSelection();
    const split = activeTextEditorRef.current?.splitMarkdownForBlockInsert();
    const synced = syncActiveTextBlock();
    const activeIndex = synced.findIndex((block) => block.id === activeBlockId);
    if (activeIndex < 0) {
      emitBlocks([...synced, ...insertion]);
      return;
    }
    if (!split) {
      emitBlocks([
        ...synced.slice(0, activeIndex + 1),
        ...insertion,
        ...synced.slice(activeIndex + 1),
      ]);
      return;
    }

    const beforeBlock: TextBlock = {
      id: activeBlockId || nextBlockId(),
      position: 0,
      type: 'text',
      markdown: sanitizeTextMarkdown(split.before),
    };
    const afterBlock: TextBlock = {
      id: nextBlockId(),
      position: 0,
      type: 'text',
      markdown: sanitizeTextMarkdown(split.after),
    };
    plainTextBlockIdsRef.current.add(afterBlock.id);
    const replacement: WikiBlock[] = [
      ...(split.before.trim() ? [beforeBlock] : []),
      ...insertion,
      afterBlock,
    ];
    emitBlocks([
      ...synced.slice(0, activeIndex),
      ...replacement,
      ...synced.slice(activeIndex + 1),
    ]);
    setActiveBlockId(afterBlock.id);
    requestAnimationFrame(() => activeTextEditorRef.current?.focus());
  };

  useEffect(() => {
    const next = ensureBlocks(initialMarkdown);
    blocksRef.current = next;
    setBlocks(next);
    setActiveBlockId(next.find((block) => block.type === 'text')?.id ?? '');
  }, [initialMarkdown]);

  const insertSeparatorBlock = () => {
    insertBlocksAtActiveBoundary([{ id: nextBlockId(), position: 0, type: 'separator' }]);
  };

  useImperativeHandle(ref, () => ({
    getMarkdown: () => blocksToMarkdown(syncActiveTextBlock()),
    getMarkdownForSave: () => normalizeWikiMarkdown(blocksToMarkdown(syncActiveTextBlock())),
    flushMarkdownForTab: async () => {
      const activeMarkdown = await activeTextEditorRef.current?.flushMarkdownForTab();
      if (activeMarkdown !== undefined && activeBlockId) {
        const nextMarkdown = sanitizeTextMarkdown(activeMarkdown);
        const nextBlocks = blocksRef.current.map((block) =>
          block.id === activeBlockId && block.type === 'text'
            ? { ...block, markdown: nextMarkdown }
            : block
        );
        emitBlocks(nextBlocks);
        return normalizeWikiMarkdown(blocksToMarkdown(nextBlocks));
      }
      return normalizeWikiMarkdown(blocksToMarkdown(syncActiveTextBlock()));
    },
    setMarkdown: (markdown: string) => {
      const next = ensureBlocks(markdown);
      emitBlocks(next);
      setActiveBlockId(next.find((block) => block.type === 'text')?.id ?? '');
    },
    insertSeparatorBlock,
    insertAtCursor: (text: string) => activeTextEditorRef.current?.insertAtCursor(text),
    insertRichImage: (params: {
      imageUrl: string;
      alt: string;
      width?: number;
      align?: RichImageAlign;
    }) => {
      const raw = formatCanonicalImageBlock({
        src: params.imageUrl,
        alt: params.alt,
        width: params.width,
        align: params.align ?? 'center',
      });
      insertBlocksAtActiveBoundary(
        markdownToBlocks(raw).map((block) => ({ ...block, id: nextBlockId() }))
      );
    },
    insertWikiImage: (params: {
      imageUrl: string;
      alt: string;
      width?: number;
      align?: RichImageAlign;
    }) => {
      const raw = formatCanonicalImageBlock({
        src: params.imageUrl,
        alt: params.alt,
        width: params.width,
        align: params.align ?? 'center',
      });
      insertBlocksAtActiveBoundary(
        markdownToBlocks(raw).map((block) => ({ ...block, id: nextBlockId() }))
      );
    },
    insertMermaid: (source: string) => {
      const raw = buildMermaidFence(source);
      insertBlocksAtActiveBoundary(
        markdownToBlocks(raw).map((block) => ({ ...block, id: nextBlockId() }))
      );
    },
    insertWikiMermaid: (source: string) => {
      const raw = buildMermaidFence(source);
      insertBlocksAtActiveBoundary(
        markdownToBlocks(raw).map((block) => ({ ...block, id: nextBlockId() }))
      );
    },
    insertMentionMarkdown: (markdownBlock: string) => {
      const parsed = markdownToBlocks(markdownBlock).filter((block) => !isWhitespaceText(block));
      const insertion = (parsed.length > 0 ? parsed : markdownToBlocks(markdownBlock)).map(
        (block) => ({
          ...block,
          id: nextBlockId(),
        })
      );
      const insertsBlockBoundary = insertion.some((block) => block.type !== 'text');
      if (!insertsBlockBoundary) {
        activeTextEditorRef.current?.insertMentionMarkdown(markdownBlock);
        return;
      }
      insertBlocksAtActiveBoundary(insertion);
    },
    saveMentionInsertSelection: () => activeTextEditorRef.current?.saveMentionInsertSelection(),
    exec: (command: string, payload?: Record<string, unknown>) =>
      activeTextEditorRef.current?.exec(command, payload),
    focus: () => {
      if (activeTextEditorRef.current) {
        activeTextEditorRef.current.focus();
        return;
      }
      const firstText = blocksRef.current.find((block) => block.type === 'text');
      if (firstText) setActiveBlockId(firstText.id);
    },
    patchImageFromElement: (
      img: HTMLImageElement,
      patch: { width?: number; align?: RichImageAlign; crop?: RichImageCrop | null }
    ) => {
      const blockId = img.getAttribute(WIKI_IMAGE_BLOCK_ID_ATTR);
      if (blockId) {
        patchImageBlock(blockId, patch);
        return;
      }
      activeTextEditorRef.current?.patchImageFromElement(img, patch);
    },
    patchImageByAttachmentId: (
      attachmentId: string,
      patch: { width?: number; align?: RichImageAlign; crop?: RichImageCrop | null },
      hints?: { persistSrc?: string; alt?: string }
    ) => activeTextEditorRef.current?.patchImageByAttachmentId(attachmentId, patch, hints),
    getSlashCommandContext: () => activeTextEditorRef.current?.getSlashCommandContext() ?? null,
    removeSlashCommandAtCaret: () => activeTextEditorRef.current?.removeSlashCommandAtCaret(),
    splitMarkdownAtSlashCommand: () =>
      activeTextEditorRef.current?.splitMarkdownAtSlashCommand() ?? null,
    splitMarkdownAtCursor: () => activeTextEditorRef.current?.splitMarkdownAtCursor() ?? null,
    splitMarkdownForBlockInsert: () =>
      activeTextEditorRef.current?.splitMarkdownForBlockInsert() ?? null,
    getMacroBlock: (blockId: string) => {
      const block = blocksRef.current.find((item) => item.id === blockId);
      return block?.type === 'macro' ? block : null;
    },
    updateMacroBlock,
    getDiagramBlock: (blockId: string) => {
      const block = blocksRef.current.find((item) => item.id === blockId);
      return block?.type === 'diagram' ? block : null;
    },
    updateDiagramBlock,
    replaceWikiImage: replaceImageBlock,
  }));

  const currentMarkdown = blocksToMarkdown(blocks);

  const deleteBlock = (blockId: string) => {
    plainTextBlockIdsRef.current.delete(blockId);
    const filtered = blocksRef.current.filter((block) => block.id !== blockId);
    const next = filtered.length > 0 ? filtered : ensureBlocks('');
    emitBlocks(next);
    if (blockId === activeBlockId) {
      setActiveBlockId(next.find((block) => block.type === 'text')?.id ?? '');
    }
  };

  return (
    <div className="wiki-block-editor">
      {blocks.map((block) => {
        if (block.type === 'text') {
          const isActive = block.id === activeBlockId;
          const usePlainTextEditor =
            isActive &&
            (block.markdown === '' ||
              block.markdown.trim().startsWith('/') ||
              plainTextBlockIdsRef.current.has(block.id));
          return (
            <div
              key={block.id}
              className={`wiki-block wiki-text-block${isActive ? ' is-editing' : ''}`}
            >
              {usePlainTextEditor ? (
                <WikiPlainTextBlock
                  key={block.id}
                  ref={activeTextEditorRef}
                  initialMarkdown={block.markdown}
                  onMarkdownChange={(markdown) => {
                    if (markdown !== '' && !markdown.trim().startsWith('/')) {
                      plainTextBlockIdsRef.current.delete(block.id);
                    }
                    const next = blocksRef.current.map((item) =>
                      item.id === block.id && item.type === 'text'
                        ? { ...item, markdown }
                        : item
                    );
                    blocksRef.current = next;
                    setBlocks(next);
                    onMarkdownChange(blocksToMarkdown(next));
                  }}
                  onEditorInput={onEditorInput}
                />
              ) : isActive ? (
                <WikiToastTextBlock
                  key={`toast-${block.id}`}
                  blockId={block.id}
                  seedMarkdown={block.markdown}
                  editorRef={activeTextEditorRef}
                  onMarkdownChange={(markdown) => {
                    const nextMarkdown = sanitizeTextMarkdown(markdown);
                    const next = blocksRef.current.map((item) =>
                      item.id === block.id && item.type === 'text'
                        ? { ...item, markdown: nextMarkdown }
                        : item
                    );
                    blocksRef.current = next;
                    setBlocks(next);
                    onMarkdownChange(blocksToMarkdown(next));
                  }}
                  onTableCellClick={onTableCellClick}
                  onImageClick={onImageClick}
                  onEditorInput={onEditorInput}
                />
              ) : (
                <StaticMarkdownPreview
                  markdown={block.markdown}
                  onClick={() => {
                    syncActiveTextBlock();
                    setActiveBlockId(block.id);
                  }}
                />
              )}
              <div className="wiki-text-block-controls" aria-label="Text block controls">
                <button
                  type="button"
                  className="wiki-macro-block-icon-btn"
                  title="Delete"
                  aria-label="Delete text block"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                  }}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    deleteBlock(block.id);
                  }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          );
        }

        if (block.type === 'macro') {
          return (
            <WikiMacroBlock
              key={block.id}
              block={block as MacroBlock}
              markdown={currentMarkdown}
              pageId={pageId}
              childNodes={childNodes}
              attachments={attachments}
              isEditing={true}
              onConfigure={(blockId, macroType) => onMacroConfigure?.(blockId, macroType)}
              onDelete={deleteBlock}
              onUpdate={updateMacroBlock}
              onNavigate={onNavigate}
              onDownloadAttachment={onDownloadAttachment}
              onOpenActivity={onOpenActivity}
            />
          );
        }

        if (block.type === 'separator') {
          return <WikiSeparatorBlock key={block.id} onDelete={() => deleteBlock(block.id)} />;
        }

        if (block.type === 'code') {
          return (
            <WikiCodeBlock
              key={block.id}
              lang={block.lang}
              source={block.source}
              onDelete={() => deleteBlock(block.id)}
            />
          );
        }

        if (block.type === 'image') {
          return (
            <WikiImageBlock
              key={block.id}
              blockId={block.id}
              src={block.src}
              alt={block.alt}
              width={block.width}
              align={block.align}
              crop={block.crop}
              onSelectImage={(image) => onImageClick?.(image)}
              onReplace={() => onReplaceImageBlock?.(block.id)}
              onDelete={() => deleteBlock(block.id)}
            />
          );
        }

        if (block.type === 'diagram') {
          return (
            <WikiDiagramBlock
              key={block.id}
              source={block.source}
              onSourceChange={(source) => updateDiagramBlock(block.id, source)}
              onDelete={() => deleteBlock(block.id)}
            />
          );
        }

        return (
          <div key={block.id} className="wiki-block wiki-unknown-block">
            {block.raw}
          </div>
        );
      })}
    </div>
  );
});

export default WikiBlockEditor;
