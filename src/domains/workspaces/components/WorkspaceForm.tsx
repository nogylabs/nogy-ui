import { X } from 'lucide-react';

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

interface WorkspaceFormProps {
  name: string;
  onNameChange: (value: string) => void;
  workspaceKey: string;
  onKeyChange: (value: string) => void;
  type: string;
  onTypeChange: (value: string) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  parentId: string;
  onParentIdChange: (value: string) => void;
  availableParents: Workspace[];
  selectedUser: User | null;
  userSearchQuery: string;
  showUserDropdown: boolean;
  filteredUsers: User[];
  onUserSearch: (query: string) => void;
  onUserSearchFocus: () => void;
  onSelectUser: (user: User) => void;
  onClearUser: () => void;
  error: string;
  loading: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}

export default function WorkspaceForm({
  name,
  onNameChange,
  workspaceKey,
  onKeyChange,
  type,
  onTypeChange,
  description,
  onDescriptionChange,
  parentId,
  onParentIdChange,
  availableParents,
  selectedUser,
  userSearchQuery,
  showUserDropdown,
  filteredUsers,
  onUserSearch,
  onUserSearchFocus,
  onSelectUser,
  onClearUser,
  error,
  loading,
  onSubmit,
  onCancel,
}: WorkspaceFormProps) {
  return (
    <form onSubmit={onSubmit} style={{ display: 'grid', gap: 16 }}>
      {error && <div style={errorStyle}>{error}</div>}

      <div>
        <label style={labelStyle}>Workspace Name *</label>
        <input
          type="text"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="e.g., Engineering Team"
          style={inputStyle}
          required
        />
      </div>

      <div>
        <label style={labelStyle}>Workspace Key *</label>
        <input
          type="text"
          value={workspaceKey}
          onChange={(e) => onKeyChange(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12))}
          placeholder="e.g., ENG"
          style={inputStyle}
          maxLength={12}
          required
        />
        <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>
          Uppercase letters and numbers only, max 12 characters
        </div>
      </div>

      <div>
        <label style={labelStyle}>Workspace Type *</label>
        <select value={type} onChange={(e) => onTypeChange(e.target.value)} style={selectStyle} required>
          <option value="PORTFOLIO">Portfolio</option>
          <option value="PROGRAM">Program</option>
          <option value="DEVELOPMENT">Development</option>
          <option value="SERVICE_DESK">Service Management</option>
          <option value="CUSTOM">Custom</option>
        </select>
      </div>

      {/* Parent Workspace Selector for DEVELOPMENT and PROGRAM */}
      {(type === 'DEVELOPMENT' || type === 'PROGRAM') && (
        <div>
          <label style={labelStyle}>
            Parent Workspace {type === 'DEVELOPMENT' ? '(Optional)' : '(Optional)'}
          </label>
          <select
            value={parentId}
            onChange={(e) => onParentIdChange(e.target.value)}
            style={selectStyle}
          >
            <option value="">-- None --</option>
            {availableParents.map(w => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.type})
              </option>
            ))}
          </select>
          <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>
            {type === 'DEVELOPMENT'
              ? 'Select a Portfolio or Program workspace as parent'
              : 'Select a Portfolio workspace as parent'}
          </div>
        </div>
      )}

      {/* Administrator User Picker */}
      <div style={{ position: 'relative' }}>
        <label style={labelStyle}>Administrator *</label>

        {selectedUser ? (
          <div style={selectedUserStyle}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1 }}>
              <img
                src={`https://api.dicebear.com/9.x/identicon/svg?seed=${selectedUser.email}`}
                alt="avatar"
                width={32}
                height={32}
                style={{ borderRadius: '50%' }}
              />
              <div>
                <div style={{ fontWeight: 500, fontSize: 14 }}>
                  {selectedUser.fullName || selectedUser.email}
                </div>
                {selectedUser.fullName && (
                  <div style={{ fontSize: 12, color: '#667085' }}>{selectedUser.email}</div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onClearUser}
              style={clearButtonStyle}
              title="Clear selection"
            >
              <X size={16} />
            </button>
          </div>
        ) : (
          <div>
            <input
              type="text"
              value={userSearchQuery}
              onChange={(e) => onUserSearch(e.target.value)}
              onFocus={() => {
                if (userSearchQuery) onUserSearchFocus();
              }}
              placeholder="Search by name or email..."
              style={inputStyle}
            />

            {showUserDropdown && filteredUsers.length > 0 && (
              <div style={dropdownStyle}>
                {filteredUsers.map(user => (
                  <div
                    key={user.id}
                    style={dropdownItemStyle}
                    onClick={() => onSelectUser(user)}
                  >
                    <img
                      src={`https://api.dicebear.com/9.x/identicon/svg?seed=${user.email}`}
                      alt="avatar"
                      width={32}
                      height={32}
                      style={{ borderRadius: '50%' }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 500, fontSize: 14 }}>{user.fullName || user.email}</div>
                      {user.fullName && <div style={{ fontSize: 12, color: '#667085' }}>{user.email}</div>}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {showUserDropdown && userSearchQuery && filteredUsers.length === 0 && (
              <div style={dropdownStyle}>
                <div style={{ padding: '12px', textAlign: 'center', color: '#667085', fontSize: 13 }}>
                  No users found
                </div>
              </div>
            )}
          </div>
        )}

        <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>
          {selectedUser
            ? 'This user will be the workspace administrator with full permissions'
            : 'Search by name or email from internal directory'}
        </div>
      </div>

      <div>
        <label style={labelStyle}>Description</label>
        <textarea
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
          placeholder="Describe this workspace..."
          style={textareaStyle}
          rows={3}
        />
      </div>

      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8 }}>
        <button type="button" onClick={onCancel} style={cancelBtnStyle} disabled={loading}>
          Cancel
        </button>
        <button type="submit" style={submitBtnStyle} disabled={loading}>
          {loading ? 'Creating...' : 'Create Workspace'}
        </button>
      </div>
    </form>
  );
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 14,
  fontWeight: 500,
  marginBottom: 6,
  color: '#344054',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  fontSize: 14,
  outline: 'none',
};

const selectStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  fontSize: 14,
  outline: 'none',
  cursor: 'pointer',
};

const textareaStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  fontSize: 14,
  outline: 'none',
  fontFamily: 'inherit',
  resize: 'vertical',
};

const cancelBtnStyle: React.CSSProperties = {
  padding: '10px 20px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: '#fff',
  color: '#344054',
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};

const submitBtnStyle: React.CSSProperties = {
  padding: '10px 20px',
  border: 'none',
  borderRadius: 8,
  background: '#111827',
  color: '#fff',
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};

const errorStyle: React.CSSProperties = {
  background: '#FEF3F2',
  color: '#B42318',
  padding: '10px 12px',
  borderRadius: 8,
  fontSize: 13,
};

const dropdownStyle: React.CSSProperties = {
  position: 'absolute',
  top: '100%',
  left: 0,
  right: 0,
  marginTop: 4,
  background: '#fff',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
  maxHeight: 200,
  overflowY: 'auto',
  zIndex: 1000,
};

const dropdownItemStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '10px 12px',
  cursor: 'pointer',
  borderBottom: '1px solid #F2F4F7',
  transition: 'background 0.15s',
};

const selectedUserStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '10px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: '#F9FAFB',
};

const clearButtonStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 4,
  color: '#667085',
  display: 'flex',
  alignItems: 'center',
  borderRadius: 4,
  transition: 'background 0.15s',
};
