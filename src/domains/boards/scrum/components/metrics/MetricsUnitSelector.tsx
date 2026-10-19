import ActionToggleButton from '../../../../../shared/components/ActionToggleButton';
import type { MetricsDisplayUnit } from '../../lib/scrum-metrics-unit';

type Props = {
  value: MetricsDisplayUnit;
  onChange: (unit: MetricsDisplayUnit) => void;
};

export default function MetricsUnitSelector({ value, onChange }: Props) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }} role="group" aria-label="Metrics display unit">
      <ActionToggleButton
        text="Activities"
        selected={value === 'activities'}
        onClick={() => onChange('activities')}
      />
      <ActionToggleButton
        text="Story Points"
        selected={value === 'storyPoints'}
        onClick={() => onChange('storyPoints')}
      />
    </div>
  );
}
