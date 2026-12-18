import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Pencil, Send, Trash2, User } from 'lucide-react';
import { getCurrentUser } from '../../../shared/lib/auth';
import { formatLocalDateYmd } from '../lib/format-activity-date';
import { useActivityComments } from '../comments/useActivityComments';
import ActionButton from '../../../shared/components/ActionButton';
import ActivityMarkdownRenderer from './ActivityMarkdownRenderer';
import ActivityRichTextComposer, {
  type ActivityRichTextComposerHandle,
} from './ActivityRichTextComposer';
import '../styles/activity-description.css';

export type ActivityCommentsController = ReturnType<typeof useActivityComments>;

type CommentsProps = {
  activityId?: string;
  submitLabel?: string;
  controller?: ActivityCommentsController;
  highlightId?: string | null;
  /**
   * When set (mobile), tapping the composer opens the shared Comment sheet instead of inline typing (NG-726-P20).
   */
  onRequestCompose?: () => void;
  /** When false, hide compose and block edit/delete (guest read-only). */
  canCompose?: boolean;
};

export default function ActivityCommentsSection({
  activityId,
  submitLabel = 'Add Comment',
  controller,
  highlightId,
  onRequestCompose,
  canCompose = true,
}: CommentsProps) {
  if (controller) {
    return (
      <CommentsBody
        activityId={activityId}
        submitLabel={submitLabel}
        state={controller}
        highlightId={highlightId}
        onRequestCompose={onRequestCompose}
        canCompose={canCompose}
      />
    );
  }
  return (
    <CommentsWithState
      activityId={activityId}
      submitLabel={submitLabel}
      highlightId={highlightId}
      onRequestCompose={onRequestCompose}
      canCompose={canCompose}
    />
  );
}

function CommentsWithState({
  activityId,
  submitLabel,
  highlightId,
  onRequestCompose,
  canCompose = true,
}: Omit<CommentsProps, 'controller'>) {
  const state = useActivityComments(activityId);
  return (
    <CommentsBody
      activityId={activityId}
      submitLabel={submitLabel}
      state={state}
      highlightId={highlightId}
      onRequestCompose={onRequestCompose}
      canCompose={canCompose}
    />
  );
}

