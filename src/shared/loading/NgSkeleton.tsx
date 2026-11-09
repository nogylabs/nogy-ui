import type { CSSProperties } from 'react';
import './loading.css';

export type NgSkeletonTone = 'line' | 'title' | 'card';

type Props = {
  tone?: NgSkeletonTone;
  className?: string;
  style?: CSSProperties;
  count?: number;
};

export default function NgSkeleton({ tone = 'line', className, style, count = 1 }: Props) {
  const n = Math.max(1, count);
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <span
          key={i}
          className={['ng-skeleton', `ng-skeleton--${tone}`, 'ng-skeleton--pulse', className]
            .filter(Boolean)
            .join(' ')}
          style={style}
          aria-hidden
        />
      ))}
    </>
  );
}
