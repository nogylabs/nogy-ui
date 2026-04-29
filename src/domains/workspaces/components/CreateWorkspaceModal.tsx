import { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import WorkspaceCreationProgress from './WorkspaceCreationProgress';
import WorkspaceForm from './WorkspaceForm';

interface CreateWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: () => void;
}

type User = {
  id: string;
  email: string;
  fullName?: string;
};

type Workspace = {
  id: string;
  name: string;
  slug: string;
  type: string;
};

export default function CreateWorkspaceModal({ isOpen, onClose, onCreated }: CreateWorkspaceModalProps) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [type, setType] = useState<string>('DEVELOPMENT');
  const [description, setDescription] = useState('');
  const [administratorId, setAdministratorId] = useState('');
  const [parentId, setParentId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showProgress, setShowProgress] = useState(false);
  const [progressStage, setProgressStage] = useState(0);
  const [progressComplete, setProgressComplete] = useState(false);
  
  // Data fetching
  const [users, setUsers] = useState<User[]>([]);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const searchTimeoutRef = useRef<number | null>(null);

  // Fetch current user and set as default administrator
  useEffect(() => {
    if (isOpen) {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = {
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      
      // Fetch current user
      fetch(`${base}/api/auth/me`, { 
        credentials: 'include',
        headers,
      })
        .then(r => {
          if (!r.ok) throw new Error('Unauthorized');
          return r.json();
        })
        .then(user => {
          if (user && user.id) {
            setCurrentUser(user);
            setSelectedUser(user);
            setAdministratorId(user.id);
          }
        })
        .catch(err => {
          console.error('Failed to fetch current user:', err);
        });
      
      // Fetch all users
      fetch(`${base}/api/system/users`, { 
        credentials: 'include',
        headers,
      })
        .then(r => {
          if (!r.ok) throw new Error('Failed to fetch users');
          return r.json();
        })
        .then(data => setUsers(Array.isArray(data) ? data : []))
        .catch(err => {
          console.error('Failed to fetch users:', err);
          setUsers([]);
        });
      
      // Fetch workspaces for parent selector
      fetch(`${base}/api/workspaces`, { 
        credentials: 'include',
        headers,
      })
        .then(r => {
          if (!r.ok) throw new Error('Failed to fetch workspaces');
          return r.json();
        })
        .then(data => setWorkspaces(Array.isArray(data) ? data : []))
        .catch(err => {
          console.error('Failed to fetch workspaces:', err);
          setWorkspaces([]);
        });
    }
  }, [isOpen]);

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

  // Debounced user search
  const handleUserSearch = (query: string) => {
    setUserSearchQuery(query);
    
    if (searchTimeoutRef.current) {
      window.clearTimeout(searchTimeoutRef.current);
    }
    
    setShowUserDropdown(query.length > 0);
    
    if (!query) {
      return;
    }
    
    searchTimeoutRef.current = window.setTimeout(() => {
      // Search is already handled by filteredUsers
    }, 300);
  };

  // Filter users based on search query - show top 5, ordered by created date
  const filteredUsers = users
    .filter(user => {
      if (!userSearchQuery) return false;
      const query = userSearchQuery.toLowerCase();
      return (
        (user.email && user.email.toLowerCase().includes(query)) ||
        (user.fullName && user.fullName.toLowerCase().includes(query))
      );
    })
    .slice(0, 5);

  const handleSelectUser = (user: User) => {
    setSelectedUser(user);
    setAdministratorId(user.id);
    setUserSearchQuery('');
    setShowUserDropdown(false);
  };

  const handleClearUser = () => {
    setSelectedUser(null);
    setAdministratorId('');
    setUserSearchQuery('');
    setShowUserDropdown(false);
  };

  const availableParents = workspaces.filter(w => {
    if (type === 'DEVELOPMENT') {
      return w.type === 'PORTFOLIO' || w.type === 'PROGRAM';
    }
    if (type === 'PROGRAM') {
      return w.type === 'PORTFOLIO';
    }
    return false;
  });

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

    if (!administratorId) {
      setError('Administrator is required');
      return;
    }

    setLoading(true);

    const hasTemplate = type !== 'CUSTOM';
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
      
      const payload: any = { 
        name, 
        key, 
        type, 
        description,
        administratorId,
      };
      
      if ((type === 'DEVELOPMENT' || type === 'PROGRAM') && parentId) {
        payload.parentId = parentId;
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
        setError(data?.message || 'Failed to create workspace');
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

      if (hasTemplate) {
        setProgressStage(6);
        setProgressComplete(true);
      }

      setTimeout(() => {
        setName('');
        setKey('');
        setType('DEVELOPMENT');
        setDescription('');
        setAdministratorId('');
        setParentId('');
        setSelectedUser(null);
        setUserSearchQuery('');
        setShowUserDropdown(false);
        setLoading(false);
        onCreated?.();
        
        navigate(`/workspaces/${workspaceId}/settings`);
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
          <h3 style={{ fontSize: 18, fontWeight: 600 }}>Create Workspace</h3>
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
          onTypeChange={setType}
          description={description}
          onDescriptionChange={setDescription}
          parentId={parentId}
          onParentIdChange={setParentId}
          availableParents={availableParents}
          selectedUser={selectedUser}
          userSearchQuery={userSearchQuery}
          showUserDropdown={showUserDropdown}
          filteredUsers={filteredUsers}
          onUserSearch={handleUserSearch}
          onUserSearchFocus={() => setShowUserDropdown(true)}
          onSelectUser={handleSelectUser}
          onClearUser={handleClearUser}
          error={error}
          loading={loading}
          onSubmit={handleSubmit}
          onCancel={onClose}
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
  background: '#fff',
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
