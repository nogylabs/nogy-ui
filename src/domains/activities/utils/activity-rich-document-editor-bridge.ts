import type { RichDocumentEditorImageBridge } from '../../../shared/rich-document/editor/rich-document-editor-bridge';
import { insertMermaidFenceInMarkdown } from '../../../shared/rich-document/mermaid/insert-mermaid-fence-in-markdown';
import { createActivityEditorImageHydrate } from './activity-editor-image-hydrate';
import {
  activityPersistSrcForAttachment,
  buildActivityExternalImageMarkup,
  isAllowedExternalImageSrc,
  parseActivityAttachmentIdFromSrc,
  patchMarkdownImageByAttachmentId,
  patchMarkdownImageByPersistSrc,
  promoteBareAllowedImgToFigureBlocks,
  replaceMarkdownImageLinkWithFigureBlock,
  toActivityEditorImageUrl,
  toActivityStoredImageSrc,
} from './activity-image-markdown';

export function createActivityRichDocumentEditorBridge(
  activityId: string,
): RichDocumentEditorImageBridge {
  const hydrate = createActivityEditorImageHydrate(activityId);

  return {
    rootClassName: 'activity-description-editor-root wiki-editor-root',
    embeddedClassName: 'wiki-editor-embedded',
    blobUrlAttr: 'data-activity-blob-url',
    clickOutsideSelectors: [
      '.activity-desc-table-context-bar',
      '.activity-desc-image-overlay-toolbar',
      '.activity-desc-image-resize-handle',
    ],
    hydrateEditorImages: hydrate.hydrateEditorImages,
    mergeEditorImageStateIntoMarkdown: hydrate.mergeEditorImageStateIntoMarkdown,
    applyLayoutFromMarkdownToDom: hydrate.applyLayoutFromMarkdownToDom,
    resolveLiveEditorImage: hydrate.resolveLiveEditorImage,
    revokeEditorImageBlobs: hydrate.revokeEditorImageBlobs,
    setImageAlignOnElement: hydrate.setImageAlignOnElement,
    setImageCropOnElement: hydrate.setImageCropOnElement,
    parseAttachmentIdFromSrc: parseActivityAttachmentIdFromSrc,
    toStoredImageSrc: (url) => toActivityStoredImageSrc(activityId, url),
    toEditorImageUrl: toActivityEditorImageUrl,
    buildExternalImageMarkup: buildActivityExternalImageMarkup,
    isAllowedExternalImageSrc,
    patchMarkdownImageByAttachmentId,
    patchMarkdownImageByPersistSrc,
    replaceMarkdownImageLinkWithFigureBlock,
    promoteBareAllowedImgToFigureBlocks,
    defaultPersistSrcForAttachment: (attachmentId) =>
      activityPersistSrcForAttachment(activityId, attachmentId),
    insertMermaidFenceInMarkdown,
  };
}
