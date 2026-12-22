import type { Element } from 'hast';
import { useNavigate } from 'react-router-dom';
import WikiAuthImage from '../components/WikiAuthImage';
import RichMarkdownRendererCore, {
  hastDataAttr,
} from '../../../shared/rich-document/renderer/RichMarkdownRendererCore';
import { isAllowedExternalImageSrc } from './wiki-image-markdown';
import { isInternalWikiAttachmentSrc } from './wiki-insert-markup';
import { wikiPagePath } from './wiki-page-path';
import '../styles/wiki-markdown.css';

type Props = {
  markdown: string;
  className?: string;
  onImageClick?: (src: string) => void;
};

function resolveWikiImageSrcForView(src: string, node: Element | undefined): string | null {
  if (isInternalWikiAttachmentSrc(src)) return src;

  const persist = hastDataAttr(node, 'data-wiki-persist-src');
  if (persist && isInternalWikiAttachmentSrc(persist)) return persist;

  const attachmentId = hastDataAttr(node, 'data-wiki-attachment-id');
  if (attachmentId) {
    return `/api/wiki/attachments/${attachmentId}/download?variant=preview`;
  }

  if (src.startsWith('blob:') || src.startsWith('data:')) {
    return null;
  }

  return src;
}

export default function WikiMarkdownRenderer({ markdown, className, onImageClick }: Props) {
  const navigate = useNavigate();

  return (
    <RichMarkdownRendererCore
      markdown={markdown}
      className={className}
      emptyPlaceholder="_Empty page_"
      resolveImageSrcForView={resolveWikiImageSrcForView}
      onImageClick={onImageClick}
      onUserMentionClick={({ userId }) => {
        navigate(`/account/${userId}`);
      }}
      onActivityMentionClick={({ activityId, key, workspaceId }) => {
        if (workspaceId && activityId) {
          navigate(`/workspaces/${workspaceId}/activities/${encodeURIComponent(activityId)}`);
          return;
        }
        navigate(`/activities/${encodeURIComponent(activityId || key)}`);
      }}
      onWikiMentionClick={({ pageId, workspaceId }) => {
        navigate(wikiPagePath(workspaceId, pageId));
      }}
      onWhiteboardMentionClick={({ whiteboardId, workspaceId }) => {
        navigate(`/workspaces/${workspaceId}/whiteboards/${whiteboardId}`);
      }}
      renderAuthenticatedImage={({
        resolvedSrc,
        alt,
        width,
        height,
        cropProps,
        onImageClick: onClick,
      }) => {
        if (!resolvedSrc.startsWith('/api/wiki/attachments/')) {
          return null;
        }
        return (
          <WikiAuthImage
            src={resolvedSrc}
            alt={alt}
            width={width}
            height={height}
            {...cropProps}
            onClick={
              onClick
                ? (e) => {
                    e.preventDefault();
                    onClick(resolvedSrc);
                  }
                : undefined
            }
            style={onClick ? { cursor: 'zoom-in' } : undefined}
          />
        );
      }}
    />
  );
}

// Re-export for wiki-editor-image-hydrate consumers
export { hastDataAttr, resolveWikiImageSrcForView };
