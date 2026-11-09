import type { CSSProperties, ReactNode } from 'react';
import NgLoading, { type NgLoadingProps } from './NgLoading';
import './loading.css';

type Props = {
  loading: boolean;
  /** Q751.3=A — when true, keep children mounted and show a light busy affordance. */
  preserveContent?: boolean;
  children: ReactNode;
  loadingProps?: Omit<NgLoadingProps, 'status'>;
  className?: string;
  style?: CSSProperties;
};

/**
 * Opt-in preserveContent wrapper: background updates keep visible content.
 */
export default function NgLoadingRegion({
  loading,
  preserveContent = false,
  children,
  loadingProps,
  className,
  style,
}: Props) {
  if (!loading) {
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  }

  if (!preserveContent) {
    return <NgLoading {...loadingProps} variant={loadingProps?.variant ?? 'page'} />;
  }

  return (
    <div className={['ng-loading-region', className].filter(Boolean).join(' ')} style={style}>
      {children}
      <div className="ng-loading-region__busy" aria-hidden={false}>
        <NgLoading
          {...loadingProps}
          variant={loadingProps?.variant ?? 'inline'}
          size={loadingProps?.size ?? 'sm'}
          label={loadingProps?.label ?? 'Updating…'}
        />
      </div>
    </div>
  );
}
