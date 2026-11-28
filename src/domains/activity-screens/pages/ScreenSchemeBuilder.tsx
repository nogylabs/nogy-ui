import { useNavigate, useParams } from 'react-router-dom';
import ScreenSchemeEditorModal from '../components/ScreenSchemeEditorModal';

/** Legacy route wrapper — opens the shared configuration modal and returns to the list. */
export default function ScreenSchemeBuilder() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const schemeId = id && id !== 'new' ? id : null;

  const goList = () => navigate('/settings/activity-screen-schemes');

  return (
    <ScreenSchemeEditorModal
      isOpen
      schemeId={schemeId}
      onClose={goList}
      onSaved={goList}
    />
  );
}
