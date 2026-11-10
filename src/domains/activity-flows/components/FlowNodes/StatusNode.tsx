import { memo, useState, useEffect, type CSSProperties } from 'react';
import { Handle, Position } from 'reactflow';
import { Trash2, X, PenLine, Globe } from 'lucide-react';

const STATUS_COLORS = {
  gray: { background: '#F3F4F6', text: '#374151', border: 'rgba(55, 65, 81, 0.4)' },
  blue: { background: '#DBEAFE', text: '#1D4ED8', border: 'rgba(29, 78, 216, 0.4)' },
  red: { background: '#FEE2E2', text: '#B91C1C', border: 'rgba(185, 28, 28, 0.4)' },
  purple: { background: '#F3E8FF', text: '#7E22CE', border: 'rgba(126, 34, 206, 0.4)' },
  green: { background: '#DCFCE7', text: '#15803D', border: 'rgba(21, 128, 61, 0.4)' },
};

type StatusNodeProps = {
  data: {
    status: any;
    label: string;
    description: string;
    isGlobalEntry?: boolean;
    onDelete?: () => void;
    onDescriptionChange?: (desc: string) => void;
    onLabelChange?: (label: string) => void;
    onIsGlobalEntryChange?: (v: boolean) => void;
  };
  selected: boolean;
};

