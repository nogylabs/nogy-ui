import { useMemo, useState } from 'react';
import { ChevronDown, Pencil, Send, Trash2, User } from 'lucide-react';
import { getCurrentUser } from '../../../shared/lib/auth';
import { formatLocalDateYmd } from '../../activities/lib/format-activity-date';
import { useWikiPageComments } from '../comments/useWikiPageComments';
import ActionButton from '../../../shared/components/ActionButton';

type CommentsState = ReturnType<typeof useWikiPageComments>;

type Props = {
  pageId?: string;
  /** When provided, avoids a second fetch (PageContextSidebar owns the hook). */
  commentsState?: CommentsState;
  /**
   * When set (mobile), tapping the composer opens the shared Comment sheet instead of inline typing (NG-726-P20).
   */
  onRequestCompose?: () => void;
};

export default function WikiPageCommentsSection({ pageId, commentsState, onRequestCompose }: Props) {
  const internalState = useWikiPageComments(commentsState ? undefined : pageId);
  const { comments, loading, mutating, error, hasMore, loadMore, createComment, updateComment, deleteComment } =
    commentsState ?? internalState;
  const currentUser = getCurrentUser();
  const currentUserId = currentUser?.id || null;
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const disabled = !pageId || loading || mutating;

  const emptyState = useMemo(() => !loading && comments.length === 0, [loading, comments.length]);

  const handleCreate = async () => {
    const value = draft.trim();
    if (!value || !pageId) return;
    try {
      await createComment(value);
      setDraft('');
    } catch (err) {
      console.error('Create comment failed:', err);
    }
  };

  const handleSaveEdit = async () => {
    const value = editDraft.trim();
    if (!editingId || !value) return;
    try {
      await updateComment(editingId, value);
      setEditingId(null);
      setEditDraft('');
    } catch (err) {
      console.error('Update comment failed:', err);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteComment(id);
    } catch (err) {
      console.error('Delete comment failed:', err);
    }
  };

  return (
    <div style={commentListStyle}>
      <div style={commentRowStyle}>
        <div style={avatarStyle}>
          <User size={15} />
        </div>
        <div style={{ flex: 1 }}>
          {onRequestCompose ? (
            <button
              type="button"
              onClick={onRequestCompose}
              disabled={!pageId}
              style={{
                ...textareaStyle,
                minHeight: 80,
                marginBottom: 8,
                textAlign: 'left',
                color: '#98A2B3',
                cursor: pageId ? 'pointer' : 'not-allowed',
              }}
              aria-label="Add a comment"
            >
              Add a comment...
            </button>
          ) : (
            <>
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Add a comment..."
                style={{ ...textareaStyle, minHeight: 80, marginBottom: 8 }}
                disabled={!pageId}
              />
              <div style={composerActionsStyle}>
                <ActionButton
                  text="Add Comment"
                  icon={Send}
                  color="gray"
                  enabled={!disabled && Boolean(draft.trim())}
                  onClick={handleCreate}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {comments.map((comment) => {
        const isOwnComment = Boolean(currentUserId && comment.author.id === currentUserId);
        const isEditing = editingId === comment.id;

        return (
          <div key={comment.id} style={commentRowStyle}>
            <div style={avatarStyle}>
              <User size={15} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={commentBubbleStyle}>
                <div style={commentHeaderStyle}>
                  <p style={commentAuthorStyle}>{comment.author.name || 'Unknown'}</p>
                  {isOwnComment && (
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        style={iconButtonStyle}
                        title="Edit comment"
                        aria-label="Edit comment"
                        onClick={() => {
                          setEditingId(comment.id);
                          setEditDraft(comment.body);
                        }}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        style={deleteIconButtonStyle}
                        title="Delete comment"
                        aria-label="Delete comment"
                        onClick={() => handleDelete(comment.id)}
                        disabled={disabled}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>

                {isEditing ? (
                  <div>
                    <textarea
                      value={editDraft}
                      onChange={(event) => setEditDraft(event.target.value)}
                      style={{ ...textareaStyle, minHeight: 80, marginBottom: 8 }}
                    />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        style={primaryButtonStyle}
                        type="button"
                        onClick={handleSaveEdit}
                        disabled={disabled || !editDraft.trim()}
                      >
                        Save
                      </button>
                      <button
                        style={secondaryButtonStyle}
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setEditDraft('');
                        }}
                        disabled={disabled}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p style={commentTextStyle}>{comment.body}</p>
                )}
              </div>
              <p style={mutedSmallStyle}>
                {comment.isEdited ? 'edited' : 'created'} ·{' '}
                {formatLocalDateYmd(comment.isEdited ? comment.updatedAt : comment.createdAt)}
              </p>
            </div>
          </div>
        );
      })}

      {emptyState && <p style={mutedSmallStyle}>No comments yet.</p>}
      {error && <p style={errorTextStyle}>{error}</p>}

      {hasMore && (
        <button style={loadMoreButtonStyle} onClick={loadMore} disabled={disabled}>
          <ChevronDown size={16} />
          See More
        </button>
      )}
    </div>
  );
}

const composerActionsStyle: React.CSSProperties = { display: 'flex', justifyContent: 'flex-end' };
const commentListStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 };
const commentRowStyle: React.CSSProperties = { display: 'flex', gap: 12 };
const avatarStyle: React.CSSProperties = {
  width: 32,
  height: 32,
  borderRadius: '50%',
  background: '#F2F4F7',
  color: '#344054',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};
const commentBubbleStyle: React.CSSProperties = {
  padding: 12,
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #fff)',
};
const commentHeaderStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: 12,
  marginBottom: 8,
};
const commentAuthorStyle: React.CSSProperties = { margin: 0, fontSize: 13, color: '#111827', fontWeight: 600 };
const commentTextStyle: React.CSSProperties = {
  margin: 0,
  fontSize: 14,
  color: '#344054',
  lineHeight: 1.5,
  whiteSpace: 'pre-wrap',
};
const mutedSmallStyle: React.CSSProperties = { margin: '6px 0 0', fontSize: 12, color: '#667085' };
const textareaStyle: React.CSSProperties = {
  width: '100%',
  minHeight: 100,
  padding: 12,
  background: '#F9FAFB',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  fontSize: 14,
  color: '#344054',
  lineHeight: 1.6,
  fontFamily: 'inherit',
  resize: 'vertical',
  whiteSpace: 'pre-wrap',
};
const primaryButtonStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  padding: '8px 12px',
  border: 'none',
  borderRadius: 8,
  background: '#111827',
  color: '#fff',
  cursor: 'pointer',
  fontSize: 13,
  fontWeight: 500,
};
const secondaryButtonStyle: React.CSSProperties = {
  ...primaryButtonStyle,
  background: 'var(--ng-surface-panel, #fff)',
  border: '1px solid #D0D5DD',
  color: '#344054',
};
const loadMoreButtonStyle: React.CSSProperties = {
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  padding: '8px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #fff)',
  color: '#344054',
  cursor: 'pointer',
  fontSize: 13,
};
const iconButtonStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 28,
  height: 28,
  border: 'none',
  borderRadius: 6,
  background: 'transparent',
  color: '#667085',
  cursor: 'pointer',
  padding: 0,
};
const deleteIconButtonStyle: React.CSSProperties = {
  ...iconButtonStyle,
  color: '#B42318',
};
const errorTextStyle: React.CSSProperties = { margin: 0, color: '#b42318', fontSize: 12 };
