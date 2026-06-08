import type { RichImageAlign, RichImageCrop } from '../types';

/** Imperative API for rich-document Toast host (NG-610 / NG-517). */
export type RichDocumentEditorHandle = {
  getMarkdown: () => string;
  getMarkdownForSave: () => string;
  flushMarkdownForTab: () => Promise<string>;
  setMarkdown: (markdown: string) => void;
  insertAtCursor: (text: string) => void;
  insertRichImage: (params: {
    imageUrl: string;
    alt: string;
    width?: number;
    align?: RichImageAlign;
  }) => void;
  insertMermaid: (source: string) => void;
  insertMentionMarkdown: (markdownBlock: string) => void;
  /** Call before activity modal opens — Toast loses caret on blur (NGB-054). */
  saveMentionInsertSelection: () => void;
  exec: (command: string, payload?: Record<string, unknown>) => void;
  focus: () => void;
  patchImageFromElement: (
    img: HTMLImageElement,
    patch: { width?: number; align?: RichImageAlign; crop?: RichImageCrop | null },
  ) => void;
  patchImageByAttachmentId: (
    attachmentId: string,
    patch: { width?: number; align?: RichImageAlign; crop?: RichImageCrop | null },
    hints?: { persistSrc?: string; alt?: string },
  ) => void;
};
