import { useEffect, useState } from 'react';
import { workspaceLandingPath } from '../lib/workspaceLandingPath';
import { useNavigate } from 'react-router-dom';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

type Workspace = {
  canonicalPath?: string;
  type?: string;
  id: string;
  name: string;
  slug: string;
};

export default function WorkspacePicker() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    const base = getRuntimeApiBase();
    const token = localStorage.getItem('token');
    const headers: HeadersInit = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    fetch(`${base}/api/workspaces`, { credentials: 'include', headers })
      .then((r) => r.json())
      .then((data) => setWorkspaces(data || []))
      .catch(() => setWorkspaces([]));
  }, []);

  return (
    <div>
      <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 12 }}>Workspaces</h2>
      <div style={{ display: 'grid', gap: 8 }}>
        {workspaces.map(w => (
          <button key={w.id} onClick={() => navigate(workspaceLandingPath(w.id, w.type, w.canonicalPath))} style={item}>
            {w.name}
          </button>
        ))}
      </div>
    </div>
  );
}

const item: React.CSSProperties = {
  textAlign: 'left',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  padding: '10px 12px',
  background: 'var(--ng-surface-panel, #fff)',
  color: '#344054',
  fontSize: 14
};


