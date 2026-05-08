import ConfirmDeleteModal, { type ConfirmDeleteWarningBullet } from '../../../shared/components/ConfirmDeleteModal';

type ActivityStatus = {
  id: string;
  key: string;
  name: string;
  category: 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'WAITING' | 'DONE';
  color?: string;
  defaultDescription: string;
  createdAt: string;
  _count?: { nodes: number };
};

export interface StatusDeleteModalProps {
  status: ActivityStatus;
  flows: Array<{ id: string; name: string; version: number }>;
  onClose: () => void;
  onConfirm: () => void;
}

export default function StatusDeleteModal({
  status,
  flows,
  onClose,
  onConfirm,
}: StatusDeleteModalProps) {
  const warningBullets: ConfirmDeleteWarningBullet[] =
    flows.length > 0
      ? [
          `Cannot delete: used in ${flows.length} Activity Flows`,
          ...flows.map((f) => ({
            label: `${f.name} v${f.version}`,
            href: `/settings/activity-flows/${f.id}`,
          })),
        ]
      : ['This action cannot be undone.'];

  return (
    <ConfirmDeleteModal
      isOpen
      title="Delete Activity Status"
      message={
        <p style={{ margin: '12px 0 0' }}>
          Are you sure you want to delete <strong>"{status.name}"</strong>?
        </p>
      }
      itemLabel={status.name}
      confirmLabel="Type the status name to confirm:"
      confirmPlaceholder={status.name}
      warningBullets={warningBullets}
      confirmButtonLabel="Delete status"
      onCancel={onClose}
      onConfirm={onConfirm}
    />
  );
}