const StatusNode = memo(({ data, selected }: StatusNodeProps) => {
  const [isHovered, setIsHovered] = useState(false);
  const [showDescriptionModal, setShowDescriptionModal] = useState(false);
  const [localDescription, setLocalDescription] = useState(data.description || '');
  const [localLabel, setLocalLabel] = useState(data.label || '');
  const [localIsGlobalEntry, setLocalIsGlobalEntry] = useState(Boolean(data.isGlobalEntry));

  const colors = STATUS_COLORS[data.status?.color as keyof typeof STATUS_COLORS] || STATUS_COLORS.gray;

  const truncatedDescription = localDescription.length > 80
    ? localDescription.substring(0, 80) + '...'
    : localDescription;

  useEffect(() => {
    if (showDescriptionModal) {
      setLocalDescription(data.description || '');
      setLocalLabel(data.label || '');
      setLocalIsGlobalEntry(Boolean(data.isGlobalEntry));
    }
  }, [showDescriptionModal, data.description, data.label, data.isGlobalEntry]);

  const handleDescriptionSave = async () => {
    if (data.onDescriptionChange) {
      data.onDescriptionChange(localDescription);
    }
    if (data.onLabelChange) {
      data.onLabelChange(localLabel);
    }
    if (data.onIsGlobalEntryChange) {
      data.onIsGlobalEntryChange(localIsGlobalEntry);
    }
    setShowDescriptionModal(false);

    if ((data as any).onSaveImmediate) {
      await (data as any).onSaveImmediate();
    }
  };

  return (
    <div
      style={wrapperStyle}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        style={{
          ...nodeContainerStyle,
          borderColor: selected ? colors.border : '#EAECF0',
          boxShadow: selected ? `0 0 0 2px ${colors.background}` : '0 2px 4px rgba(0,0,0,0.1)',
        }}
      >
        <div style={{ ...headerStyle, background: colors.background, color: colors.text }}>
          <div style={{ fontWeight: 600, fontSize: 14, flex: 1, minWidth: 0 }}>
            {data.status?.name || 'Unknown'}
            {data.label && <span style={{ marginLeft: 6, fontSize: 12, opacity: 0.8 }}>({data.label})</span>}
          </div>
          {data.isGlobalEntry ? (
            <Globe size={16} strokeWidth={2} style={{ color: colors.text, flexShrink: 0, opacity: 0.9 }} aria-hidden />
          ) : null}
        </div>

        <div style={bodyStyle}>
          <div style={{ fontSize: 13, color: '#667085' }}>
            {truncatedDescription || 'No description'}
          </div>
        </div>

        {showDescriptionModal && (
          <div style={modalOverlayStyle} onClick={() => setShowDescriptionModal(false)}>
            <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
              <div style={modalHeaderStyle}>
                <h4 style={{ fontSize: 16, fontWeight: 600 }}>Edit Node</h4>
                <button onClick={() => setShowDescriptionModal(false)} style={closeModalBtnStyle}>
                  <X size={18} />
                </button>
              </div>

              <div style={{ marginBottom: 12 }}>
                <label style={labelStyle}>Label (optional)</label>
                <input
                  type="text"
                  value={localLabel}
                  onChange={(e) => setLocalLabel(e.target.value)}
                  placeholder="e.g., A, B, Main, Alt..."
                  style={inputStyle}
                  maxLength={20}
                />
                <div style={{ fontSize: 11, color: '#667085', marginTop: 2 }}>
                  Used to distinguish multiple instances of the same status
                </div>
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={labelStyle}>Description</label>
                <textarea
                  value={localDescription}
                  onChange={(e) => setLocalDescription(e.target.value.slice(0, 1000))}
                  style={textareaStyle}
                  rows={4}
                  placeholder="Describe this status..."
                />
                <div style={{ fontSize: 11, color: '#667085', marginTop: 4, textAlign: 'right' }}>
                  {localDescription.length}/1000
                </div>
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                  marginBottom: 16,
                  cursor: 'pointer',
                  fontSize: 14,
                  color: '#344054',
                }}
              >
                <input
                  type="checkbox"
                  checked={localIsGlobalEntry}
                  onChange={(e) => setLocalIsGlobalEntry(e.target.checked)}
                  style={{ marginTop: 2 }}
                />
                <span>Accessible from anywhere</span>
              </label>

              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button onClick={() => setShowDescriptionModal(false)} style={cancelBtnStyle}>
                  Cancel
                </button>
                <button onClick={handleDescriptionSave} style={saveBtnStyle}>
                  Save
                </button>
              </div>
            </div>
          </div>
        )}

        <>
          <Handle type="target" position={Position.Top} id="TOP_LEFT" style={{ ...handleStyle, left: '25%', opacity: isHovered ? 1 : 0, background: colors.text }} />
          <Handle type="source" position={Position.Top} id="TOP_LEFT" style={{ ...handleStyle, left: '25%', opacity: isHovered ? 1 : 0, background: colors.text }} />
          <Handle type="target" position={Position.Top} id="TOP_CENTER" style={{ ...handleStyle, left: '50%', opacity: isHovered ? 1 : 0, background: colors.text }} />
          <Handle type="source" position={Position.Top} id="TOP_CENTER" style={{ ...handleStyle, left: '50%', opacity: isHovered ? 1 : 0, background: colors.text }} />
          <Handle type="target" position={Position.Top} id="TOP_RIGHT" style={{ ...handleStyle, left: '75%', opacity: isHovered ? 1 : 0, background: colors.text }} />
          <Handle type="source" position={Position.Top} id="TOP_RIGHT" style={{ ...handleStyle, left: '75%', opacity: isHovered ? 1 : 0, background: colors.text }} />

          <Handle type="target" position={Position.Right} id="RIGHT_TOP" style={{ ...handleStyle, top: '25%', opacity: isHovered ? 1 : 0, background: colors.text }} />
          <Handle type="source" position={Position.Right} id="RIGHT_TOP" style={{ ...handleStyle, top: '25%', opacity: isHovered ? 1 : 0, background: colors.text }} />
          <Handle type="target" position={Position.Right} id="RIGHT_CENTER" style={{ ...handleStyle, top: '50%', opacity: isHovered ? 1 : 0, background: colors.text }} />
          <Handle type="source" position={Position.Right} id="RIGHT_CENTER" style={{ ...handleStyle, top: '50%', opacity: isHovered ? 1 : 0, background: colors.text }} />
          <Handle type="target" position={Position.Right} id="RIGHT_BOTTOM" style={{ ...handleStyle, top: '75%', opacity: isHovered ? 1 : 0, background: colors.text }} />
          <Handle type="source" position={Position.Right} id="RIGHT_BOTTOM" style={{ ...handleStyle, top: '75%', opacity: isHovered ? 1 : 0, background: colors.text }} />

          <Handle type="target" position={Position.Bottom} id="BOTTOM_LEFT" style={{ ...handleStyle, left: '25%', opacity: isHovered ? 1 : 0, background: colors.text }} />
          <Handle type="source" position={Position.Bottom} id="BOTTOM_LEFT" style={{ ...handleStyle, left: '25%', opacity: isHovered ? 1 : 0, background: colors.text }} />
          <Handle type="target" position={Position.Bottom} id="BOTTOM_CENTER" style={{ ...handleStyle, left: '50%', opacity: isHovered ? 1 : 0, background: colors.text }} />
          <Handle type="source" position={Position.Bottom} id="BOTTOM_CENTER" style={{ ...handleStyle, left: '50%', opacity: isHovered ? 1 : 0, background: colors.text }} />
          <Handle type="target" position={Position.Bottom} id="BOTTOM_RIGHT" style={{ ...handleStyle, left: '75%', opacity: isHovered ? 1 : 0, background: colors.text }} />
          <Handle type="source" position={Position.Bottom} id="BOTTOM_RIGHT" style={{ ...handleStyle, left: '75%', opacity: isHovered ? 1 : 0, background: colors.text }} />

          <Handle type="target" position={Position.Left} id="LEFT_TOP" style={{ ...handleStyle, top: '25%', opacity: isHovered ? 1 : 0, background: colors.text }} />
          <Handle type="source" position={Position.Left} id="LEFT_TOP" style={{ ...handleStyle, top: '25%', opacity: isHovered ? 1 : 0, background: colors.text }} />
          <Handle type="target" position={Position.Left} id="LEFT_CENTER" style={{ ...handleStyle, top: '50%', opacity: isHovered ? 1 : 0, background: colors.text }} />
          <Handle type="source" position={Position.Left} id="LEFT_CENTER" style={{ ...handleStyle, top: '50%', opacity: isHovered ? 1 : 0, background: colors.text }} />
          <Handle type="target" position={Position.Left} id="LEFT_BOTTOM" style={{ ...handleStyle, top: '75%', opacity: isHovered ? 1 : 0, background: colors.text }} />
          <Handle type="source" position={Position.Left} id="LEFT_BOTTOM" style={{ ...handleStyle, top: '75%', opacity: isHovered ? 1 : 0, background: colors.text }} />
        </>
      </div>

      <div style={{ ...outsideToolbarStyle, opacity: isHovered || selected ? 1 : 0.35, pointerEvents: 'auto' }}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowDescriptionModal(true);
          }}
          style={iconNodeBtnStyle}
          title="Edit label, description, and access"
        >
          <PenLine size={14} />
        </button>
        {data.onDelete ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              data.onDelete?.();
            }}
            style={deleteNodeBtnStyle}
            title="Delete node"
          >
            <Trash2 size={14} />
          </button>
        ) : null}
      </div>
    </div>
  );
});

