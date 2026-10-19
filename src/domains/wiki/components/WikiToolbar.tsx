import { Pencil, Save, X } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import WikiNoticeLabel from './WikiNoticeLabel';

type Props = {
  mode: 'view' | 'edit';
  canEdit: boolean;
  dirty: boolean;
  saving: boolean;
  largeDocWarning: boolean;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
};

export default function WikiToolbar({
  mode,
  canEdit,
  dirty,
  saving,
  largeDocWarning,
  onEdit,
  onSave,
  onCancel,
}: Props) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      {canEdit && mode === 'view' && (
        <ActionButton text="Edit" icon={Pencil} color="gray" onClick={onEdit} />
      )}
      {canEdit && mode === 'edit' && (
        <>
          <ActionButton
            text={saving ? 'Saving…' : 'Save'}
            icon={Save}
            color="green"
            enabled={!saving && dirty}
            onClick={onSave}
          />
          <ActionButton
            text="Cancel"
            icon={X}
            color="gray"
            enabled={!saving}
            onClick={onCancel}
          />
          {dirty && <WikiNoticeLabel text="Unsaved changes" variant="danger" />}
        </>
      )}
      {largeDocWarning && (
        <WikiNoticeLabel text="Large page — editor may be slow (≥ 250 KB)" variant="warning" />
      )}
    </div>
  );
}
