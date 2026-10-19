import { useState, type CSSProperties } from 'react';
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
      <textarea
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Add a comment..."
        aria-label="Comment"
        style={textareaStyle}
      />
      {error ? <p style={errorStyle}>{error}</p> : null}
      <button type="button" style={sendStyle} disabled={sending || !draft.trim()} onClick={() => void send()}>
        {sending ? 'Sending…' : 'Send'}
      </button>
    </ResponsiveSheet>
  );
}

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
const sendStyle: CSSProperties = {
  marginTop: 12,
  minHeight: 44,
  width: '100%',
  border: 0,
  borderRadius: 10,
  background: '#111827',
  color: '#fff',
  fontWeight: 600,
};
const errorStyle: CSSProperties = { margin: '8px 0 0', color: '#B42318', fontSize: 13 };
