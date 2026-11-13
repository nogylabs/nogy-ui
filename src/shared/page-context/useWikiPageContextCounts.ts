import { useCallback, useEffect, useState } from 'react';
import { fetchWikiBacklinks } from '../../domains/relationships/api/relationships-api';
import { listWikiPageAttachments } from '../../domains/wiki/api/wiki-attachments-api';
import { listWikiPageComments } from '../../domains/wiki/comments/wiki-page-comments-api';

/**
 * NG-769 / Q769.2=A — lightweight counts on page open; full panels stay lazy.
 */
export function useWikiPageContextCounts(pageId: string) {
  const [linkCount, setLinkCount] = useState(0);
  const [attachmentCount, setAttachmentCount] = useState(0);
  const [commentCount, setCommentCount] = useState(0);

  const refresh = useCallback(async () => {
    if (!pageId) {
      setLinkCount(0);
      setAttachmentCount(0);
      setCommentCount(0);
      return;
    }
    try {
      const [links, attachments, comments] = await Promise.all([
        fetchWikiBacklinks(pageId).catch(() => []),
        listWikiPageAttachments(pageId).catch(() => []),
        listWikiPageComments({ pageId, limit: 1 }).catch(() => ({ items: [], totalCount: 0, nextCursor: null })),
      ]);
      setLinkCount(Array.isArray(links) ? links.length : 0);
      setAttachmentCount(Array.isArray(attachments) ? attachments.length : 0);
      setCommentCount(
        typeof comments?.totalCount === 'number'
          ? comments.totalCount
          : Array.isArray(comments?.items)
            ? comments.items.length
            : 0,
      );
    } catch {
      setLinkCount(0);
      setAttachmentCount(0);
      setCommentCount(0);
    }
  }, [pageId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { linkCount, attachmentCount, commentCount, refresh };
}