function CommentsBody({
  activityId,
  submitLabel = 'Add Comment',
  state,
  highlightId,
  onRequestCompose,
  canCompose = true,
}: Omit<CommentsProps, 'controller'> & { state: ActivityCommentsController }) {
  const currentUser = getCurrentUser();
  const currentUserId = currentUser?.id || null;
  const { comments, loading, mutating, error, hasMore, loadMore, createComment, updateComment, deleteComment } = state;

  useEffect(() => {
    if (!highlightId) return;
    document.getElementById(`activity-comment-${highlightId}`)?.scrollIntoView({ block: 'nearest' });
  }, [highlightId, comments]);
  const [draft, setDraft] = useState('');
  const [createSession, setCreateSession] = useState(0);
  /** Desktop: do not mount editor until user clicks (avoids autofocus on activity open). */
  const [composing, setComposing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const createComposerRef = useRef<ActivityRichTextComposerHandle>(null);
  const editComposerRef = useRef<ActivityRichTextComposerHandle>(null);

  const disabled = !activityId || loading || mutating;

  const emptyState = useMemo(() => !loading && comments.length === 0, [loading, comments.length]);

  const handleCreate = async () => {
    const value = ((await createComposerRef.current?.flushMarkdown()) ?? draft).trim();
    if (!value || !activityId) return;
    try {
      await createComment(value);
      setDraft('');
      setCreateSession((n) => n + 1);
      setComposing(false);
    } catch (err) {
      console.error('Create comment failed:', err);
    }
  };

  const cancelCompose = () => {
    setDraft('');
    setCreateSession((n) => n + 1);
    setComposing(false);
  };

  const handleSaveEdit = async () => {
    const value = ((await editComposerRef.current?.flushMarkdown()) ?? editDraft).trim();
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
      {canCompose ? (
      <div style={commentRowStyle}>
        <div style={avatarStyle}><User size={15} /></div>
        <div style={{ flex: 1 }}>
          {onRequestCompose ? (
            <button
              type="button"
              onClick={onRequestCompose}
              disabled={!activityId}
              style={{
                ...textareaStyle,
                minHeight: 64,
                marginBottom: 8,
                textAlign: 'left',
                color: '#98A2B3',
                cursor: activityId ? 'pointer' : 'not-allowed',
              }}
              aria-label="Add a comment"
            >
              Add a comment...
            </button>
          ) : !composing ? (
            <button
              type="button"
              onClick={() => activityId && setComposing(true)}
              disabled={!activityId}
              style={{
                ...textareaStyle,
                minHeight: 64,
                marginBottom: 8,
                textAlign: 'left',
                color: '#98A2B3',
                cursor: activityId ? 'pointer' : 'not-allowed',
              }}
              aria-label="Add a comment"
            >
              Add a comment...
            </button>
          ) : (
            <>
              <ActivityRichTextComposer
                key={createSession}
                ref={createComposerRef}
                activityId={activityId}
                initialMarkdown=""
                onMarkdownChange={setDraft}
                variant="comment"
              />
              <div style={{ ...composerActionsStyle, gap: 8 }}>
                <ActionButton
                  text="Cancel"
                  color="gray"
                  enabled={!mutating}
                  onClick={cancelCompose}
                />
                <ActionButton
                  text={submitLabel}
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
      ) : null}

      {comments.map((comment) => {
        const isOwnComment = Boolean(currentUserId && comment.author.id === currentUserId);
        const isEditing = editingId === comment.id;

        return (
          <div key={comment.id} id={`activity-comment-${comment.id}`} style={commentRowStyle}>
            <div style={avatarStyle}><User size={15} /></div>
            <div style={commentBodyStyle}>
              <div style={commentBubbleStyle}>
                <div style={commentHeaderStyle}>
                  <p style={commentAuthorStyle}>{comment.author.name || 'Unknown'}</p>
                  {isOwnComment && canCompose && (
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        style={iconButtonStyle}
                        onClick={() => {
                          setEditingId(comment.id);
                          setEditDraft(comment.body);
                        }}
                      >
                        <Pencil size={14} />
                        Edit
                      </button>
                      <button
                        type="button"
                        style={iconButtonStyle}
                        onClick={() => handleDelete(comment.id)}
                        disabled={disabled}
                      >
                        <Trash2 size={14} />
                        Delete
                      </button>
                    </div>
                  )}
                </div>

                {isEditing ? (
                  <div>
                    <ActivityRichTextComposer
                      key={comment.id}
                      ref={editComposerRef}
                      activityId={activityId}
                      initialMarkdown={comment.body}
                      onMarkdownChange={setEditDraft}
                      variant="comment"
                    />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button style={primaryButtonStyle} type="button" onClick={handleSaveEdit} disabled={disabled || !editDraft.trim()}>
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
                  activityId ? (
                    <div style={commentTextStyle}>
                      <ActivityMarkdownRenderer
                        markdown={comment.body}
                        activityId={activityId}
                        className="activity-comment-markdown"
                      />
                    </div>
                  ) : (
                    <p style={commentTextStyle}>{comment.body}</p>
                  )
                )}
              </div>
              <p style={mutedSmallStyle}>
                {comment.isEdited ? 'edited' : 'created'} · {formatLocalDateYmd(comment.isEdited ? comment.updatedAt : comment.createdAt)}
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
const commentRowStyle: React.CSSProperties = { display: 'flex', gap: 12, minWidth: 0, maxWidth: '100%' };
const commentBodyStyle: React.CSSProperties = { flex: 1, minWidth: 0, maxWidth: '100%' };
const avatarStyle: React.CSSProperties = { width: 32, height: 32, borderRadius: '50%', background: '#F2F4F7', color: '#344054', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 };
const commentBubbleStyle: React.CSSProperties = { padding: 12, border: '1px solid #EAECF0', borderRadius: 8, background: 'var(--ng-surface-panel, #fff)', minWidth: 0, maxWidth: '100%' };
const commentHeaderStyle: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 8 };
const commentAuthorStyle: React.CSSProperties = { margin: 0, fontSize: 13, color: '#111827', fontWeight: 600 };
const commentTextStyle: React.CSSProperties = { margin: 0, fontSize: 14, color: '#344054', lineHeight: 1.5, minWidth: 0, maxWidth: '100%', overflowWrap: 'anywhere' };
const mutedSmallStyle: React.CSSProperties = { margin: '6px 0 0', fontSize: 12, color: '#667085' };
const textareaStyle: React.CSSProperties = { width: '100%', minHeight: 64, padding: '8px 12px', background: '#F9FAFB', border: '1px solid #EAECF0', borderRadius: 8, fontSize: 14, color: '#344054', lineHeight: 1.5, fontFamily: 'inherit', resize: 'vertical', whiteSpace: 'pre-wrap' };
const primaryButtonStyle: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 12px', border: 'none', borderRadius: 8, background: '#111827', color: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 500 };
const secondaryButtonStyle: React.CSSProperties = { ...primaryButtonStyle, background: 'var(--ng-surface-panel, #fff)', border: '1px solid #D0D5DD', color: '#344054' };
const loadMoreButtonStyle: React.CSSProperties = { width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 8, background: 'var(--ng-surface-panel, #fff)', color: '#344054', cursor: 'pointer', fontSize: 13 };
const iconButtonStyle: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 4, border: 'none', background: 'transparent', color: '#667085', fontSize: 12, cursor: 'pointer', padding: 0 };
const errorTextStyle: React.CSSProperties = { margin: 0, color: '#b42318', fontSize: 12 };
