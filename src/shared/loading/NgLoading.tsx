import type { CSSProperties, ReactNode } from 'react';
import NgSpinner, { type NgSpinnerSize } from './NgSpinner';
import NgSkeleton from './NgSkeleton';
import NgSkeletonLayout, { type NgSkeletonLayoutId } from './NgSkeletonLayout';
import './loading.css';

export type NgLoadingVariant = 'page' | 'inline' | 'action' | 'skeleton';
export type NgLoadingStatus = 'loading' | 'error';
export type { NgSkeletonLayoutId };

export type NgLoadingProps = {
  variant?: NgLoadingVariant;
  status?: NgLoadingStatus;
  label?: string;
  size?: NgSpinnerSize;
  /** Ph6 — screen-matched skeleton when variant=skeleton. */
  layout?: NgSkeletonLayoutId;
  /** Error message when status=error (Q751.4=A). */
  error?: ReactNode;
  /** Customizable action slot (retry, link, etc.) — caller owns behavior. */
  action?: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** Reserved for future interactive loaders — unused. */
  interactive?: never;
};

const DEFAULT_LABEL: Record<NgLoadingVariant, string> = {
  page: 'Loading…',
  inline: 'Loading…',
  action: 'Loading…',
  skeleton: 'Loading…',
};

export default function NgLoading({
  variant = 'page',
  status = 'loading',
  label,
  size,
  layout,
  error,
  action,
  className,
  style,
}: NgLoadingProps) {
  const resolvedSize: NgSpinnerSize = size ?? (variant === 'page' ? 'lg' : variant === 'action' ? 'sm' : 'md');
  const text = label ?? DEFAULT_LABEL[variant];
  const classes = [
    'ng-loading',
    `ng-loading--${variant}`,
    variant === 'skeleton' && layout ? `ng-loading--skeleton-${layout}` : null,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  if (status === 'error') {
    return (
      <div className={classes} style={style} role="alert">
        <p className="ng-loading__error">{error ?? 'Something went wrong.'}</p>
        {action ? <div className="ng-loading__action">{action}</div> : null}
      </div>
    );
  }

  if (variant === 'skeleton') {
    return (
      <div className={classes} style={style} role="status" aria-live="polite" aria-busy="true">
        <span className="visually-hidden">{text}</span>
        {layout ? (
          <NgSkeletonLayout layout={layout} />
        ) : (
          <>
            <NgSkeleton tone="title" />
            <NgSkeleton tone="line" count={3} />
            <NgSkeleton tone="card" />
          </>
        )}
      </div>
    );
  }

  return (
    <div className={classes} style={style} role="status" aria-live="polite" aria-busy="true">
      <NgSpinner size={resolvedSize} decorative />
      <p className="ng-loading__label">{text}</p>
      {action ? <div className="ng-loading__action">{action}</div> : null}
    </div>
  );
}
