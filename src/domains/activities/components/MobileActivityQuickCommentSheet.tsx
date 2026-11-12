import { useState, type CSSProperties } from 'react';
import ActionButton from '../../../shared/components/ActionButton';
import ResponsiveSheet from '../../../shared/components/ResponsiveSheet';

type Props = {
  open: boolean;
  sending: boolean;
  error?: string | null;
  onClose: () => void;
  onSend: (body: string) => Promise<void>;
};

export default function MobileActivityQuickCommentSheet({ open, sending, error, onClose, onSend }: Props) {
  const [draft, setDraft] = useState('');

  const send = async () => {
    const value = draft.trim();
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
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Add a comment..."
          aria-label="Comment"
          style={textareaStyle}
        />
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
  padding: '4px 0 4px',
};

const textareaStyle: CSSProperties = {
  width: '100%',
  minHeight: 96,
  boxSizing: 'border-box',
  padding: 12,
  border: '1px solid #EAECF0',
  borderRadius: 10,
  font: 'inherit',
  resize: 'vertical',
};

const actionsStyle: CSSProperties = {
  display: 'flex',
  gap: 8,
};

const errorStyle: CSSProperties = { margin: 0, color: '#B42318', fontSize: 13 };
