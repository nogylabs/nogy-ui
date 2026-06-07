import type { ReactNode } from 'react';
import '../../styles/challenge-theme.css';

type Props = {
  children: ReactNode;
  presentationMode?: boolean;
};

export default function ChallengeModalShell({ children, presentationMode = false }: Props) {
  return (
    <div
      className={`challenge-modal-root challenge-modal-backdrop${presentationMode ? ' challenge-modal-backdrop--presentation' : ''}`}
    >
      <div
        className={`challenge-modal-panel${presentationMode ? ' challenge-modal-panel--presentation' : ''}`}
        role="dialog"
        aria-modal="true"
      >
        {children}
      </div>
    </div>
  );
}
