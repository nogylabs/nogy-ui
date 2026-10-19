import { statusColorStyles } from '../../../shared/lib/statusCategory';

type Variant = 'danger' | 'warning';

type Props = {
  text: string;
  variant: Variant;
};

/** Pill label aligned with `StatusLabel` / activity status chips (NG-512). */
export default function WikiNoticeLabel({ text, variant }: Props) {
  const colors =
    variant === 'danger'
      ? statusColorStyles('red')
      : { background: '#FFFAEB', text: '#B54708' };
  const borderColor = variant === 'danger' ? colors.text + '66' : '#FEC84B66';
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '4px 10px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 500,
        background: colors.background,
        color: colors.text,
        border: `1px solid ${borderColor}`,
        whiteSpace: 'nowrap',
      }}
    >
      {text}
    </span>
  );
}
