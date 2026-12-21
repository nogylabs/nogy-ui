import type { RichDocumentEditorImageBridge } from '../editor/rich-document-editor-bridge';

const identity = (value: string) => value;

/** Portal-safe image bridge: keep markdown as typed, with no staff attachment APIs. */
export const plainRichDocumentBridge: RichDocumentEditorImageBridge = {
  rootClassName: 'activity-description-editor-root wiki-editor-root',
  embeddedClassName: 'wiki-editor-embedded',
  blobUrlAttr: 'data-plain-blob-url',
  clickOutsideSelectors: [],
  hydrateEditorImages: async () => undefined,
  mergeEditorImageStateIntoMarkdown: (_root, markdown) => markdown,
  applyLayoutFromMarkdownToDom: () => undefined,
  resolveLiveEditorImage: () => null,
  revokeEditorImageBlobs: () => undefined,
  setImageAlignOnElement: () => undefined,
  setImageCropOnElement: () => undefined,
  parseAttachmentIdFromSrc: () => null,
  toStoredImageSrc: identity,
  toEditorImageUrl: identity,
  buildExternalImageMarkup: (url, alt) => `![${alt}](${url})`,
  isAllowedExternalImageSrc: (src) => /^https?:\/\//i.test(src),
  patchMarkdownImageByAttachmentId: (markdown) => markdown,
  patchMarkdownImageByPersistSrc: (markdown) => markdown,
  replaceMarkdownImageLinkWithFigureBlock: (markdown) => markdown,
  promoteBareAllowedImgToFigureBlocks: (markdown) => markdown,
  defaultPersistSrcForAttachment: identity,
  insertMermaidFenceInMarkdown: (markdown) => markdown,
};
