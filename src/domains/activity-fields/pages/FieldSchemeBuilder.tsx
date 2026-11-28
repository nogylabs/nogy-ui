import { useNavigate, useParams } from 'react-router-dom';
import FieldSchemeEditorForm from '../components/FieldSchemeEditorForm';

export default function FieldSchemeBuilder() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const schemeId = id && id !== 'new' ? id : undefined;

  return (
    <FieldSchemeEditorForm
      mode="page"
      apiMode="admin"
      schemeId={schemeId}
      onCancel={() => navigate('/settings/activity-field-schemes')}
      onSaved={() => navigate('/settings/activity-field-schemes')}
    />
  );
}