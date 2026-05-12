import type { LucideIcon } from 'lucide-react';
import ActionButton from './ActionButton';

export default function ActionToggleButton({
  text,
  icon,
  selected,
  selectedTone = 'default',
  enabled = true,
  onClick,
  title,
}: {
  text: string;
  icon?: LucideIcon;
  selected: boolean;
  /** `success` = green selected state (e.g. SMTP / notification “on”). */
  selectedTone?: 'default' | 'success';
  enabled?: boolean;
  onClick?: () => void;
  title?: string;
}) {
  const selectedColor = selected && selectedTone === 'success' ? 'green' : selected ? 'black' : 'gray';
  return (
    <ActionButton
      text={text}
      icon={icon}
      color={selectedColor}
      enabled={enabled}
      onClick={onClick}
      title={title}
    />
  );
}

