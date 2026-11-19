/**
 * NG-749-P2 — handle types only (no Toast / RichDocumentEditor runtime import).
 * Keeps view-mode WikiPageEditor free of the Editor chunk.
 */
import type { RichDocumentEditorHandle } from '../../../shared/rich-document/editor/RichDocumentEditorHandle';
import type { MacroBlock, WikiBlock } from '../blocks/types';

export type WikiEditorHandle = RichDocumentEditorHandle & {
  insertWikiImage: RichDocumentEditorHandle['insertRichImage'];
  insertWikiMermaid: RichDocumentEditorHandle['insertMermaid'];
};

export type WikiBlockEditorHandle = WikiEditorHandle & {
  insertSeparatorBlock: () => void;
  /** NG-772-P10 — dedicated fenced code block (works in nested columns; not Toast exec). */
  insertCodeBlock: () => void;
  getMacroBlock: (blockId: string) => MacroBlock | null;
  updateMacroBlock: (blockId: string, patch: Partial<MacroBlock>) => void;
  getDiagramBlock: (blockId: string) => Extract<WikiBlock, { type: 'diagram' }> | null;
  updateDiagramBlock: (blockId: string, source: string) => void;
  replaceWikiImage: (
    blockId: string,
    params: { imageUrl: string; alt: string; width?: number }
  ) => void;
  /** NG-772-P1 — canonical Markdown for dirty checks (flush active Toast first). */
  getCanonicalMarkdownForDirtyCheck: () => string;
  /** NG-772-P7 — flush and leave edit mode on the active text block (layout column hand-off). */
  deactivateTextBlock?: () => void;
};
