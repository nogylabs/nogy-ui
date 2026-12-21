import { useEffect, useState } from 'react';
import { Link } from 'lucide-react';
import { useCancelOnEscape } from '../../hooks/useCancelOnEscape';

type Props = {
  open: boolean;
  onClose: () => void;
  onInsert: (text: string, url: string) => void;
};

export default function CommentInsertLinkModal({ open, onClose, onInsert }: Props) {
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  useCancelOnEscape(open, onClose);

  useEffect(() => {
    if (open) {
      setText('');
      setUrl('');
    }
  }, [open]);

  if (!open) return null;

  const handleInsert = () => {
    const trimmedUrl = url.trim();
    if (!trimmedUrl) return;
    onInsert(text.trim() || trimmedUrl, trimmedUrl);
    onClose();
  };

  return (
    <div className="wiki-modal-overlay" onClick={onClose}>
      <div className="wiki-modal wiki-modal-sm" onClick={(e) => e.stopPropagation()}>
        <h3>Insert Link</h3>
        <label className="wiki-modal-field">
          <span className="wiki-modal-label">Display Text</span>
          <input
            placeholder="Link text"
            value={text}
            autoFocus
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <label className="wiki-modal-field">
          <span className="wiki-modal-label">URL</span>
          <input
            placeholder="https://..."
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleInsert();
            }}
          />
        </label>
        <div className="wiki-modal-actions">
          <button type="button" className="wiki-btn wiki-btn-sm wiki-btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="wiki-btn wiki-btn-sm wiki-btn-primary"
            disabled={!url.trim()}
            onClick={handleInsert}
          >
            <Link size={14} />
            Insert
          </button>
        </div>
      </div>
    </div>
  );
}
