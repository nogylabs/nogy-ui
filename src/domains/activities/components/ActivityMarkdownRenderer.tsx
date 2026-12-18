import type { Element } from 'hast';
import { useNavigate } from 'react-router-dom';
import ActivityAuthImage from './ActivityAuthImage';
import RichMarkdownRendererCore, {
  hastBrandDataAttr,
} from '../../../shared/rich-document/renderer/RichMarkdownRendererCore';
import {
  isInternalActivityAttachmentSrc,
  parseActivityAttachmentIdFromSrc,
  parseActivityIdFromAttachmentSrc,
} from '../utils/activity-insert-markup';
import { activityPersistSrcForAttachment } from '../utils/activity-image-markdown';
import '../../../domains/wiki/styles/wiki-markdown.css';

type Props = {
  markdown: string;
  activityId: string;
  className?: string;
};

function resolveActivityImageSrcForView(
  src: string,
  node: Element | undefined,
  activityId: string,
): string | null {
  if (isInternalActivityAttachmentSrc(src)) return src;

  const persist = hastBrandDataAttr(node, 'data-nogy-persist-src');
  if (persist && isInternalActivityAttachmentSrc(persist)) return persist;

  const attachmentId = hastBrandDataAttr(node, 'data-nogy-attachment-id');
  if (attachmentId) {
    return activityPersistSrcForAttachment(activityId, attachmentId);
  }

  if (src.startsWith('blob:') || src.startsWith('data:')) {
    return null;
  }

  return src;
}

export default function ActivityMarkdownRenderer({ markdown, activityId, className }: Props) {
  const navigate = useNavigate();

  return (
    <RichMarkdownRendererCore
      markdown={markdown}
      className={className}
      emptyPlaceholder="Click to add description..."
      contentClassName="wiki-content wiki-markdown-view activity-description-view"
      resolveImageSrcForView={(src, node) => resolveActivityImageSrcForView(src, node, activityId)}
      onUserMentionClick={({ userId }) => {
        navigate(`/account/${userId}`);
      }}
      onActivityMentionClick={({ activityId: targetId, workspaceId, key }) => {
        if (workspaceId && targetId) {
          navigate(`/workspaces/${workspaceId}/activities/${targetId}`);
          return;
        }
        if (targetId || key) {
          navigate(`/activities/${targetId || key}`);
        }
      }}
      renderAuthenticatedImage={({
        resolvedSrc,
        alt,
        width,
        height,
        cropProps,
      }) => {
        if (!resolvedSrc.startsWith('/api/activities/')) {
          return null;
        }
        const aid = parseActivityIdFromAttachmentSrc(resolvedSrc) || activityId;
        const attId = parseActivityAttachmentIdFromSrc(resolvedSrc);
        if (!attId) return null;
        const normalized = activityPersistSrcForAttachment(aid, attId);
        return (
          <ActivityAuthImage
            src={normalized}
            alt={alt}
            width={width}
            height={height}
            {...cropProps}
          />
        );
      }}
    />
  );
}
