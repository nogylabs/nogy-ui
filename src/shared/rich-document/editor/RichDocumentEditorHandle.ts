import type { RichImageAlign, RichImageCrop } from '../types';

export type RichDocumentSlashCommandContext = {
  filter: string;
  anchorRect: DOMRect;
};

export type RichDocumentMentionTriggerContext = {
  trigger: '@' | '#';
  filter: string;
  anchorRect: DOMRect;
};

export type RichDocumentSlashCommandSplit = {
  before: string;
  after: string;
};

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
  /** NG-721 P8-A — slash menu state from Toast markdown + ProseMirror caret. */
  getSlashCommandContext: () => RichDocumentSlashCommandContext | null;
  /** NG-788-P2 — `@` / `#` mention trigger at caret. */
  getMentionTriggerContext: () => RichDocumentMentionTriggerContext | null;
  /** NG-721 P8-B — remove `/` or `/filter` before modal insert or pick. */
  removeSlashCommandAtCaret: () => void;
  splitMarkdownAtSlashCommand: () => RichDocumentSlashCommandSplit | null;
  /** NG-722-P16 — split active text block at caret (toolbar / Insert menu). */
  splitMarkdownAtCursor: () => RichDocumentSlashCommandSplit | null;
  /** NG-722-P19-D — exact block insertion split preservation. */
  splitMarkdownForBlockInsert: () => RichDocumentSlashCommandSplit | null;
};
