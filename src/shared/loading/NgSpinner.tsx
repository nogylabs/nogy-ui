import type { CSSProperties } from 'react';
import './loading.css';

export type NgSpinnerSize = 'sm' | 'md' | 'lg';

type Props = {
  size?: NgSpinnerSize;
  className?: string;
  style?: CSSProperties;
  /** Decorative when a sibling label provides the accessible name. */
  decorative?: boolean;
};

export default function NgSpinner({
  size = 'md',
  className,
  style,
  decorative = true,
}: Props) {
  const classes = ['ng-spinner', `ng-spinner--${size}`, 'ng-spinner--animate', className]
    .filter(Boolean)
    .join(' ');
  return (
    <span
      className={classes}
      style={style}
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : 'status'}
    />
  );
}
