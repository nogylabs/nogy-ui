import type { ReactNode } from 'react';
import { Settings } from 'lucide-react';

type Props = {
  children: ReactNode;
  isEditing: boolean;
  onConfigure?: () => void;
};

export default function MacroWrapper({ children, isEditing, onConfigure }: Props) {
  return (
    <div className="wiki-macro-wrapper">
      {children}
      {isEditing && onConfigure && (
        <button
          type="button"
          className="wiki-macro-configure-btn"
          onClick={onConfigure}
        >
          <Settings size={12} />
          Configure
        </button>
      )}
    </div>
  );
}
