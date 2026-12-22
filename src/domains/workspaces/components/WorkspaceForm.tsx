import UserSelector, { type UserSelectorOption } from '../../../shared/components/UserSelector';
import WorkspaceTypeSelector, { type WorkspaceTypeSelectorValue } from '../../../shared/components/WorkspaceTypeSelector';
import WorkspaceSelector, { type WorkspaceSelectorOption } from '../../../shared/components/WorkspaceSelector';
import PortfolioTemplateSelector, {
  type PortfolioTemplateValue,
} from './PortfolioTemplateSelector';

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
  /** NG-089: when set, shows “Private workspace” (non-members do not see it in lists). */
  isPrivateWorkspace?: boolean;
  onIsPrivateWorkspaceChange?: (value: boolean) => void;
  allowedTypes?: WorkspaceTypeSelectorValue[];
  showOwnerPicker?: boolean;
  portfolioTemplate?: PortfolioTemplateValue;
  onPortfolioTemplateChange?: (value: PortfolioTemplateValue) => void;
  /** NG-775-P5.a — parent fixed (e.g. Child Workspaces create under current portfolio). */
  parentLocked?: boolean;
  parentLockedLabel?: string;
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
  isPrivateWorkspace = false,
  onIsPrivateWorkspaceChange,
  allowedTypes,
  showOwnerPicker = true,
  portfolioTemplate = 'SAFE_BASIC',
  onPortfolioTemplateChange,
  parentLocked = false,
  parentLockedLabel,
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

      {onIsPrivateWorkspaceChange ? (
        <div>
          <label style={{ ...labelStyle, display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={isPrivateWorkspace}
              onChange={(e) => onIsPrivateWorkspaceChange(e.target.checked)}
              disabled={loading}
              style={{ marginTop: 3 }}
            />
            <span>
              <span style={{ display: 'block' }}>Private workspace</span>
              <span style={{ display: 'block', fontWeight: 400, color: '#667085', fontSize: 12, marginTop: 4 }}>
                Only members (and instance admins) see this workspace in lists, search, and pickers. Open workspaces are
                visible to any signed-in user.
              </span>
            </span>
          </label>
        </div>
      ) : null}

      {!(allowedTypes?.length === 1) ? (
        <div>
          <label style={labelStyle}>Workspace Type *</label>
          <WorkspaceTypeSelector
            value={type as WorkspaceTypeSelectorValue}
            onChange={(v) => onTypeChange(v)}
            disabled={typeDisabled}
            allowedTypes={allowedTypes}
          />
          {typeDisabled ? (
            <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>Workspace type cannot be changed</div>
          ) : null}
        </div>
      ) : null}

      {type === 'PORTFOLIO' && onPortfolioTemplateChange ? (
        <div>
          <label style={labelStyle}>Portfolio template *</label>
          <PortfolioTemplateSelector
            value={portfolioTemplate}
            onChange={onPortfolioTemplateChange}
            disabled={loading}
          />
          <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>
            Preset schemes and activity hierarchies are cloned when the workspace is created.
          </div>
        </div>
      ) : null}

      {/* Parent Workspace Selector — DEVELOPMENT / OPS / BIZ_DEV / MARKETING / PROGRAM / CUSTOM */}
      {(type === 'DEVELOPMENT' ||
        type === 'OPS' ||
        type === 'SERVICE_DESK' || type === 'DOCUMENTATION' || type === 'BIZ_DEV' ||
        type === 'MARKETING' ||
        type === 'PROGRAM' ||
        type === 'CUSTOM' ||
        parentLocked) && (
        <div>
          <label style={labelStyle}>
            {parentLocked ? 'Parent Workspace' : 'Parent Workspace (Optional)'}
          </label>
          {parentLocked ? (
            <>
              <div
                style={{
                  padding: '10px 12px',
                  border: '1px solid #EAECF0',
                  borderRadius: 8,
                  background: '#F9FAFB',
                  fontSize: 14,
                  color: '#111827',
                }}
              >
                {parentLockedLabel || 'Current portfolio'}
              </div>
              <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>
                Parent is fixed to this portfolio.
              </div>
            </>
          ) : (
            <>
              <WorkspaceSelector
                workspaces={availableParents as WorkspaceSelectorOption[]}
                value={parentId || null}
                onChange={(workspaceId) => onParentIdChange(workspaceId || '')}
                placeholder={
                  type === 'CUSTOM'
                    ? 'Search Portfolio or Program workspaces…'
                    : 'Search Portfolio workspaces…'
                }
                allowedTypes={type === 'CUSTOM' ? 'ANY' : 'PORTFOLIO'}
                disabled={loading}
                allowClear
              />
              <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>
                {type === 'CUSTOM'
                  ? 'Attach under a Portfolio or Program. Blocked when activity type schemes share type keys.'
                  : 'Optional. Select a Portfolio workspace as parent when you want hierarchy rollup.'}
              </div>
            </>
          )}
        </div>
      )}

      {showOwnerPicker ? (
        <div>
          <label style={labelStyle}>Owner *</label>
          <UserSelector
            users={users}
            value={selectedUserId}
            onChange={(value) => onSelectUserId(typeof value === 'string' ? value : null)}
            placeholder="Search by name or email..."
            disabled={loading}
          />

          <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>
            {selectedUserId
              ? 'This user will be the workspace owner with full permissions'
              : 'Search by name or email from internal directory'}
          </div>
        </div>
      ) : null}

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
  background: 'var(--ng-surface-panel, #fff)',
  color: '#344054',
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};

const submitBtnStyle: React.CSSProperties = {
  padding: '10px 20px',
  border: 'none',
  borderRadius: 8,
  background: 'var(--ng-primary, #111827)',
  color: 'var(--ng-primary-fg, #fff)',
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

