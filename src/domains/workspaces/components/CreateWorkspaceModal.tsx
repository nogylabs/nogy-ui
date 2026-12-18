import {showNotice} from '../../../shared/components/notice';
import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import WorkspaceCreationProgress from './WorkspaceCreationProgress';
import WorkspaceForm from './WorkspaceForm';
import { type UserSelectorOption } from '../../../shared/components/UserSelector';
import {
  type WorkspaceCreationPolicy,
  fetchWorkspaceCreationPolicy,
} from '../../../shared/lib/workspaceCreationPolicy';
import type { WorkspaceTypeSelectorValue } from '../../../shared/components/WorkspaceTypeSelector';
import type { PortfolioTemplateValue } from './PortfolioTemplateSelector';

interface CreateWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: () => void;
  /** When omitted, fetched on open from GET /api/workspaces/creation-policy */
  creationPolicy?: WorkspaceCreationPolicy | null;
  /** NG-775-P5.a — Child Workspaces: lock parent to current portfolio */
  lockedParentId?: string;
  lockedParentLabel?: string;
  /** When true with locked parent, drop PORTFOLIO from allowed types */
  excludePortfolioType?: boolean;
  modalTitle?: string;
}

type Workspace = {
  id: string;
  name: string;
  slug: string;
  type: string;
};

