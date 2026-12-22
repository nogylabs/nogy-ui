import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { Archive, Copy, FolderInput, MessageSquare, PenLine } from 'lucide-react';
import ResponsiveSheet from '../../../shared/components/ResponsiveSheet';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import MobileActivityQuickCommentSheet from '../../activities/components/MobileActivityQuickCommentSheet';
import {
  ARCHIVE_ITEM_COLOR,
  activityActionsMenuItemStyle,
} from '../../activities/components/activity-actions-menu.constants';
import { showToast } from '../../../shared/components/toast';
import type { WorkspaceSelectorOption } from '../../../shared/components/WorkspaceSelector';
import { archiveWikiPage, duplicateWikiPage } from '../api/wiki-api';
import { createWikiPageComment } from '../comments/wiki-page-comments-api';
import { wikiPagePath } from '../utils/wiki-page-path';
import MobileWikiMovePanel from './MobileWikiMovePanel';
import type { WikiSearchFeedItem } from '../../search/api/knowledge-search-api';

type Props = {
  item: (WikiSearchFeedItem & { id: string }) | null;
  workspaces: WorkspaceSelectorOption[];
  onClose: () => void;
  onChanged: () => void;
};

export default function MobileWikiActionsSheet({ item, workspaces, onClose, onChanged }: Props) {
  const navigate = useNavigate();
  const [layer, setLayer] = useState<'actions' | 'move'>('actions');
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [commentOpen, setCommentOpen] = useState(false);
  const [commentSending, setCommentSending] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [parentSearchExpanded, setParentSearchExpanded] = useState(false);
  const ignorePopRef = useRef(false);
  const open = Boolean(item);

  useEffect(() => {
    if (!open) {
      setLayer('actions');
      setArchiveOpen(false);
      setCommentOpen(false);
      setCommentError(null);
      setParentSearchExpanded(false);
      return;
    }
    const marker = { nogiraMobileWikiSheet: layer };
    if (layer === 'actions') window.history.pushState(marker, '');
    else window.history.replaceState(marker, '');
    const onPop = () => {
      if (ignorePopRef.current) {
        ignorePopRef.current = false;
        return;
      }
      if (layer === 'move') setLayer('actions');
      else onClose();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [open, layer, onClose]);

  const closeSheet = () => {
    ignorePopRef.current = true;
    onClose();
    if (window.history.state?.nogiraMobileWikiSheet) window.history.back();
  };

  if (!item) return null;

  const edit = () => {
    closeSheet();
    navigate(wikiPagePath(item.workspace.id, item.pageId, item.canonicalPath), {
      state: { wikiNav: true, startEditing: true },
    });
  };

  const clone = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const page = await duplicateWikiPage(item.pageId);
      showToast({ variant: 'green', message: 'Page cloned' });
      closeSheet();
      onChanged();
      navigate(wikiPagePath(page.workspaceId || item.workspace.id, page.id, page.canonicalPath), {
        state: { wikiNav: true, startEditing: true },
      });
    } catch (error) {
      showToast({ variant: 'red', message: error instanceof Error ? error.message : 'Clone failed' });
    } finally {
      setBusy(false);
    }
  };

  const confirmArchive = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await archiveWikiPage(item.pageId);
      showToast({ variant: 'yellow', message: 'Wiki page archived', icon: { name: 'Archive' } });
      setArchiveOpen(false);
      closeSheet();
      onChanged();
    } catch (error) {
      showToast({ variant: 'red', message: error instanceof Error ? error.message : 'Archive failed' });
    } finally {
      setBusy(false);
    }
  };

  const sendComment = async (body: string) => {
    setCommentSending(true);
    setCommentError(null);
    try {
      await createWikiPageComment({ pageId: item.pageId, body });
      showToast({ variant: 'green', message: 'Comment added' });
      setCommentOpen(false);
      closeSheet();
    } catch (error) {
      setCommentError(error instanceof Error ? error.message : 'Failed to add comment');
      throw error;
    } finally {
      setCommentSending(false);
    }
  };

  return (
    <>
      <ResponsiveSheet
        open={open && !archiveOpen && !commentOpen}
        placement="bottom"
        title={layer === 'move' ? 'Move wiki page' : item.title}
        onClose={() => {
          if (layer === 'move') {
            setLayer('actions');
            return;
          }
          closeSheet();
        }}
        zIndex={layer === 'move' ? 1100 : 1000}
        maxHeight={layer === 'move' ? (parentSearchExpanded ? '98vh' : '94vh') : undefined}
      >
        {layer === 'actions' ? (
          <div style={actionsCardStyle}>
            <button type="button" style={activityActionsMenuItemStyle} onClick={edit}>
              <PenLine size={16} color="#667085" />
              Edit
            </button>
            <button
              type="button"
              style={activityActionsMenuItemStyle}
              onClick={() => {
                setCommentError(null);
                setCommentOpen(true);
              }}
            >
              <MessageSquare size={16} color="#667085" />
              Comment
            </button>
            <div role="separator" aria-hidden style={separatorStyle} />
            <button type="button" style={activityActionsMenuItemStyle} onClick={() => setLayer('move')}>
              <FolderInput size={16} color="#667085" />
              Move
            </button>
            <button
              type="button"
              style={activityActionsMenuItemStyle}
              disabled={busy}
              onClick={() => void clone()}
            >
              <Copy size={16} color="#667085" />
              Clone
            </button>
            <button type="button" style={activityActionsMenuItemStyle} onClick={() => setArchiveOpen(true)}>
              <Archive size={16} color={ARCHIVE_ITEM_COLOR} />
              <span style={{ color: ARCHIVE_ITEM_COLOR }}>Archive</span>
            </button>
          </div>
        ) : (
          <MobileWikiMovePanel
            pageId={item.pageId}
            pageTitle={item.title}
            currentWorkspaceId={item.workspace.id}
            workspaces={workspaces}
            onCancel={() => {
              setParentSearchExpanded(false);
              setLayer('actions');
            }}
            onParentSearchExpandChange={setParentSearchExpanded}
            onMoved={(workspaceId, movedPageId) => {
              closeSheet();
              onChanged();
              navigate(wikiPagePath(workspaceId, movedPageId), { state: { wikiNav: true } });
            }}
          />
        )}
      </ResponsiveSheet>

      <MobileActivityQuickCommentSheet
        open={commentOpen}
        sending={commentSending}
        error={commentError}
        onClose={() => setCommentOpen(false)}
        onSend={sendComment}
        richHostId={item?.id}
      />

      <ConfirmDeleteModal
        isOpen={archiveOpen}
        title="Archive wiki page"
        message={`Archive “${item.title}”? Child pages in the subtree will also be archived.`}
        itemLabel={item.title}
        requireTypedConfirm={false}
        confirmButtonLabel="Archive"
        loading={busy}
        warningBullets={['Child pages in the subtree will also be archived.']}
        onConfirm={() => void confirmArchive()}
        onCancel={() => setArchiveOpen(false)}
      />
    </>
  );
}

const actionsCardStyle: CSSProperties = {
  background: '#FFFFFF',
  border: '1px solid #EAECF0',
  borderRadius: 10,
  overflow: 'hidden',
};
const separatorStyle: CSSProperties = { height: 1, background: '#E8ECF0', margin: '4px 12px' };
