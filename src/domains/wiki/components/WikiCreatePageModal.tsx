import { useEffect, useState } from 'react';
import { FilePlus } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';

type Props = {
  open: boolean;
  onClose: () => void;
  onCreate: (title: string) => void;
};

export default function WikiCreatePageModal({ open, onClose, onCreate }: Props) {
  const [title, setTitle] = useState('');

  useEffect(() => {
    if (open) setTitle('');
  }, [open]);

  useCancelOnEscape(open, onClose);

  if (!open) return null;

  return (
    <div className="wiki-modal-overlay" onClick={onClose}>
      <div className="wiki-modal" onClick={(e) => e.stopPropagation()}>
        <h3>New Wiki Page</h3>
        <input
          placeholder="Page title"
          value={title}
          autoFocus
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && title.trim()) onCreate(title.trim());
          }}
        />
        <div className="wiki-modal-actions">
          <ActionButton text="Cancel" color="gray" onClick={onClose} />
          <ActionButton
            text="Create"
            icon={FilePlus}
            color="black"
            enabled={!!title.trim()}
            onClick={() => title.trim() && onCreate(title.trim())}
          />
        </div>
      </div>
    </div>
  );
}
