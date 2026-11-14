import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ClipboardEvent as ReactClipboardEvent,
  type MutableRefObject,
  type ReactNode,
} from 'react';
import { showToast } from '../../../shared/components/toast';
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Copy, Plus, Trash2 } from 'lucide-react';
import type { RichImageAlign, RichImageCrop } from '../../../shared/rich-document/types';
import type { WikiTreeNode } from '../api/wiki-api';
import type { WikiAttachment } from '../api/wiki-attachments-api';
import { blocksToMarkdown } from '../blocks/wiki-block-serialize';
import { markdownToBlocks } from '../blocks/wiki-block-parse';
import type { MacroBlock, TextBlock, WikiBlock } from '../blocks/types';
import WikiEditor from './WikiEditor';
import StaticMarkdownPreview, { type TextBlockClickPoint } from './StaticMarkdownPreview';
import WikiMacroBlock from './WikiMacroBlock';
import WikiCodeBlock from './WikiCodeBlock';
import WikiSeparatorBlock from './WikiSeparatorBlock';
import WikiDiagramBlock from './WikiDiagramBlock';
import WikiImageBlock, { WIKI_IMAGE_BLOCK_ID_ATTR } from './WikiImageBlock';
import WikiPlainTextBlock from './WikiPlainTextBlock';
import WikiTableBlock from './WikiTableBlock';
import type { TableData } from '../blocks/table/wiki-table-model';
import SortableWikiBlockRow from './SortableWikiBlockRow';
import { stripToastTabChromeMarkdown } from '../../../shared/rich-document/editor/toast-tab-chrome';
import { buildMermaidFence } from '../../../shared/rich-document/mermaid/mermaid-validation';
import { formatCanonicalImageBlock } from '../../../shared/rich-document/serializer/format-canonical-image-block';
import {
  parseWikiAttachmentIdFromSrc,
  toWikiStoredImageSrc,
} from '../utils/wiki-image-markdown';
import { normalizeWikiMarkdown } from '../utils/normalize-wiki-markdown';
import {
  deleteBlock as adapterDeleteBlock,
  duplicateBlock as adapterDuplicateBlock,
  insertBlocks as adapterInsertBlocks,
  moveBlock as adapterMoveBlock,
} from '../editor/wiki-editor-adapter';
import {
  collapseAdjacentEmptyTextBlocks,
  isWhitespaceTextBlock,
  stripWhitespaceTextFromInsertion,
} from '../editor/wiki-block-insert-normalize';
import {
  cloneWikiMarkdown,
  copyWikiBlocksToSystemClipboard,
  extractInternalWikiBlocksMarkdown,
  hasCollapsedDomSelection,
  writeWikiBlocksToClipboardData,
} from '../utils/wiki-internal-clipboard';
import { moveBlockIndex } from '../lib/wiki-block-dnd';
import type { WikiBlockEditorHandle, WikiEditorHandle } from './wiki-block-editor-types';
import WikiLayoutPicker from './WikiLayoutPicker';
import {
  convertLayoutPreset,
  layoutPayloadToMarkdown,
  parseLayoutMacroBody,
  parseLayoutRatio,
  serializeLayoutMacroBody,
  wrapMarkdownInLayoutPayload,
  type LayoutPreset,
} from '../blocks/layout/wiki-layout-contract';
import {
  WikiLayoutEditContext,
  type WikiLayoutEditContextValue,
} from '../blocks/layout/wiki-layout-nested-context';
import { tableToMarkdown } from '../blocks/table/wiki-table-model';
import { uploadWikiAttachment } from '../api/wiki-attachments-api';
import { wikiAttachmentImageSrc } from '../utils/wiki-insert-markup';
import { classifyWikiClipboard } from '../utils/wiki-external-clipboard';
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
  caretPoint,
}: {
  blockId: string;
  seedMarkdown: string;
  editorRef: MutableRefObject<WikiEditorHandle | null>;
  onMarkdownChange: (markdown: string) => void;
  onTableCellClick?: (cell: HTMLTableCellElement | null) => void;
  onImageClick?: (img: HTMLImageElement | null) => void;
  onEditorInput?: () => void;
  caretPoint?: TextBlockClickPoint;
}) {
  const [frozenSeed] = useState(seedMarkdown);
  const [frozenCaretPoint] = useState(caretPoint);
  return (
    <WikiEditor
      ref={editorRef}
      editorHeight="auto"
      initialMarkdown={frozenSeed}
      initialCaretPoint={frozenCaretPoint}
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
  onOpenDiagramModal?: (blockId: string, source: string) => void;
  onNavigate?: (pageId: string) => void;
  onDownloadAttachment?: (attachmentId: string) => void;
  onOpenActivity?: (activityId: string, workspaceId: string) => void;
  /** NG-772-P7 — editor hosted inside a layout column (no columns control, no nested layouts). */
  nested?: boolean;
  onActivate?: () => void;
};

/** Handle methods that persist the page; everything else routes to the active column editor. */
const SAVE_HANDLE_KEYS = new Set<string>([
  'getMarkdown',
  'getMarkdownForSave',
  'getCanonicalMarkdownForDirtyCheck',
  'flushMarkdownForTab',
  'setMarkdown',
  'deactivateTextBlock',
]);

type ColumnsPickerState = { blockId: string; anchor: 'chrome' | 'settings' } | null;

function isLayoutMacro(block: WikiBlock): block is MacroBlock {
  return block.type === 'macro' && block.macroType === 'layout';
}

function sanitizeTextMarkdown(markdown: string): string {
  return stripToastTabChromeMarkdown(markdown);
}

function ensureBlocks(markdown: string): WikiBlock[] {
  const blocks = markdownToBlocks(markdown).map((block) =>
    block.type === 'text'
      ? { ...block, markdown: sanitizeTextMarkdown(block.markdown) }
      : block
  );
  if (blocks.length === 0) {
    return [{ id: 'wiki-block-empty', position: 0, type: 'text', markdown: '' }];
  }
  const last = blocks[blocks.length - 1];
  if (last.type === 'text') return blocks;
  return [
    ...blocks,
    { id: `wiki-block-tail-${blocks.length}`, position: blocks.length, type: 'text', markdown: '' },
  ];
}

function renumberBlocks(blocks: WikiBlock[]): WikiBlock[] {
  return blocks.map((block, position) => ({ ...block, position }));
}

function isWhitespaceText(block: WikiBlock): block is TextBlock {
  return isWhitespaceTextBlock(block);
}

/** NG-772-P8A — keep a caret target after image/table/macro so the user can keep typing. */
function ensureTrailingEditableText(blocks: WikiBlock[], nextId: () => string): WikiBlock[] {
  if (blocks.length === 0) {
    return [{ id: nextId(), position: 0, type: 'text', markdown: '' }];
  }
  const last = blocks[blocks.length - 1];
  if (last.type === 'text') return blocks;
  return [...blocks, { id: nextId(), position: blocks.length, type: 'text', markdown: '' }];
}

const WikiBlockEditor = forwardRef<WikiBlockEditorHandle, Props>(function WikiBlockEditorImpl(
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
    onOpenDiagramModal,
    onNavigate,
    onDownloadAttachment,
    onOpenActivity,
    nested = false,
    onActivate,
  },
  ref
) {
  const [blocks, setBlocks] = useState<WikiBlock[]>(() => ensureBlocks(initialMarkdown));
  const [activeBlockId, setActiveBlockId] = useState<string>(() => {
    // Column editors start inactive so several columns do not fight for focus on mount.
    if (nested) return '';
    const first = ensureBlocks(initialMarkdown).find((block) => block.type === 'text');
    return first?.id ?? '';
  });
  /** NG-772-P8B — last focused/clicked block for Ctrl/Cmd+C when DOM selection is collapsed. */
  const [selectedBlockId, setSelectedBlockId] = useState<string>('');
  const selectedBlockIdRef = useRef(selectedBlockId);
  selectedBlockIdRef.current = selectedBlockId;
  const [columnsPicker, setColumnsPicker] = useState<ColumnsPickerState>(null);
  const nestedHandlesRef = useRef(new Map<string, WikiBlockEditorHandle>());
  const activeNestedKeyRef = useRef<string | null>(null);
  const blocksRef = useRef(blocks);
  const activeTextEditorRef = useRef<WikiEditorHandle | null>(null);
  const blockIdCounterRef = useRef(0);
  const plainTextBlockIdsRef = useRef(new Set<string>());
  const pendingCaretRef = useRef<{ blockId: string; point: TextBlockClickPoint } | null>(null);

  const nextBlockId = () => `wiki-block-local-${Date.now()}-${blockIdCounterRef.current++}`;

  const emitBlocks = (nextBlocks: WikiBlock[]) => {
    const collapsed = collapseAdjacentEmptyTextBlocks(nextBlocks);
    const withTail = ensureTrailingEditableText(collapsed, nextBlockId);
    const renumbered = renumberBlocks(withTail);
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

  const updateTableBlock = (blockId: string, data: TableData) => {
    const next = blocksRef.current.map((block) =>
      block.id === blockId && block.type === 'table'
        ? { ...block, ...data, raw: undefined }
        : block
    );
    emitBlocks(next);
    onEditorInput?.();
  };

  const updateDiagramBlock = (blockId: string, source: string) => {
    const next = blocksRef.current.map((block) =>
      block.id === blockId && block.type === 'diagram'
        ? { ...block, source, raw: buildMermaidFence(source) }
        : block
    );
    emitBlocks(next);
    onEditorInput?.();
  };

  const updateCodeBlock = (blockId: string, nextCode: { lang: string; source: string }) => {
    const next = blocksRef.current.map((block) =>
      block.id === blockId && block.type === 'code'
        ? { ...block, lang: nextCode.lang, source: nextCode.source, raw: undefined }
        : block
    );
    emitBlocks(next);
    onEditorInput?.();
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
    onEditorInput?.();
  };

  const insertBlocksAtActiveBoundary = (insertion: WikiBlock[]) => {
    const cleaned = stripWhitespaceTextFromInsertion(insertion);
    if (cleaned.length === 0) return;
    activeTextEditorRef.current?.saveMentionInsertSelection();
    const split = activeTextEditorRef.current?.splitMarkdownForBlockInsert();
    const synced = syncActiveTextBlock();
    const result = adapterInsertBlocks(
      {
        blocks: synced,
        activeBlockId,
        baselineMarkdown: '',
      },
      cleaned,
      nextBlockId,
      {
        split: split
          ? {
              before: sanitizeTextMarkdown(split.before),
              after: sanitizeTextMarkdown(split.after),
            }
          : null,
      }
    );
    if (result.status !== 'ok') return;
    if (split) {
      const afterId = result.snapshot.activeBlockId;
      if (afterId) plainTextBlockIdsRef.current.add(afterId);
    }
    emitBlocks(result.snapshot.blocks);
    if (result.snapshot.activeBlockId) {
      setActiveBlockId(result.snapshot.activeBlockId);
    } else {
      const lastText = [...result.snapshot.blocks].reverse().find((b) => b.type === 'text');
      if (lastText) setActiveBlockId(lastText.id);
    }
    requestAnimationFrame(() => activeTextEditorRef.current?.focus());
  };

  useEffect(() => {
    const next = ensureBlocks(initialMarkdown);
    blocksRef.current = next;
    setBlocks(next);
    setActiveBlockId(nested ? '' : next.find((block) => block.type === 'text')?.id ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMarkdown]);

  const activeNestedHandle = (): WikiBlockEditorHandle | null => {
    const key = activeNestedKeyRef.current;
    return key ? nestedHandlesRef.current.get(key) ?? null : null;
  };

  const deactivateTextBlock = () => {
    syncActiveTextBlock();
    setActiveBlockId('');
  };

  const clearActiveNested = () => {
    const current = activeNestedHandle();
    activeNestedKeyRef.current = null;
    current?.deactivateTextBlock?.();
  };

  const activateNested = (columnKey: string) => {
    if (activeNestedKeyRef.current === columnKey) return;
    activeNestedHandle()?.deactivateTextBlock?.();
    activeNestedKeyRef.current = columnKey;
    deactivateTextBlock();
  };

  const flushNestedEditors = () => {
    for (const handle of nestedHandlesRef.current.values()) handle.getMarkdown();
  };

  const layoutBlockMarkup = (
    preset: LayoutPreset,
    payload: ReturnType<typeof wrapMarkdownInLayoutPayload>,
    attributes: Record<string, string> = {}
  ): MacroBlock => ({
    id: nextBlockId(),
    position: 0,
    type: 'macro',
    macroType: 'layout',
    attributes: { ...attributes, version: '1', preset },
    body: `\n${serializeLayoutMacroBody(payload)}\n`,
    definitionVersion: 1,
  });

  /** NG-772-P7 D8 — every section is 1 column by default; 2/3 wraps it, 1 unwraps a layout. */
  const setSectionPreset = (blockId: string, nextPreset: LayoutPreset) => {
    flushNestedEditors();
    const synced = syncActiveTextBlock();
    const index = synced.findIndex((block) => block.id === blockId);
    if (index < 0) return;
    const block = synced[index];
    let replacement: WikiBlock[];
    let pickerBlockId: string | null = null;

    if (isLayoutMacro(block)) {
      const parsed = parseLayoutMacroBody(block.attributes, block.body ?? '');
      if (!parsed.ok) return;
      if (nextPreset === '100') {
        const markdown = layoutPayloadToMarkdown(parsed.payload);
        const unwrapped = markdown
          ? markdownToBlocks(markdown)
              .filter((item) => !isWhitespaceText(item))
              .map((item) => ({ ...item, id: nextBlockId() }))
          : [];
        replacement = unwrapped.length
          ? unwrapped
          : [{ id: nextBlockId(), position: 0, type: 'text', markdown: '' }];
      } else {
        const converted = convertLayoutPreset(parsed.payload, nextPreset);
        replacement = [
          {
            ...block,
            attributes: { version: '1', preset: nextPreset },
            body: `\n${serializeLayoutMacroBody(converted)}\n`,
            raw: undefined,
          },
        ];
        pickerBlockId = block.id;
      }
    } else {
      if (nextPreset === '100') return;
      const markdown = blocksToMarkdown([block]).trim();
      const wrapped = layoutBlockMarkup(nextPreset, wrapMarkdownInLayoutPayload(markdown, nextPreset));
      replacement = [wrapped];
      pickerBlockId = wrapped.id;
    }

    if (activeBlockId === blockId) setActiveBlockId('');
    activeNestedKeyRef.current = null;
    emitBlocks([...synced.slice(0, index), ...replacement, ...synced.slice(index + 1)]);
    setColumnsPicker((prev) =>
      pickerBlockId && prev ? { blockId: pickerBlockId, anchor: prev.anchor } : null
    );
    onEditorInput?.();
  };

  const setSectionRatio = (blockId: string, ratio: number) => {
    const next = blocksRef.current.map((block) =>
      block.id === blockId && isLayoutMacro(block)
        ? { ...block, attributes: { ...block.attributes, ratio: String(ratio) } }
        : block
    );
    emitBlocks(next);
    onEditorInput?.();
  };

  /** Column "+ Add block": new slash-primed block so the shared component picker opens. */
  const appendSlashBlock = () => {
    const synced = syncActiveTextBlock();
    const id = nextBlockId();
    plainTextBlockIdsRef.current.add(id);
    const kept = synced.length === 1 && isWhitespaceText(synced[0]) ? [] : synced;
    emitBlocks([...kept, { id, position: 0, type: 'text', markdown: '/' }]);
    setActiveBlockId(id);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const el = document.activeElement;
        if (el instanceof HTMLTextAreaElement) el.setSelectionRange(el.value.length, el.value.length);
        onEditorInput?.();
      })
    );
  };

  const renderColumnsPicker = (block: WikiBlock) => {
    let preset: LayoutPreset = '100';
    let ratio: number | null = null;
    if (isLayoutMacro(block)) {
      const parsed = parseLayoutMacroBody(block.attributes, block.body ?? '');
      if (parsed.ok) {
        preset = parsed.preset;
        ratio = parseLayoutRatio(parsed.preset, block.attributes.ratio);
      }
    }
    return (
      <WikiLayoutPicker
        preset={preset}
        ratio={ratio}
        onSelectPreset={(next) => setSectionPreset(block.id, next)}
        onRatioChange={(next) => setSectionRatio(block.id, next)}
        onClose={() => setColumnsPicker(null)}
      />
    );
  };

  const layoutEditContext: WikiLayoutEditContextValue | null = nested
    ? null
    : {
        renderColumnEditor: ({ columnKey, initialMarkdown: columnMarkdown, onMarkdownChange: onColumnChange }) => (
          <WikiBlockEditor
            key={columnKey}
            nested
            ref={(handle) => {
              if (handle) nestedHandlesRef.current.set(columnKey, handle);
              else nestedHandlesRef.current.delete(columnKey);
            }}
            initialMarkdown={columnMarkdown}
            pageId={pageId}
            childNodes={childNodes}
            attachments={attachments}
            onMarkdownChange={onColumnChange}
            onTableCellClick={onTableCellClick}
            onImageClick={onImageClick}
            onEditorInput={onEditorInput}
            onMacroConfigure={onMacroConfigure}
            onReplaceImageBlock={onReplaceImageBlock}
            onOpenDiagramModal={onOpenDiagramModal}
            onNavigate={onNavigate}
            onDownloadAttachment={onDownloadAttachment}
            onOpenActivity={onOpenActivity}
            onActivate={() => activateNested(columnKey)}
          />
        ),
      };

  const insertSeparatorBlock = () => {
    insertBlocksAtActiveBoundary([{ id: nextBlockId(), position: 0, type: 'separator' }]);
  };

  const insertCodeBlock = () => {
    insertBlocksAtActiveBoundary([
      {
        id: nextBlockId(),
        position: 0,
        type: 'code',
        lang: '',
        source: '',
      },
    ]);
    onEditorInput?.();
  };

  useImperativeHandle(ref, () => {
    const self = buildSelfHandle();
    if (nested) return self;
    const routed = { ...self } as Record<string, unknown>;
    for (const key of Object.keys(self)) {
      if (SAVE_HANDLE_KEYS.has(key)) continue;
      routed[key] = (...args: unknown[]) => {
        const target = (activeNestedHandle() ?? self) as unknown as Record<
          string,
          (...a: unknown[]) => unknown
        >;
        return target[key](...args);
      };
    }
    const withFlush =
      <A extends unknown[], R>(fn: (...a: A) => R) =>
      (...args: A): R => {
        flushNestedEditors();
        return fn(...args);
      };
    routed.getMarkdown = withFlush(self.getMarkdown);
    routed.getMarkdownForSave = withFlush(self.getMarkdownForSave);
    routed.getCanonicalMarkdownForDirtyCheck = withFlush(self.getCanonicalMarkdownForDirtyCheck);
    routed.flushMarkdownForTab = withFlush(self.flushMarkdownForTab);
    return routed as unknown as WikiBlockEditorHandle;
  });

  function buildSelfHandle(): WikiBlockEditorHandle {
    return {
    deactivateTextBlock,
    getMarkdown: () => blocksToMarkdown(syncActiveTextBlock()),
    getMarkdownForSave: () => normalizeWikiMarkdown(blocksToMarkdown(syncActiveTextBlock())),
    getCanonicalMarkdownForDirtyCheck: () =>
      normalizeWikiMarkdown(blocksToMarkdown(syncActiveTextBlock())),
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
    insertCodeBlock,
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
    };
  }

  const currentMarkdown = blocksToMarkdown(blocks);

  const copyBlockToClipboard = (blockId: string) => {
    const block = blocksRef.current.find((item) => item.id === blockId);
    if (!block) return;
    setSelectedBlockId(blockId);
    void (async () => {
      const ok = await copyWikiBlocksToSystemClipboard([block]);
      showToast({
        variant: ok ? 'green' : 'red',
        message: ok ? 'Block copied' : 'Could not copy block',
      });
    })();
  };

  const duplicateSelectedBlock = (blockId: string) => {
    const synced = syncActiveTextBlock();
    const result = adapterDuplicateBlock(
      {
        blocks: synced,
        activeBlockId,
        baselineMarkdown: '',
      },
      blockId,
      nextBlockId
    );
    if (result.status !== 'ok') return;
    emitBlocks(result.snapshot.blocks);
    if (result.snapshot.activeBlockId) {
      setActiveBlockId(result.snapshot.activeBlockId);
      setSelectedBlockId(result.snapshot.activeBlockId);
    }
    onEditorInput?.();
    showToast({ variant: 'green', message: 'Block duplicated' });
  };

  const deleteBlock = (blockId: string) => {
    plainTextBlockIdsRef.current.delete(blockId);
    const flushedMarkdown =
      blockId === activeBlockId && activeTextEditorRef.current
        ? sanitizeTextMarkdown(activeTextEditorRef.current.getMarkdownForSave())
        : undefined;
    const result = adapterDeleteBlock(
      {
        blocks: blocksRef.current,
        activeBlockId,
        baselineMarkdown: '',
      },
      blockId,
      nextBlockId,
      flushedMarkdown
    );
    if (result.status !== 'ok') return;
    emitBlocks(result.snapshot.blocks);
    setActiveBlockId(result.snapshot.activeBlockId);
    onEditorInput?.();
  };

  const [liveMessage, setLiveMessage] = useState('');
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    })
  );

  const flushActiveMarkdown = () =>
    activeTextEditorRef.current
      ? sanitizeTextMarkdown(activeTextEditorRef.current.getMarkdownForSave())
      : undefined;

  const commitMoveToIndex = (blockId: string, toIndex: number, announce: string) => {
    syncActiveTextBlock();
    const result = adapterMoveBlock(
      {
        blocks: blocksRef.current,
        activeBlockId,
        baselineMarkdown: '',
      },
      blockId,
      toIndex,
      flushActiveMarkdown()
    );
    if (result.status !== 'ok') return;
    emitBlocks(result.snapshot.blocks);
    setActiveBlockId(result.snapshot.activeBlockId);
    setLiveMessage(announce);
    onEditorInput?.();
  };

  const handleMoveDelta = (blockId: string, delta: -1 | 1) => {
    const next = moveBlockIndex(blocksRef.current, blockId, delta);
    if (!next) return;
    const toIndex = next.findIndex((b) => b.id === blockId);
    commitMoveToIndex(
      blockId,
      toIndex,
      delta < 0 ? 'Block moved up' : 'Block moved down'
    );
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const toIndex = blocksRef.current.findIndex((b) => b.id === String(over.id));
    if (toIndex < 0) return;
    commitMoveToIndex(String(active.id), toIndex, `Block moved to position ${toIndex + 1}`);
  };

  /** NG-772-P8B — copy focused block when DOM selection is collapsed (text ranges stay native). */
  const handleCopyCapture = (event: ReactClipboardEvent<HTMLDivElement>) => {
    if (!hasCollapsedDomSelection()) return;
    const blockId = selectedBlockIdRef.current || activeBlockId;
    if (!blockId) return;
    const block = blocksRef.current.find((item) => item.id === blockId);
    if (!block) return;
    // Active text with caret only: still allow copying the whole text block as markdown.
    if (!event.clipboardData) return;
    event.preventDefault();
    event.stopPropagation();
    writeWikiBlocksToClipboardData(event.clipboardData, [block]);
    showToast({ variant: 'green', message: 'Block copied' });
  };

  /** NG-772-P8A + P8B — internal blocks first, then external / wiki image + spreadsheet. */
  const handlePasteCapture = (event: ReactClipboardEvent<HTMLDivElement>) => {
    const target = event.target as Element | null;
    if (target?.closest?.('.wiki-table-cell-input')) return;

    const internalMarkdown = extractInternalWikiBlocksMarkdown(event.clipboardData);
    if (internalMarkdown) {
      event.preventDefault();
      event.stopPropagation();
      try {
        const insertion = cloneWikiMarkdown(internalMarkdown, nextBlockId);
        if (insertion.length === 0) {
          showToast({ variant: 'yellow', message: 'Nothing to paste from clipboard' });
          return;
        }
        insertBlocksAtActiveBoundary(insertion);
        showToast({ variant: 'green', message: 'Block pasted' });
        onEditorInput?.();
      } catch (err) {
        showToast({
          variant: 'red',
          message: (err as Error)?.message || 'Failed to paste wiki blocks',
        });
      }
      return;
    }

    const classified = classifyWikiClipboard(event.clipboardData);

    if (classified.kind === 'wiki-image' && classified.wikiImage) {
      event.preventDefault();
      event.stopPropagation();
      const { src, alt, width, align } = classified.wikiImage;
      const raw = formatCanonicalImageBlock({
        src,
        alt,
        width: width ?? 700,
        align,
      });
      insertBlocksAtActiveBoundary(
        markdownToBlocks(raw).map((block) => ({ ...block, id: nextBlockId() }))
      );
      showToast({ variant: 'green', message: 'Image pasted' });
      onEditorInput?.();
      return;
    }

    if (classified.kind === 'table' && classified.table) {
      event.preventDefault();
      event.stopPropagation();
      const md = `\n\n${tableToMarkdown(classified.table)}\n\n`;
      try {
        insertBlocksAtActiveBoundary(
          markdownToBlocks(md)
            .filter((block) => !isWhitespaceText(block))
            .map((block) => ({ ...block, id: nextBlockId() }))
        );
        showToast({ variant: 'green', message: 'Table pasted' });
        onEditorInput?.();
      } catch (err) {
        showToast({
          variant: 'red',
          message: (err as Error)?.message || 'Failed to paste table',
        });
        const plain = classified.plain || '';
        if (plain) activeTextEditorRef.current?.insertAtCursor?.(plain);
        onEditorInput?.();
      }
      return;
    }

    if (classified.kind === 'image' && classified.imageFile) {
      event.preventDefault();
      event.stopPropagation();
      const file = classified.imageFile;
      const fallbackName = file.name || 'pasted-image';
      showToast({ variant: 'blue', message: 'Uploading pasted image…' });
      void (async () => {
        try {
          const created = await uploadWikiAttachment(pageId, file, {
            onProgress: (percent) => {
              if (percent === 100) return;
              showToast({ variant: 'blue', message: `Uploading image… ${percent}%` });
            },
          });
          const imageUrl = wikiAttachmentImageSrc(created.attachmentId, created.mimeType);
          const raw = formatCanonicalImageBlock({
            src: imageUrl,
            alt: created.fileName || fallbackName,
            width: 700,
            align: 'center',
          });
          insertBlocksAtActiveBoundary(
            markdownToBlocks(raw).map((block) => ({ ...block, id: nextBlockId() }))
          );
          showToast({ variant: 'green', message: 'Image pasted' });
          onEditorInput?.();
        } catch (err) {
          const message = (err as Error)?.message || 'Failed to upload pasted image';
          showToast({ variant: 'red', message });
          activeTextEditorRef.current?.insertAtCursor?.(fallbackName);
          onEditorInput?.();
        }
      })();
    }
  };

  const editor = (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
        <div
          className={`wiki-block-editor${nested ? ' is-nested' : ''}`}
          data-wiki-editor-scope
          data-wiki-nested-editor={nested ? true : undefined}
          onCopyCapture={handleCopyCapture}
          onPasteCapture={handlePasteCapture}
          onPointerDownCapture={(event) => {
            const target = event.target as Element | null;
            const rowEl = target?.closest?.('[data-block-id]') as HTMLElement | null;
            const blockId = rowEl?.getAttribute?.('data-block-id');
            if (blockId) setSelectedBlockId(blockId);
            if (nested) {
              onActivate?.();
              return;
            }
            if (!target?.closest?.('[data-wiki-nested-editor]')) clearActiveNested();
          }}
          onFocusCapture={(event) => {
            const target = event.target as Element | null;
            const rowEl = target?.closest?.('[data-block-id]') as HTMLElement | null;
            const blockId = rowEl?.getAttribute?.('data-block-id');
            if (blockId) setSelectedBlockId(blockId);
            if (nested) {
              onActivate?.();
              return;
            }
            if (!target?.closest?.('[data-wiki-nested-editor]')) clearActiveNested();
          }}
        >
          <div className="wiki-block-live-region" aria-live="polite">
            {liveMessage}
          </div>
          {blocks.map((block, blockIndex) => {
            const layoutUnsupported =
              isLayoutMacro(block) &&
              !parseLayoutMacroBody(block.attributes, block.body ?? '').ok;
            const canConfigureColumns = !nested && !layoutUnsupported;
            const chromePickerOpen =
              columnsPicker?.blockId === block.id && columnsPicker.anchor === 'chrome';
            const row = (content: ReactNode) => (
              <SortableWikiBlockRow
                key={block.id}
                id={block.id}
                canMoveUp={blockIndex > 0}
                canMoveDown={blockIndex < blocks.length - 1}
                onMoveUp={() => handleMoveDelta(block.id, -1)}
                onMoveDown={() => handleMoveDelta(block.id, 1)}
                onDuplicate={() => {
                  setSelectedBlockId(block.id);
                  duplicateSelectedBlock(block.id);
                }}
                onToggleColumns={
                  canConfigureColumns
                    ? () =>
                        setColumnsPicker((prev) =>
                          prev?.blockId === block.id && prev.anchor === 'chrome'
                            ? null
                            : { blockId: block.id, anchor: 'chrome' }
                        )
                    : undefined
                }
                columnsOpen={chromePickerOpen}
                columnsPicker={chromePickerOpen ? renderColumnsPicker(block) : null}
              >
                {content}
              </SortableWikiBlockRow>
            );
        if (block.type === 'text') {
          const isActive = block.id === activeBlockId;
          const usePlainTextEditor =
            isActive &&
            (block.markdown === '' ||
              block.markdown.trim().startsWith('/') ||
              plainTextBlockIdsRef.current.has(block.id));
          return row(
            <div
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
                  caretPoint={
                    pendingCaretRef.current?.blockId === block.id
                      ? pendingCaretRef.current.point
                      : undefined
                  }
                />
              ) : (
                <StaticMarkdownPreview
                  markdown={block.markdown}
                  onClick={(point) => {
                    syncActiveTextBlock();
                    pendingCaretRef.current = point ? { blockId: block.id, point } : null;
                    setActiveBlockId(block.id);
                  }}
                />
              )}
              <div className="wiki-text-block-controls" aria-label="Text block controls">
                <button
                  type="button"
                  className="wiki-macro-block-icon-btn"
                  title="Copy"
                  aria-label="Copy text block"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                  }}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    copyBlockToClipboard(block.id);
                  }}
                >
                  <Copy size={15} />
                </button>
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
          return row(
            <WikiMacroBlock
              block={block as MacroBlock}
              markdown={currentMarkdown}
              pageId={pageId}
              childNodes={childNodes}
              attachments={attachments}
              isEditing={true}
              onConfigure={(blockId, macroType) => {
                if (macroType === 'layout' && canConfigureColumns) {
                  setColumnsPicker((prev) =>
                    prev?.blockId === blockId && prev.anchor === 'settings'
                      ? null
                      : { blockId, anchor: 'settings' }
                  );
                  return;
                }
                onMacroConfigure?.(blockId, macroType);
              }}
              onCopy={copyBlockToClipboard}
              onDelete={deleteBlock}
              onUpdate={updateMacroBlock}
              onNavigate={onNavigate}
              onDownloadAttachment={onDownloadAttachment}
              onOpenActivity={onOpenActivity}
              settingsPopover={
                columnsPicker?.blockId === block.id && columnsPicker.anchor === 'settings'
                  ? renderColumnsPicker(block)
                  : undefined
              }
            />
          );
        }

        if (block.type === 'separator') {
          return row(
            <WikiSeparatorBlock
              onCopy={() => copyBlockToClipboard(block.id)}
              onDelete={() => deleteBlock(block.id)}
            />
          );
        }

        if (block.type === 'code') {
          return row(
            <WikiCodeBlock
              lang={block.lang}
              source={block.source}
              onChange={(next) => updateCodeBlock(block.id, next)}
              onCopy={() => copyBlockToClipboard(block.id)}
              onDelete={() => deleteBlock(block.id)}
            />
          );
        }

        if (block.type === 'image') {
          return row(
            <WikiImageBlock
              blockId={block.id}
              src={block.src}
              alt={block.alt}
              width={block.width}
              align={block.align}
              crop={block.crop}
              onSelectImage={(image) => onImageClick?.(image)}
              onReplace={() => onReplaceImageBlock?.(block.id)}
              onCopy={() => copyBlockToClipboard(block.id)}
              onDelete={() => deleteBlock(block.id)}
            />
          );
        }

        if (block.type === 'table') {
          return row(
            <WikiTableBlock
              data={block}
              onChange={(data) => updateTableBlock(block.id, data)}
              onCopy={() => copyBlockToClipboard(block.id)}
              onDelete={() => deleteBlock(block.id)}
            />
          );
        }

        if (block.type === 'diagram') {
          return row(
            <WikiDiagramBlock
              source={block.source}
              onOpenModal={() => onOpenDiagramModal?.(block.id, block.source)}
              onCopy={() => copyBlockToClipboard(block.id)}
              onDelete={() => deleteBlock(block.id)}
            />
          );
        }

        return row(
          <div className="wiki-block wiki-unknown-block">
            {block.raw}
          </div>
        );
          })}
          {nested ? (
            <button
              type="button"
              className="wiki-layout-add-block"
              onMouseDown={(event) => event.preventDefault()}
              onClick={appendSlashBlock}
            >
              <Plus size={14} /> Add block
            </button>
          ) : null}
        </div>
      </SortableContext>
    </DndContext>
  );

  if (!layoutEditContext) return editor;
  return (
    <WikiLayoutEditContext.Provider value={layoutEditContext}>{editor}</WikiLayoutEditContext.Provider>
  );
});

export default WikiBlockEditor;
