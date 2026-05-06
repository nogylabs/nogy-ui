import UserSelector, { type UserSelectorOption } from '../../../shared/components/UserSelector';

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
  typeDisabled?: boolean;
  description: string;
  onDescriptionChange: (value: string) => void;
  parentId: string;
  onParentIdChange: (value: string) => void;
  availableParents: Workspace[];
  users: UserSelectorOption[];
  selectedUserId: string | null;
  onSelectUserId: (userId: string | null) => void;
  error: string;
  loading: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
  submitLabel?: string;
  submitLoadingLabel?: string;
}

export default function WorkspaceForm({
  name,
  onNameChange,
  workspaceKey,
  onKeyChange,
  type,
  onTypeChange,
  typeDisabled = false,
  description,
  onDescriptionChange,
  parentId,
  onParentIdChange,
  availableParents,
  users,
  selectedUserId,
  onSelectUserId,
  error,
  loading,
  onSubmit,
  onCancel,
  submitLabel = 'Create Workspace',
  submitLoadingLabel = 'Creating...',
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
        <select
          value={type}
          onChange={(e) => onTypeChange(e.target.value)}
          style={{ ...selectStyle, ...(typeDisabled ? { background: '#F9FAFB', cursor: 'not-allowed' } : {}) }}
          required
          disabled={typeDisabled}
        >
          <option value="PORTFOLIO">Portfolio</option>
          <option value="PROGRAM">Program</option>
          <option value="DEVELOPMENT">Development</option>
          <option value="SERVICE_DESK">Service Management</option>
          <option value="CUSTOM">Custom</option>
        </select>
        {typeDisabled ? (
          <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>Workspace type cannot be changed</div>
        ) : null}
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
      <div>
        <label style={labelStyle}>Administrator *</label>
        <UserSelector
          users={users}
          value={selectedUserId}
          onChange={(value) => onSelectUserId(typeof value === 'string' ? value : null)}
          placeholder="Search by name or email..."
          disabled={loading}
        />

        <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>
          {selectedUserId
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
          {loading ? submitLoadingLabel : submitLabel}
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

