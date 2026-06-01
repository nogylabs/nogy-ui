import type { RichDocumentEditorImageBridge } from '../../../shared/rich-document/editor/rich-document-editor-bridge';
import { insertMermaidFenceInMarkdown } from '../../../shared/rich-document/mermaid/insert-mermaid-fence-in-markdown';
import {
  applyLayoutFromMarkdownToDom,
  hydrateWikiEditorImages,
  mergeWikiEditorImageStateIntoMarkdown,
  resolveLiveEditorImage,
  revokeWikiEditorImageBlobs,
  setWikiImageAlignOnElement,
  setWikiImageCropOnElement,
} from './wiki-editor-image-hydrate';
import {
  buildWikiExternalImageMarkup,
  isAllowedExternalImageSrc,
  parseWikiAttachmentIdFromSrc,
  patchMarkdownImageByAttachmentId,
  patchMarkdownImageByPersistSrc,
  promoteBareAllowedImgToFigureBlocks,
  replaceMarkdownImageLinkWithFigureBlock,
  toWikiEditorImageUrl,
  toWikiStoredImageSrc,
} from './wiki-image-markdown';

const WIKI_BLOB_ATTR = 'data-wiki-blob-url';

export function createWikiRichDocumentEditorBridge(): RichDocumentEditorImageBridge {
  return {
    rootClassName: 'wiki-editor-root',
    embeddedClassName: 'wiki-editor-embedded',
    blobUrlAttr: WIKI_BLOB_ATTR,
    clickOutsideSelectors: [
      '.wiki-table-context-bar',
      '.wiki-image-overlay-toolbar',
      '.wiki-image-resize-handle',
    ],
    hydrateEditorImages: hydrateWikiEditorImages,
    mergeEditorImageStateIntoMarkdown: mergeWikiEditorImageStateIntoMarkdown,
    applyLayoutFromMarkdownToDom,
    resolveLiveEditorImage,
    revokeEditorImageBlobs: revokeWikiEditorImageBlobs,
    setImageAlignOnElement: setWikiImageAlignOnElement,
    setImageCropOnElement: setWikiImageCropOnElement,
    parseAttachmentIdFromSrc: parseWikiAttachmentIdFromSrc,
    toStoredImageSrc: toWikiStoredImageSrc,
    toEditorImageUrl: toWikiEditorImageUrl,
    buildExternalImageMarkup: buildWikiExternalImageMarkup,
    isAllowedExternalImageSrc,
    patchMarkdownImageByAttachmentId,
    patchMarkdownImageByPersistSrc,
    replaceMarkdownImageLinkWithFigureBlock,
    promoteBareAllowedImgToFigureBlocks,
    defaultPersistSrcForAttachment: (attachmentId) =>
      `/api/wiki/attachments/${attachmentId}/download?variant=preview`,
    insertMermaidFenceInMarkdown,
  };
}
