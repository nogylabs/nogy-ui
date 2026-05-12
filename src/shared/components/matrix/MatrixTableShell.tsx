import type { ReactNode } from 'react';

type Props = {
  children: ReactNode;
  /** Optional caption for a11y */
  'aria-label'?: string;
};

/** Shared overflow + table wrapper for permission and notification matrices (NG-097). */
export default function MatrixTableShell({ children, 'aria-label': ariaLabel }: Props) {
  return (
    <div style={{ overflowX: 'auto' }} role="region" aria-label={ariaLabel}>
      {children}
    </div>
  );
}
