import { Hash, ListTodo } from 'lucide-react';
import SegmentedTabs from '../../../../../shared/components/SegmentedTabs';
import type { MetricsDisplayUnit } from '../../lib/scrum-metrics-unit';

type Props = {
  value: MetricsDisplayUnit;
  onChange: (unit: MetricsDisplayUnit) => void;
};

export default function MetricsUnitSelector({ value, onChange }: Props) {
  return (
    <SegmentedTabs<MetricsDisplayUnit>
      aria-label="Metrics display unit"
      value={value}
      onChange={onChange}
      showCounts={false}
      items={[
        { value: 'activities', label: 'Activities', icon: ListTodo },
        { value: 'storyPoints', label: 'Story Points', icon: Hash },
      ]}
    />
  );
}
