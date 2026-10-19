import PriorityOptionLabel from '../../../shared/components/PriorityOptionLabel';
import {
  formatCompletedDisplay,
  formatPlanningDateDisplay,
  normalizeActivityLabels,
  type ActivityOptionalColumnFields,
} from '../lib/activityTableColumns';

type Props = {
  column: string;
  activity: ActivityOptionalColumnFields;
};

export default function ActivityOptionalColumnCell({ column, activity }: Props) {
  switch (column) {
    case 'Due date':
      return (
        <span style={{ fontSize: 12, color: '#344054' }}>{formatPlanningDateDisplay(activity.dueDate)}</span>
      );
    case 'Start Date':
      return (
        <span style={{ fontSize: 12, color: '#344054' }}>{formatPlanningDateDisplay(activity.startDate)}</span>
      );
    case 'Completed':
      return (
        <span style={{ fontSize: 12, color: '#344054' }}>{formatCompletedDisplay(activity.completedAt)}</span>
      );
    case 'Labels': {
      const labels = normalizeActivityLabels(activity.tags);
      if (labels.length === 0) {
        return <span style={{ fontSize: 12, color: '#667085' }}>-</span>;
      }
      return (
        <span style={{ fontSize: 12, color: '#344054' }} title={labels.join(', ')}>
          {labels.slice(0, 3).join(', ')}
          {labels.length > 3 ? ` +${labels.length - 3}` : ''}
        </span>
      );
    }
    case 'Priority':
      if (!activity.priorityOption?.name) {
        return <span style={{ fontSize: 12, color: '#667085' }}>-</span>;
      }
      return (
        <PriorityOptionLabel
          label={activity.priorityOption.name}
          color={activity.priorityOption.color}
          size={16}
        />
      );
    default:
      return null;
  }
}
