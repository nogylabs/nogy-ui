import { useEffect, useState } from 'react';
import { Table } from 'lucide-react';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';

type Props = {
  open: boolean;
  onClose: () => void;
  onInsert: (rows: number, cols: number) => void;
};

export default function WikiInsertTableModal({ open, onClose, onInsert }: Props) {
  const [rows, setRows] = useState('3');
  const [cols, setCols] = useState('3');

  useEffect(() => {
    if (open) {
      setRows('3');
      setCols('3');
    }
  }, [open]);

  useCancelOnEscape(open, onClose);

  if (!open) return null;

  const handleInsert = () => {
    const r = Math.max(1, Math.min(20, parseInt(rows, 10) || 3));
    const c = Math.max(1, Math.min(10, parseInt(cols, 10) || 3));
    onInsert(r, c);
    onClose();
  };

  return (
    <div className="wiki-modal-overlay" onClick={onClose}>
      <div className="wiki-modal wiki-modal-sm" onClick={(e) => e.stopPropagation()}>
        <h3>Insert Table</h3>
        <div className="wiki-modal-grid-2">
          <label>
            <span className="wiki-modal-label">Rows</span>
            <input
              type="number"
              min={1}
              max={20}
              value={rows}
              onChange={(e) => setRows(e.target.value)}
            />
          </label>
          <label>
            <span className="wiki-modal-label">Columns</span>
            <input
              type="number"
              min={1}
              max={10}
              value={cols}
              onChange={(e) => setCols(e.target.value)}
            />
          </label>
        </div>
        <div className="wiki-modal-actions">
          <button type="button" className="wiki-btn wiki-btn-sm wiki-btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="wiki-btn wiki-btn-sm wiki-btn-primary" onClick={handleInsert}>
            <Table size={14} />
            Insert
          </button>
        </div>
      </div>
    </div>
  );
}
