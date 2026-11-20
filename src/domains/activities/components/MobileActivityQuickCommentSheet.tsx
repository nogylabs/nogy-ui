import { useEffect, useRef, useState, type CSSProperties } from 'react';
import ActionButton from '../../../shared/components/ActionButton';
import ResponsiveSheet from '../../../shared/components/ResponsiveSheet';
import ActivityRichTextComposer, {
  type ActivityRichTextComposerHandle,
} from './ActivityRichTextComposer';

type Props = {
  open: boolean;
  sending: boolean;
  error?: string | null;
  onClose: () => void;
  onSend: (body: string) => Promise<void>;
  /** Optional seed when opening from an inline composer draft. */
  initialBody?: string;
  /**
   * When set, use the lightweight rich composer (activity or wiki host id).
   * Legacy alias: `activityId`.
   */
  richHostId?: string;
  activityId?: string;
};

/** Shared mobile Comment bottom sheet — activity detail, wiki rail, wiki swipe (NG-726-P19/P20 / NG-770). */
export default function MobileActivityQuickCommentSheet({
  open,
  sending,
  error,
  onClose,
  onSend,
  initialBody = '',
  richHostId,
  activityId,
}: Props) {
  const hostId = richHostId ?? activityId;
  const [draft, setDraft] = useState(initialBody);
  const composerRef = useRef<ActivityRichTextComposerHandle>(null);

  useEffect(() => {
    if (open) setDraft(initialBody || '');
  }, [open, initialBody]);

  const send = async () => {
    const value = ((await composerRef.current?.flushMarkdown()) ?? draft).trim();
    if (!value || sending) return;
    try {
      await onSend(value);
      setDraft('');
    } catch {
      // Parent keeps the sheet open and reports the error. The draft stays.
    }
  };

  return (
    <ResponsiveSheet open={open} placement="bottom" title="Comment" onClose={onClose}>
      <div style={panelStyle}>
        {hostId ? (
          <ActivityRichTextComposer
            key={`${open}-${initialBody}-${hostId}`}
            ref={composerRef}
            activityId={hostId}
            initialMarkdown={initialBody}
            onMarkdownChange={setDraft}
            variant="comment"
          />
        ) : (
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Add a comment..."
            aria-label="Comment"
            style={textareaStyle}
            autoFocus
          />
        )}
        {error ? <p style={errorStyle}>{error}</p> : null}
        <div style={actionsStyle}>
          <ActionButton
            text="Cancel"
            color="gray"
            size="md"
            onClick={onClose}
            enabled={!sending}
            style={{ flex: 1 }}
          />
          <ActionButton
            text={sending ? 'Sending…' : 'Comment'}
            color="black"
            size="md"
            onClick={() => void send()}
            enabled={!sending && Boolean(draft.trim())}
            style={{ flex: 1 }}
          />
        </div>
      </div>
    </ResponsiveSheet>
  );
}

const panelStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
  padding: '8px 16px 16px',
  boxSizing: 'border-box',
};

const textareaStyle: CSSProperties = {
  width: '100%',
  minHeight: 72,
  boxSizing: 'border-box',
  padding: '8px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 10,
  font: 'inherit',
  fontSize: 16,
  resize: 'vertical',
};

const actionsStyle: CSSProperties = {
  display: 'flex',
  gap: 8,
};

const errorStyle: CSSProperties = { margin: 0, color: '#B42318', fontSize: 13 };
