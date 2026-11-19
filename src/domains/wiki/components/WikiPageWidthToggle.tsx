import { Columns2, PanelLeft } from 'lucide-react';
import type { WikiPageWidth } from '../preferences/wiki-page-presentation';

type Props = {
  width: WikiPageWidth;
  onChange: (width: WikiPageWidth) => void;
  disabled?: boolean;
};

export default function WikiPageWidthToggle({ width, onChange, disabled }: Props) {
  return (
    <div className="wiki-width-toggle" role="group" aria-label="Page width">
      <button
        type="button"
        className={`wiki-width-toggle-btn${width === 'standard' ? ' is-active' : ''}`}
        title="Standard width"
        aria-pressed={width === 'standard'}
        disabled={disabled}
        onClick={() => onChange('standard')}
      >
        <PanelLeft size={14} />
        <span>Standard</span>
      </button>
      <button
        type="button"
        className={`wiki-width-toggle-btn${width === 'wide' ? ' is-active' : ''}`}
        title="Wide width"
        aria-pressed={width === 'wide'}
        disabled={disabled}
        onClick={() => onChange('wide')}
      >
        <Columns2 size={14} />
        <span>Wide</span>
      </button>
    </div>
  );
}