StatusNode.displayName = 'StatusNode';

export default StatusNode;

const wrapperStyle: CSSProperties = {
  position: 'relative',
  display: 'inline-block',
};

const outsideToolbarStyle: CSSProperties = {
  position: 'absolute',
  left: '100%',
  marginLeft: 8,
  top: 4,
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  zIndex: 2,
};

const nodeContainerStyle: CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  border: '2px solid #EAECF0',
  borderRadius: 8,
  minWidth: 200,
  maxWidth: 300,
  overflow: 'hidden',
};

const headerStyle: CSSProperties = {
  padding: '10px 12px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  borderBottom: '1px solid rgba(0,0,0,0.1)',
};

const bodyStyle: CSSProperties = {
  padding: '12px',
  minHeight: 60,
};

const deleteNodeBtnStyle: CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  padding: 6,
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#B42318',
  boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
};

const iconNodeBtnStyle: CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  padding: 6,
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#667085',
  boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
};

const textareaStyle: CSSProperties = {
  width: '100%',
  padding: '8px',
  border: '1px solid #EAECF0',
  borderRadius: 4,
  fontSize: 13,
  fontFamily: 'inherit',
  outline: 'none',
  resize: 'vertical',
};

const handleStyle: CSSProperties = {
  width: 10,
  height: 10,
  border: '2px solid #fff',
  borderRadius: '50%',
};

const modalOverlayStyle: CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'rgba(0, 0, 0, 0.5)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 10000,
};

const modalStyle: CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 8,
  padding: 20,
  width: '90%',
  maxWidth: 400,
  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.3)',
};

const modalHeaderStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: 16,
};

const closeModalBtnStyle: CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 2,
  color: '#667085',
  display: 'flex',
  alignItems: 'center',
};

const labelStyle: CSSProperties = {
  display: 'block',
  fontSize: 13,
  fontWeight: 500,
  marginBottom: 4,
  color: '#344054',
};

const inputStyle: CSSProperties = {
  width: '100%',
  padding: '8px 10px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  fontSize: 13,
  outline: 'none',
};

const cancelBtnStyle: CSSProperties = {
  padding: '8px 16px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  background: 'var(--ng-surface-panel, #fff)',
  color: '#344054',
  fontSize: 13,
  fontWeight: 500,
  cursor: 'pointer',
};

const saveBtnStyle: CSSProperties = {
  padding: '8px 16px',
  border: 'none',
  borderRadius: 6,
  background: '#111827',
  color: '#fff',
  fontSize: 13,
  fontWeight: 500,
  cursor: 'pointer',
};
