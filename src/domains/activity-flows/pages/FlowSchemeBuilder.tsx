import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

/**
 * Legacy full-page builder route — redirects into the list + configuration modal.
 */
export default function FlowSchemeBuilder() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  useEffect(() => {
    if (!id || id === 'new') {
      navigate('/settings/activity-flow-schemes?create=1', { replace: true });
      return;
    }
    navigate(`/settings/activity-flow-schemes?edit=${encodeURIComponent(id)}`, { replace: true });
  }, [id, navigate]);

  return (
    <div style={{ padding: 24, color: '#667085', fontSize: 14 }}>
      Opening flow scheme editor…
    </div>
  );
}
