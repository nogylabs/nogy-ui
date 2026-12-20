import { AlertTriangle, Check, CheckCircle2, Info, Lightbulb } from 'lucide-react';
import type { ReactNode } from 'react';

const STYLES = {
  info: { className: 'wiki-callout-info', label: 'INFO', Icon: Info },
  warning: { className: 'wiki-callout-warning', label: 'WARNING', Icon: AlertTriangle },
  decision: { className: 'wiki-callout-decision', label: 'DECISION', Icon: Check },
  success: { className: 'wiki-callout-success', label: 'SUCCESS', Icon: CheckCircle2 },
  tip: { className: 'wiki-callout-tip', label: 'TIP', Icon: Lightbulb },
} as const;

type CalloutType = keyof typeof STYLES;

function normalize(type?: string): CalloutType {
  const key = (type || 'info').toLowerCase();
  return key in STYLES ? (key as CalloutType) : 'info';
}

export default function PublicCallout({ type, children }: { type?: string; children: ReactNode }) {
  const style = STYLES[normalize(type)];
  const { className, label, Icon } = style;
  return (
    <div className={`wiki-callout ${className}`}>
      <Icon size={20} className="wiki-callout-icon" />
      <div className="wiki-callout-body">
        <span className="wiki-callout-label">{label}</span>
        <div className="wiki-callout-text">{children}</div>
      </div>
    </div>
  );
}
