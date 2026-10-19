import type { RichImageAlign, RichImageCrop } from '../types';
import type { RichDocumentEditorSelection } from '../mermaid/insert-mermaid-fence-in-markdown';

export type RichDocumentEditorWidgetRule = {
  rule: RegExp;
  toDOM: (text: string) => HTMLElement;
};

export type RichDocumentEditorImageBridge = {
  rootClassName: string;
  embeddedClassName: string;
  blobUrlAttr: string;
  clickOutsideSelectors: string[];
  hydrateEditorImages: (root: HTMLElement | null) => Promise<void>;
  mergeEditorImageStateIntoMarkdown: (root: HTMLElement | null, markdown: string) => string;
  applyLayoutFromMarkdownToDom: (root: HTMLElement | null, markdown: string) => void;
  resolveLiveEditorImage: (
    root: HTMLElement | null,
    attachmentId: string,
  ) => HTMLImageElement | null;
  revokeEditorImageBlobs: (root: HTMLElement | null) => void;
  setImageAlignOnElement: (img: HTMLImageElement, align: RichImageAlign) => void;
  setImageCropOnElement: (img: HTMLImageElement, crop: RichImageCrop | null) => void;
  parseAttachmentIdFromSrc: (src: string) => string | null;
  toStoredImageSrc: (imageUrl: string) => string;
  toEditorImageUrl: (imageUrl: string) => string;
  buildExternalImageMarkup: (
    url: string,
    alt: string,
    width: number,
    align: RichImageAlign,
  ) => string;
  isAllowedExternalImageSrc: (src: string) => boolean;
  patchMarkdownImageByAttachmentId: (
    markdown: string,
    attachmentId: string,
    patch: { width?: number; align?: RichImageAlign; crop?: RichImageCrop | null },
    hints?: { persistSrc?: string; alt?: string },
  ) => string;
  patchMarkdownImageByPersistSrc: (
    markdown: string,
    persistSrc: string,
    patch: { width?: number; align?: RichImageAlign; crop?: RichImageCrop | null },
    hints?: { alt?: string; attachmentId?: string },
  ) => string;
  replaceMarkdownImageLinkWithFigureBlock: (
    markdown: string,
    imageUrl: string,
    alt: string,
    width: number,
    align: RichImageAlign,
  ) => string;
  promoteBareAllowedImgToFigureBlocks: (markdown: string) => string;
  defaultPersistSrcForAttachment: (attachmentId: string) => string;
  insertMermaidFenceInMarkdown: (
    markdown: string,
    source: string,
    selection?: RichDocumentEditorSelection,
    toastBridge?: import('./editor-selection-offset').ToastEditorSelectionBridge | null,
  ) => string;
  /** Wiki macros — optional (NG-721 P8-B). */
  prepareEditorMarkdown?: (markdown: string) => string;
  mergeEditorMacroStateIntoMarkdown?: (root: HTMLElement | null, markdown: string) => string;
  hydrateEditorMacros?: (root: HTMLElement | null, pageMarkdown: string) => Promise<void>;
  unmountEditorMacros?: (root: HTMLElement | null) => void;
  editorWidgetRules?: RichDocumentEditorWidgetRule[];
};
