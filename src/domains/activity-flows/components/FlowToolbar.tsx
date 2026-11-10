import { ArrowLeft, Save, Upload, Pen } from 'lucide-react';
import { isValidFlowDisplayNameInput } from '../lib/flow-display-name';

export interface FlowToolbarProps {
  flow: { name: string; latestPublishedVersionNumber: number };
  hasUnsavedChanges: boolean;
  saving: boolean;
  editingName: boolean;
  tempName: string;
  showPalette: boolean;
  onBack: () => void;
  onSaveDraft: () => void;
  onPublish: () => void;
  onTogglePalette: () => void;
  onEditNameStart: () => void;
  onTempNameChange: (value: string) => void;
  onEditNameBlur: () => void;
  onEditNameKeyDown: (e: React.KeyboardEvent) => void;
}

export default function FlowToolbar({
  flow,
  hasUnsavedChanges,
  saving,
  editingName,
  tempName,
  showPalette,
  onBack,
  onSaveDraft,
  onPublish,
  onTogglePalette,
  onEditNameStart,
  onTempNameChange,
  onEditNameBlur,
  onEditNameKeyDown,
}: FlowToolbarProps) {
  return (
    <div style={toolbarStyle}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <button onClick={onBack} style={backBtnStyle}>
          <ArrowLeft size={18} />
          <span>Back</span>
        </button>

        <div style={{ borderLeft: '1px solid #EAECF0', height: 24 }} />

        <div>
          {editingName ? (
            <input
              type="text"
              value={tempName}
              onChange={(e) => {
                const value = e.target.value;
                if (isValidFlowDisplayNameInput(value)) {
                  onTempNameChange(value);
                }
              }}
              onBlur={onEditNameBlur}
              onKeyDown={onEditNameKeyDown}
              autoFocus
              style={{
                fontSize: 16,
                fontWeight: 600,
                border: '1px solid #3B82F6',
                borderRadius: 4,
                padding: '4px 8px',
                outline: 'none',
                width: 300,
              }}
            />
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div
                style={{ fontSize: 16, fontWeight: 600, cursor: 'pointer' }}
                onClick={onEditNameStart}
              >
                {flow.name}
              </div>
              <button
                onClick={onEditNameStart}
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#667085', display: 'flex' }}
                title="Edit name"
              >
                <Pen size={14} />
              </button>
            </div>
          )}
          <div style={{ fontSize: 12, color: '#667085' }}>
            {flow.latestPublishedVersionNumber === 0
              ? `Draft (will become v1 on publish)`
              : `Draft (will become v${flow.latestPublishedVersionNumber + 1} on publish)`}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        <button
          onClick={onSaveDraft}
          disabled={!hasUnsavedChanges || saving}
          style={{
            ...secondaryBtnStyle,
            opacity: (!hasUnsavedChanges || saving) ? 0.5 : 1,
            cursor: (!hasUnsavedChanges || saving) ? 'not-allowed' : 'pointer',
          }}
        >
          <Save size={16} />
          <span>{saving ? 'Saving...' : 'Save Draft'}</span>
        </button>
        <button
          onClick={onPublish}
          disabled={hasUnsavedChanges || saving}
          style={{
            ...publishBtnStyle,
            opacity: (hasUnsavedChanges || saving) ? 0.5 : 1,
            cursor: (hasUnsavedChanges || saving) ? 'not-allowed' : 'pointer',
          }}
        >
          <Upload size={16} />
          <span>Publish</span>
        </button>
        <button onClick={onTogglePalette} style={secondaryBtnStyle}>
          {showPalette ? 'Hide' : 'Show'} Palette
        </button>
      </div>
    </div>
  );
}

const toolbarStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '12px 16px',
  borderBottom: '1px solid #EAECF0',
  background: '#FAFBFC',
  height: 60,
};

const backBtnStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  padding: '8px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  background: 'var(--ng-surface-panel, #fff)',
  color: '#344054',
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};

const publishBtnStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  padding: '8px 16px',
  border: 'none',
  borderRadius: 6,
  background: '#10B981',
  color: '#fff',
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};

const secondaryBtnStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  padding: '8px 16px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  background: 'var(--ng-surface-panel, #fff)',
  color: '#344054',
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};