export default function CreateWorkspaceModal({
  isOpen,
  onClose,
  onCreated,
  creationPolicy: creationPolicyProp,
  lockedParentId,
  lockedParentLabel,
  excludePortfolioType = false,
  modalTitle = 'Create Workspace',
}: CreateWorkspaceModalProps) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [type, setType] = useState<string>('DEVELOPMENT');
  const [portfolioTemplate, setPortfolioTemplate] = useState<PortfolioTemplateValue>('SAFE_BASIC');
  const [description, setDescription] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [parentId, setParentId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showProgress, setShowProgress] = useState(false);
  const [progressStage, setProgressStage] = useState(0);
  const [progressComplete, setProgressComplete] = useState(false);
  const [isPrivateWorkspace, setIsPrivateWorkspace] = useState(false);
  
  // Data fetching
  const [users, setUsers] = useState<UserSelectorOption[]>([]);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [creationPolicy, setCreationPolicy] = useState<WorkspaceCreationPolicy | null>(
    creationPolicyProp ?? null
  );

  const allowedTypes = (() => {
    const base = (creationPolicy?.allowedTypes ?? [
      'PORTFOLIO',
      'DEVELOPMENT',
      'CUSTOM',
      'OPS',
      'SERVICE_DESK',
      'DOCUMENTATION',
      'BIZ_DEV',
      'MARKETING',
    ]) as WorkspaceTypeSelectorValue[];
    if (excludePortfolioType || lockedParentId) {
      return base.filter((t) => t !== 'PORTFOLIO');
    }
    return base;
  })();
  // NG-775-P8 — always show Owner on portfolio child create (locked parent).
  const showOwnerPicker = allowedTypes.length > 1 || Boolean(lockedParentId);

  useEffect(() => {
    if (creationPolicyProp !== undefined) {
      setCreationPolicy(creationPolicyProp);
    }
  }, [creationPolicyProp]);

  useEffect(() => {
    if (!isOpen) return;
    if (creationPolicyProp !== undefined) return;
    void fetchWorkspaceCreationPolicy().then(setCreationPolicy);
  }, [isOpen, creationPolicyProp]);

  useEffect(() => {
    if (!isOpen || allowedTypes.length === 0) return;
    if (!allowedTypes.includes(type as WorkspaceTypeSelectorValue)) {
      setType(allowedTypes[0]);
    }
  }, [isOpen, allowedTypes, type]);

  useEffect(() => {
    if (!isOpen || !lockedParentId) return;
    setParentId(lockedParentId);
  }, [isOpen, lockedParentId]);

  // Fetch current user + owner candidates (system users for admins; portfolio directory for child create).
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setIsPrivateWorkspace(false);
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
    const token = localStorage.getItem('token');
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const mergeMe = (
      me: { id: string; email?: string; fullName?: string; avatarFileId?: string | null } | null,
      list: UserSelectorOption[],
    ): UserSelectorOption[] => {
      if (!me?.id) return list;
      if (list.some((u) => u.id === me.id)) return list;
      return [
        {
          id: me.id,
          email: me.email || '',
          fullName: me.fullName,
          avatarFileId: me.avatarFileId ?? null,
        },
        ...list,
      ];
    };

    void (async () => {
      let me: { id: string; email?: string; fullName?: string; avatarFileId?: string | null } | null =
        null;
      try {
        const meRes = await fetch(`${base}/api/auth/me`, {
          credentials: 'include',
          headers,
        });
        if (meRes.ok) {
          me = await meRes.json();
          if (!cancelled && me?.id) setOwnerId(me.id);
        }
      } catch (err) {
        console.error('Failed to fetch current user:', err);
      }

      if (!showOwnerPicker) {
        if (!cancelled) setUsers(me?.id ? mergeMe(me, []) : []);
        return;
      }

      let list: UserSelectorOption[] = [];
      try {
        if (lockedParentId) {
          // NG-775-P8 — non-admin portfolio managers cannot call /api/system/users.
          const res = await fetch(
            `${base}/api/workspaces/${lockedParentId}/members/directory-search?includeExisting=1&take=200`,
            { credentials: 'include', headers },
          );
          if (res.ok) {
            const data = await res.json();
            const items = Array.isArray(data?.items) ? data.items : [];
            list = items.map(
              (u: {
                id: string;
                email: string;
                fullName?: string | null;
                avatarFileId?: string | null;
              }) => ({
                id: u.id,
                email: u.email,
                fullName: u.fullName ?? undefined,
                avatarFileId: u.avatarFileId ?? null,
              }),
            );
          }
        } else {
          const res = await fetch(`${base}/api/system/users`, {
            credentials: 'include',
            headers,
          });
          if (res.ok) {
            const data = await res.json();
            const rows=Array.isArray(data)?data:Array.isArray(data?.users)?data.users:[];
            list=rows.filter((row:{globalRole?:string})=>row.globalRole!=='CUSTOMER');
          }
        }
      } catch (err) {
        console.error('Failed to fetch owner candidates:', err);
        list = [];
      }

      if (!cancelled) setUsers(mergeMe(me, list));
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, showOwnerPicker, lockedParentId]);

  const needsPortfolioParent =
    type === 'DEVELOPMENT' || type === 'OPS' || type === 'SERVICE_DESK' || type === 'DOCUMENTATION' || type === 'BIZ_DEV' || type === 'MARKETING';

  useEffect(() => {
    if (!isOpen) return;
    if (!needsPortfolioParent && type !== 'CUSTOM') {
      setWorkspaces([]);
      return;
    }
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
    const token = localStorage.getItem('token');
    const headers: HeadersInit = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    fetch(`${base}/api/workspaces/parent-candidates?type=${type}`, {
      credentials: 'include',
      headers,
    })
      .then((r) => {
        if (!r.ok) throw new Error('Failed to fetch parent candidates');
        return r.json();
      })
      .then((data) => setWorkspaces(Array.isArray(data) ? data : []))
      .catch((err) => {
        console.error('Failed to fetch parent candidates:', err);
        setWorkspaces([]);
      });
  }, [isOpen, type, needsPortfolioParent]);

  // Auto-generate key from name (uppercase, no spaces, max 12 chars)
  useEffect(() => {
    if (name) {
      const generatedKey = name
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 12);
      setKey(generatedKey);
    }
  }, [name]);

  const availableParents = workspaces.filter((w) => {
    if (needsPortfolioParent) return w.type === 'PORTFOLIO';
    if (type === 'CUSTOM') return w.type === 'PORTFOLIO' || w.type === 'PROGRAM';
    return false;
  });

  useEffect(() => {
    if (!needsPortfolioParent && type !== 'CUSTOM' && parentId) setParentId('');
  }, [type, parentId, needsPortfolioParent]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name || !key) {
      setError('Name and Key are required');
      return;
    }

    if (!/^[A-Z0-9]{1,12}$/.test(key)) {
      setError('Key must be uppercase letters/numbers only, max 12 characters');
      return;
    }

    if (showOwnerPicker && !ownerId) {
      setError('Owner is required');
      return;
    }

    setLoading(true);

    const hasTemplate = type !== 'CUSTOM' && type !== 'DOCUMENTATION';
    if (hasTemplate) {
      setShowProgress(true);
      setProgressStage(1);
    }

    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = {
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      
      const payload: Record<string, unknown> = {
        name,
        key,
        type,
        description,
      };
      if (showOwnerPicker && ownerId) {
        payload.ownerId = ownerId;
      }
      
      if (lockedParentId) {
        payload.parentId = lockedParentId;
      } else if ((needsPortfolioParent || type === 'CUSTOM') && parentId) {
        payload.parentId = parentId;
      }
      payload.visibility = isPrivateWorkspace ? 'PRIVATE' : 'OPEN';
      if (type === 'PORTFOLIO') {
        payload.portfolioTemplate = portfolioTemplate;
      }
      
      if (hasTemplate) {
        setProgressStage(2);
        await new Promise(resolve => setTimeout(resolve, 500));
        
        setProgressStage(3);
        await new Promise(resolve => setTimeout(resolve, 500));
        
        setProgressStage(4);
        await new Promise(resolve => setTimeout(resolve, 800));
        
        setProgressStage(5);
        await new Promise(resolve => setTimeout(resolve, 500));
      }
      
      const response = await fetch(`${base}/api/workspaces`, {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      let createdWorkspace;
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        if (data?.code === 'WORKSPACE_CREATE_FAILED') {
          showNotice({variant:'warning',title:'Workspace creation failed',message:data.message});
        } else setError(data?.message || 'Failed to create workspace');
        setLoading(false);
        setShowProgress(false);
        return;
      }

      createdWorkspace = await response.json();
      console.log('Created workspace:', createdWorkspace);
      
      const workspaceId = createdWorkspace.id || createdWorkspace.workspace?.id || createdWorkspace.data?.id;
      console.log('Workspace ID:', workspaceId);
      
      if (!workspaceId) {
        console.error('No workspace ID found in response:', createdWorkspace);
        setError('Failed to get workspace ID from response');
        setLoading(false);
        setShowProgress(false);
        return;
      }

      const schemesCloned = createdWorkspace.schemesCloned || createdWorkspace.hasTemplate;
      let destination='/workspaces/'+workspaceId+'/settings';
      if(type==='DOCUMENTATION')destination='/workspaces/'+workspaceId+'/wiki';
      if(type==='SERVICE_DESK'){
        destination+='?tab=portal';
        try{
          const response=await fetch(base+'/api/boards?workspaceId='+workspaceId,{headers,credentials:'include'});
          if(response.ok){
            const boards=await response.json();
            const queue=boards.find((b:{type:string})=>b.type==='QUEUE');
            if(queue)destination='/workspaces/'+workspaceId+'/boards/'+queue.id;
          }
        }catch{/* The workspace exists. Its settings remain accessible if the board list fails. */}
      }

      if (hasTemplate) {
        setProgressStage(6);
        setProgressComplete(true);
      }

      setTimeout(() => {
        setName('');
        setKey('');
        setType('DEVELOPMENT');
        setPortfolioTemplate('SAFE_BASIC');
        setDescription('');
        setOwnerId('');
        setParentId('');
        setIsPrivateWorkspace(false);
        setLoading(false);
        onCreated?.();
        
        navigate(destination);
      }, hasTemplate ? 2000 : 500);
    } catch (err) {
      setError('Network error. Please try again.');
      setLoading(false);
      setShowProgress(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {showProgress && (
        <WorkspaceCreationProgress
          workspaceName={name}
          workspaceType={type}
          currentStage={progressStage}
          isComplete={progressComplete}
          onClose={() => {
            setShowProgress(false);
            setProgressStage(0);
            setProgressComplete(false);
            onClose();
          }}
        />
      )}
      
      <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h3 style={{ fontSize: 18, fontWeight: 600 }}>{modalTitle}</h3>
          <button onClick={onClose} style={closeBtnStyle}>
            <X size={20} />
          </button>
        </div>

        <WorkspaceForm
          name={name}
          onNameChange={setName}
          workspaceKey={key}
          onKeyChange={setKey}
          type={type}
          onTypeChange={next => { setType(next); setIsPrivateWorkspace(next === 'SERVICE_DESK'); }}
          isPrivateWorkspace={isPrivateWorkspace}
          onIsPrivateWorkspaceChange={setIsPrivateWorkspace}
          description={description}
          onDescriptionChange={setDescription}
          parentId={parentId}
          onParentIdChange={setParentId}
          availableParents={availableParents}
          users={users}
          selectedUserId={ownerId || null}
          onSelectUserId={(value) => setOwnerId(value || '')}
          error={error}
          loading={loading}
          onSubmit={handleSubmit}
          onCancel={onClose}
          allowedTypes={allowedTypes}
          showOwnerPicker={showOwnerPicker}
          portfolioTemplate={portfolioTemplate}
          onPortfolioTemplateChange={setPortfolioTemplate}
          parentLocked={Boolean(lockedParentId)}
          parentLockedLabel={lockedParentLabel}
        />
      </div>
    </div>
    </>
  );
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'rgba(0, 0, 0, 0.5)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 2000,
};

const modalStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  padding: 24,
  width: '90%',
  maxWidth: 500,
  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.2)',
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: 20,
};

const closeBtnStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 4,
  color: '#667085',
};
