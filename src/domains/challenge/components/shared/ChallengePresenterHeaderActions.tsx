import { Maximize2, Minimize2, X } from 'lucide-react';

const btnStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.06)',
  border: 'none',
  borderRadius: 8,
  width: 36,
  height: 36,
  color: 'var(--challenge-muted)',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};

type Props = {
  onClose: () => void;
  presentationMode: boolean;
  onTogglePresentation: () => void;
  closeTitle?: string;
};

export default function ChallengePresenterHeaderActions({
  onClose,
  presentationMode,
  onTogglePresentation,
  closeTitle = 'Exit presenter',
}: Props) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <button
        type="button"
        onClick={onTogglePresentation}
        style={btnStyle}
        title={presentationMode ? 'Exit full screen' : 'Full screen presentation'}
        aria-label={presentationMode ? 'Exit full screen' : 'Full screen presentation'}
      >
        {presentationMode ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
      </button>
      <button type="button" onClick={onClose} style={btnStyle} title={closeTitle} aria-label={closeTitle}>
        <X size={18} />
      </button>
    </div>
  );
}
