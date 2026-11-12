import { useState, type CSSProperties } from 'react';
import ActionButton from '../../../../../shared/components/ActionButton';

type Props = {
  count: number;
  onClose: () => void;
  onContinue: (destination: 'next' | 'backlog') => void;
};

export default function IncompleteActivitiesModal({ count, onClose, onContinue }: Props) {
  const [destination, setDestination] = useState<'next' | 'backlog'>('next');

  return (
    <div style={overlay}>
      <div style={panel} role="dialog" onClick={(e) => e.stopPropagation()}>
        <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 600 }}>Incomplete Activities</h3>
        <p style={{ margin: '0 0 16px', fontSize: 14, color: '#667085' }}>
          There are {count} incomplete activities. Where would you like to move them?
        </p>
        <label style={optionStyle(destination === 'next')}>
          <input
            type="radio"
            name="incomplete-dest"
            checked={destination === 'next'}
            onChange={() => setDestination('next')}
          />
          <div>
            <div style={{ fontWeight: 500, fontSize: 14 }}>Next Sprint</div>
            <div style={{ fontSize: 13, color: '#667085' }}>Move to the next sprint planning</div>
          </div>
        </label>
        <label style={optionStyle(destination === 'backlog')}>
          <input
            type="radio"
            name="incomplete-dest"
            checked={destination === 'backlog'}
            onChange={() => setDestination('backlog')}
          />
          <div>
            <div style={{ fontWeight: 500, fontSize: 14 }}>Backlog</div>
            <div style={{ fontSize: 13, color: '#667085' }}>Return to backlog for re-prioritization</div>
          </div>
        </label>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
          <ActionButton text="Cancel" color="gray" onClick={onClose} />
          <ActionButton text="Continue" color="black" onClick={() => onContinue(destination)} />
        </div>
      </div>
    </div>
  );
}

function optionStyle(active: boolean): CSSProperties {
  return {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    marginBottom: 8,
    border: `1px solid ${active ? '#3B82F6' : '#EAECF0'}`,
    borderRadius: 8,
    background: active ? '#EFF8FF' : '#fff',
    cursor: 'pointer',
  };
}

const overlay: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(0,0,0,0.45)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 2200,
};

const panel: CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 10,
  padding: 24,
  width: 'min(440px, 92vw)',
};
