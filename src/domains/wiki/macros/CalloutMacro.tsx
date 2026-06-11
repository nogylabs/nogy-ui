import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Info,
  Lightbulb,
} from 'lucide-react';
import MacroWrapper from './MacroWrapper';
import { normalizeCalloutType, type CalloutType } from '../utils/wiki-callout-markdown';

const STYLES: Record<
  CalloutType,
  { className: string; label: string; Icon: typeof Info }
> = {
  info: { className: 'wiki-callout-info', label: 'INFO', Icon: Info },
  warning: { className: 'wiki-callout-warning', label: 'WARNING', Icon: AlertTriangle },
  decision: { className: 'wiki-callout-decision', label: 'DECISION', Icon: Check },
  success: { className: 'wiki-callout-success', label: 'SUCCESS', Icon: CheckCircle2 },
  tip: { className: 'wiki-callout-tip', label: 'TIP', Icon: Lightbulb },
};

type Props = {
  type?: string;
  content: string;
  isEditing: boolean;
  onConfigure?: () => void;
  onContentChange?: (content: string) => void;
};

export default function CalloutMacro({
  type,
  content,
  isEditing,
  onConfigure,
  onContentChange,
}: Props) {
  const normalized = normalizeCalloutType(type);
  const style = STYLES[normalized];
  const { className, label, Icon } = style;

  return (
    <MacroWrapper isEditing={isEditing} onConfigure={onConfigure}>
      <div className={`wiki-callout ${className}`}>
        <Icon size={20} className="wiki-callout-icon" />
        <div className="wiki-callout-body">
          <span className="wiki-callout-label">{label}</span>
          {isEditing ? (
            <textarea
              className="wiki-callout-text wiki-callout-text-editor"
              aria-label="Callout text"
              value={content}
              rows={Math.max(2, content.split('\n').length)}
              placeholder="Write callout text..."
              onChange={(event) => onContentChange?.(event.target.value)}
            />
          ) : (
            <p className="wiki-callout-text">{content}</p>
          )}
        </div>
      </div>
    </MacroWrapper>
  );
}
