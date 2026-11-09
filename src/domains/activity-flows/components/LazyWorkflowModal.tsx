import { lazy, Suspense, type ComponentProps } from 'react';
import { NgLoading } from '../../../shared/loading';

const WorkflowModal = lazy(() => import('./WorkflowModal'));

type Props = ComponentProps<typeof WorkflowModal>;

/** NG-752 — keep reactflow out of the main chunk until workflow UI is opened. */
export default function LazyWorkflowModal(props: Props) {
  return (
    <Suspense fallback={<NgLoading variant="page" label="Loading workflow…" size="lg" />}>
      <WorkflowModal {...props} />
    </Suspense>
  );
}
