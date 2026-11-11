import { CheckCircle } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { ScrumTask } from '../../lib/scrum-types';

type Props = {
  task: ScrumTask;
  checked: boolean;
  onToggle: () => void;
};

export default function ReviewActivityCard({ task, checked, onToggle }: Props) {
  const alreadyDone = !!task.done;
  return (
    <label
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 12,
        padding: 14,
        border: `1px solid ${checked ? '#A6F4C5' : '#EAECF0'}`,
        borderRadius: 8,
        background: checked ? '#F0FDF4' : '#fff',
        cursor: 'pointer',
      }}
    >
      <input type="checkbox" checked={checked} onChange={onToggle} style={{ marginTop: 4 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
          <span style={tagStyle}>{task.key}</span>
          <span style={tagStyle}>{task.storyPoints} pts</span>
          <span style={tagStyle}>{task.type}</span>
          {alreadyDone && <span style={{ ...tagStyle, color: '#027A48', borderColor: '#A6F4C5' }}>Done</span>}
        </div>
        <h5
          style={{
            margin: '0 0 4px',
            fontSize: 14,
            fontWeight: 600,
            textDecoration: checked ? 'line-through' : 'none',
            color: checked ? '#667085' : '#101828',
          }}
        >
          {task.title}
        </h5>
        {task.description && (
          <p style={{ margin: 0, fontSize: 13, color: '#667085', lineHeight: 1.4 }}>{task.description}</p>
        )}
      </div>
      {checked && <CheckCircle size={20} color="#12B76A" style={{ flexShrink: 0 }} />}
    </label>
  );
}

const tagStyle: CSSProperties = {
  fontSize: 11,
  padding: '2px 8px',
  borderRadius: 4,
  border: '1px solid #EAECF0',
  background: '#F9FAFB',
  color: '#475467',
};
