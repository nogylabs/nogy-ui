import { useNavigate, useParams } from 'react-router-dom';
import ScreenEditorForm from '../components/ScreenEditorForm';

export default function ScreenEditor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const screenId = id && id !== 'new' ? id : undefined;

  return (
    <ScreenEditorForm
      mode="page"
      apiMode="admin"
      screenId={screenId}
      onCancel={() => navigate('/settings/activity-screens')}
      onSaved={() => navigate('/settings/activity-screens')}
    />
  );
}