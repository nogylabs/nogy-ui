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
    case 'Resolved':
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
    case 'Description': {
      const text = (activity.description ?? '').replace(/\s+/g, ' ').trim();
      if (!text) return <span style={{ fontSize: 12, color: '#667085' }}>-</span>;
      return (
        <span style={{ fontSize: 12, color: '#344054' }} title={text}>
          {text.length > 80 ? `${text.slice(0, 80)}…` : text}
        </span>
      );
    }
    case 'Parent': {
      const parent = activity.parent;
      if (!parent?.key) return <span style={{ fontSize: 12, color: '#667085' }}>-</span>;
      const label = parent.summary ? `${parent.key} — ${parent.summary}` : parent.key;
      return <span style={{ fontSize: 12, color: '#344054' }}>{label}</span>;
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
    default: {
      const text = (activity.columnValues?.[column] ?? '').replace(/\s+/g, ' ').trim();
      if (!text) return <span style={{ fontSize: 12, color: '#667085' }}>-</span>;
      const shown = /^\d{4}-\d{2}-\d{2}$/.test(text) ? formatPlanningDateDisplay(text) : text;
      return (
        <span style={{ fontSize: 12, color: '#344054' }} title={text}>
          {shown.length > 80 ? `${shown.slice(0, 80)}…` : shown}
        </span>
      );
    }
  }
}
