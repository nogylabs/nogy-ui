import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  History,
  Link2,
  List,
  MessageSquare,
  Paperclip,
} from 'lucide-react';
import WikiUsedByActivities from '../../domains/relationships/components/WikiUsedByActivities';
import WikiAttachmentPanel from '../../domains/wiki/components/WikiAttachmentPanel';
import WikiPageCommentsSection from '../../domains/wiki/components/WikiPageCommentsSection';
import WikiPageHistorySection from '../../domains/wiki/components/WikiPageHistorySection';
import MobileActivityQuickCommentSheet from '../../domains/activities/components/MobileActivityQuickCommentSheet';
import { useWikiAttachments } from '../../domains/wiki/hooks/useWikiAttachments';
import { useWikiPageComments } from '../../domains/wiki/comments/useWikiPageComments';
import { useWikiPageHistory } from '../../domains/wiki/hooks/useWikiPageHistory';
import { extractHeadingsFromMarkdown } from '../../domains/wiki/utils/wiki-toc-from-headings';
import useMediaQuery from '../hooks/useMediaQuery';
import { MOBILE_SHELL_MEDIA_QUERY } from '../lib/viewportBreakpoints';
import { useWikiPageContextCounts } from './useWikiPageContextCounts';

export type PageContextTab = 'links' | 'attachments' | 'comments' | 'contents' | 'history';

type Props = {
  pageId: string;
  markdown: string;
  canEdit: boolean;
};

/**
 * Collapsible right context column (NG-721 P5).
 * Exclusive tabs — one reused component per icon; no star (header owns favorite).
 */
export default function PageContextSidebar({ pageId, markdown, canEdit }: Props) {
  const [collapsed, setCollapsed] = useState(true);
  const [activeTab, setActiveTab] = useState<PageContextTab>('links');
  const [commentSheetOpen, setCommentSheetOpen] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const isMobileShell = useMediaQuery(MOBILE_SHELL_MEDIA_QUERY);
  // NG-769: badge counts load on page open; full panel bodies stay lazy (NG-748).
  const contextEnabled = !collapsed;
  const {
    linkCount,
    attachmentCount,
    commentCount: badgeCommentCount,
    refresh: refreshCounts,
  } = useWikiPageContextCounts(pageId);
  const attachmentsState = useWikiAttachments(pageId, { enabled: contextEnabled });
  const commentsState = useWikiPageComments(pageId, { enabled: contextEnabled || commentSheetOpen });
  const historyState = useWikiPageHistory(pageId, { enabled: contextEnabled });
  const commentCount = contextEnabled ? commentsState.totalCount || badgeCommentCount : badgeCommentCount;
  const attachmentBadgeCount = contextEnabled
    ? attachmentsState.attachments.length || attachmentCount
    : attachmentCount;

  const sendWikiComment = async (body: string) => {
    setCommentError(null);
    try {
      await commentsState.createComment(body);
      void refreshCounts();
      setCommentSheetOpen(false);
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Failed to create comment');
      throw err;
    }
  };

  useEffect(() => {
    setActiveTab('links');
    setCollapsed(true);
  }, [pageId]);

  const headings = extractHeadingsFromMarkdown(markdown);
  const railOpen = !collapsed;

  const selectTab = (tab: PageContextTab) => {
    setCollapsed(false);
    setActiveTab((prev) => (prev === tab && !collapsed ? prev : tab));
  };

  return (
    <div className={`wiki-page-context-shell${collapsed ? ' is-collapsed' : ''}`}>
      {railOpen && (
        <div className="wiki-attachments-rail">
          {activeTab === 'links' ? <WikiUsedByActivities pageId={pageId} /> : null}
          {activeTab === 'attachments' ? (
            <WikiAttachmentPanel pageId={pageId} canEdit={canEdit} attachmentsState={attachmentsState} />
          ) : null}
          {activeTab === 'comments' ? (
            <section className="wiki-page-context-panel">
              <WikiPageCommentsSection
                pageId={pageId}
                commentsState={commentsState}
                onRequestCompose={isMobileShell ? () => setCommentSheetOpen(true) : undefined}
              />
            </section>
          ) : null}
          {activeTab === 'contents' ? (
            <section className="wiki-page-context-stub">
              <nav className="wiki-page-context-contents">
                {headings.map((h) => (
                  <a
                    key={h.slug}
                    href={`#${h.slug}`}
                    className={`wiki-page-context-contents-item level-${h.level}`}
                  >
                    {h.text}
                  </a>
                ))}
                {headings.length === 0 ? (
                  <p className="wiki-page-context-empty">No headings</p>
                ) : null}
              </nav>
            </section>
          ) : null}
          {activeTab === 'history' ? (
            <section className="wiki-page-context-panel">
              <WikiPageHistorySection pageId={pageId} historyState={historyState} />
            </section>
          ) : null}
        </div>
      )}

      <div className="wiki-page-context-strip">
        <button
          type="button"
          className="wiki-page-context-rail-toggle"
          onClick={() => setCollapsed((v) => !v)}
          title={collapsed ? 'Expand panel' : 'Collapse panel'}
        >
          {collapsed ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
        </button>

        <TabButton
          icon={<Link2 size={16} />}
          count={linkCount}
          active={activeTab === 'links' && !collapsed}
          onClick={() => selectTab('links')}
          title="Links"
        />
        <TabButton
          icon={<Paperclip size={16} />}
          count={attachmentBadgeCount}
          active={activeTab === 'attachments' && !collapsed}
          onClick={() => selectTab('attachments')}
          title="Attachments"
        />
        <TabButton
          icon={<MessageSquare size={16} />}
          count={commentCount}
          active={activeTab === 'comments' && !collapsed}
          onClick={() => selectTab('comments')}
          title="Comments"
        />
        <TabButton
          icon={<List size={16} />}
          active={activeTab === 'contents' && !collapsed}
          onClick={() => selectTab('contents')}
          title="Contents"
        />
        <TabButton
          icon={<History size={16} />}
          active={activeTab === 'history' && !collapsed}
          onClick={() => selectTab('history')}
          title="History"
        />
      </div>

      {isMobileShell ? (
        <MobileActivityQuickCommentSheet
          open={commentSheetOpen}
          sending={commentsState.mutating}
          error={commentError}
          onClose={() => setCommentSheetOpen(false)}
          onSend={sendWikiComment}
          richHostId={pageId}
        />
      ) : null}
    </div>
  );
}

function TabButton({
  icon,
  count,
  active,
  onClick,
  title,
}: {
  icon: React.ReactNode;
  count?: number;
  active: boolean;
  onClick: () => void;
  title: string;
}) {
  return (
    <button
      type="button"
      className={`wiki-page-context-tab${active ? ' is-active' : ''}`}
      onClick={onClick}
      title={title}
    >
      {icon}
      {count !== undefined && count > 0 ? (
        <span className="wiki-page-context-badge">{count}</span>
      ) : null}
    </button>
  );
}
