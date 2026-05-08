import type { LucideIcon } from 'lucide-react';
import ActionButton from './ActionButton';

export default function ActionToggleButton({
  text,
  icon,
  selected,
  enabled = true,
  onClick,
  title,
}: {
  text: string;
  icon?: LucideIcon;
  selected: boolean;
  enabled?: boolean;
  onClick?: () => void;
  title?: string;
}) {
  return (
    <ActionButton
      text={text}
      icon={icon}
      color={selected ? 'black' : 'gray'}
      enabled={enabled}
      onClick={onClick}
      title={title}
    />
  );
}

