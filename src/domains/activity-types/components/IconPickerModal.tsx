import type { ComponentProps } from 'react';
import SharedIconPickerModal from '../../../shared/components/IconPickerModal';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';
import { activityTypeIconCatalog } from './activityTypeIconCatalog';

type Props = Omit<ComponentProps<typeof SharedIconPickerModal>, 'catalog'>;

export default function IconPickerModal(props: Props) {
  useCancelOnEscape(true, props.onClose);

  return <SharedIconPickerModal {...props} catalog={activityTypeIconCatalog} />;
}
