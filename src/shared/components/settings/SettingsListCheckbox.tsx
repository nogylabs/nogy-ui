import MatrixCheckbox from '../MatrixCheckbox';

type Props = {
  checked: boolean;
  disabled?: boolean;
  indeterminate?: boolean;
  onChange: (next: boolean) => void;
  'aria-label'?: string;
};

/** Settings list / bulk-select checkbox — Matrix style + primary CTA (NG-756-PX8). */
export default function SettingsListCheckbox(props: Props) {
  return <MatrixCheckbox size="sm" {...props} />;
}
