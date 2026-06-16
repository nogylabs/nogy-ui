import { X } from 'lucide-react';

type Props = {
  macroType: string;
  onClose: () => void;
  children?: React.ReactNode;
};

export default function MacroConfigPanel({ macroType, onClose, children }: Props) {
  const label = macroType.replace(/-/g, ' ');
  return (
    <div className="wiki-macro-config-panel">
      <div className="wiki-macro-config-header">
        <h3 className="wiki-macro-config-title">Configure — {label}</h3>
        <button type="button" className="wiki-macro-config-close" onClick={onClose} aria-label="Close">
          <X size={16} />
        </button>
      </div>
      <div className="wiki-macro-config-body">{children}</div>
    </div>
  );
}
