import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { formsApiBase } from '../api/forms.api';
import FormsAdminTable from '../components/FormsAdminTable';

export default function WorkspaceFormsPage() {
  const { workspaceId = '' } = useParams();
  const [readOnly, setReadOnly] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    void fetch(`${formsApiBase()}/api/workspaces/${workspaceId}/capabilities`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((caps) => setReadOnly(!caps?.canConfigureWorkspace))
      .catch(() => setReadOnly(true));
  }, [workspaceId]);

  return (
    <div style={{ padding: 24 }}>
      <FormsAdminTable workspaceId={workspaceId} readOnly={readOnly} />
    </div>
  );
}
