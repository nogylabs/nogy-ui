import { Node, Edge } from 'reactflow';
import { X, Trash2 } from 'lucide-react';

export interface EdgeEditModalProps {
  edge: Edge;
  edgeLabel: string;
  onEdgeLabelChange: (label: string) => void;
  onSave: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export function EdgeEditModal({
  edge,
  edgeLabel,
  onEdgeLabelChange,
  onSave,
  onDelete,
  onClose,
}: EdgeEditModalProps) {
  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={modalHeaderStyle}>
          <h3 style={{ fontSize: 18, fontWeight: 600 }}>Edit Transition</h3>
          <button onClick={onClose} style={closeBtnStyle}>
            <X size={20} />
          </button>
        </div>

        <div style={{ marginBottom: 16 }}>
          <label style={labelStyle}>Label (optional)</label>
          <input
            type="text"
            value={edgeLabel}
            onChange={(e) => onEdgeLabelChange(e.target.value)}
            placeholder="e.g., Approved, Rejected, etc."
            style={inputStyle}
            autoFocus
          />
          <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>
            Tip: Drag edge endpoints to change ports
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between' }}>
          <button onClick={onDelete} style={deleteEdgeBtnStyle}>
            <Trash2 size={16} />
            <span>Delete</span>
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={onClose} style={cancelBtnStyle}>
              Cancel
            </button>
            <button onClick={onSave} style={saveBtnStyle}>
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export interface DeleteNodeModalProps {
  node: Node;
  incomingEdges: Edge[];
  outgoingEdges: Edge[];
  allNodes: Node[];
  acknowledged: boolean;
  onAcknowledgedChange: (v: boolean) => void;
  onConfirm: () => void;
  onClose: () => void;
}

export function DeleteNodeModal({
  node,
  incomingEdges,
  outgoingEdges,
  allNodes,
  acknowledged,
  onAcknowledgedChange,
  onConfirm,
  onClose,
}: DeleteNodeModalProps) {
  const statusName = node.data?.status?.name || '';
  const nodeLabel = node.data?.label || '';
  const fullName = nodeLabel ? `${statusName} (${nodeLabel})` : statusName;
  const totalTransitions = incomingEdges.length + outgoingEdges.length;

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={modalHeaderStyle}>
          <h3 style={{ fontSize: 18, fontWeight: 600 }}>Delete Status Node</h3>
          <button onClick={onClose} style={closeBtnStyle}>
            <X size={20} />
          </button>
        </div>

        <p style={{ fontSize: 14, color: '#344054', marginBottom: 16 }}>
          Remove <strong>{fullName}</strong> from this draft? All transitions connected to this node will be removed.
        </p>

        {totalTransitions > 0 && (
          <div style={{ background: '#FEF3F2', padding: '12px', borderRadius: 6, marginBottom: 16 }}>
            <p style={{ fontSize: 13, color: '#B42318', marginBottom: 8, fontWeight: 500 }}>
              This will also delete {totalTransitions} transition{totalTransitions > 1 ? 's' : ''}:
            </p>

            {incomingEdges.length > 0 && (
              <div style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 500, color: '#B42318', marginBottom: 4 }}>
                  Incoming ({incomingEdges.length}):
                </div>
                <ul style={{ fontSize: 12, color: '#B42318', marginLeft: 20, marginTop: 4 }}>
                  {incomingEdges.map((edge) => {
                    const sourceNode = allNodes.find((n) => n.id === edge.source);
                    const sourceName = sourceNode?.data?.status?.name || 'Start';
                    const sourceLabel = sourceNode?.data?.label || '';
                    const fullSourceName = sourceLabel ? `${sourceName} (${sourceLabel})` : sourceName;
                    return (
                      <li key={edge.id}>
                        {fullSourceName} → {fullName}
                        {edge.label && <span style={{ opacity: 0.8 }}> [{edge.label}]</span>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {outgoingEdges.length > 0 && (
              <div>
                <div style={{ fontSize: 12, fontWeight: 500, color: '#B42318', marginBottom: 4 }}>
                  Outgoing ({outgoingEdges.length}):
                </div>
                <ul style={{ fontSize: 12, color: '#B42318', marginLeft: 20, marginTop: 4 }}>
                  {outgoingEdges.map((edge) => {
                    const targetNode = allNodes.find((n) => n.id === edge.target);
                    const targetName = targetNode?.data?.status?.name || 'Unknown';
                    const targetLabel = targetNode?.data?.label || '';
                    const fullTargetName = targetLabel ? `${targetName} (${targetLabel})` : targetName;
                    return (
                      <li key={edge.id}>
                        {fullName} → {fullTargetName}
                        {edge.label && <span style={{ opacity: 0.8 }}> [{edge.label}]</span>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        )}

        <label
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
            fontSize: 14,
            color: '#344054',
            marginBottom: 16,
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(e) => onAcknowledgedChange(e.target.checked)}
            style={{ marginTop: 2 }}
          />
          <span>I understand this node and its connected transitions will be removed from the draft.</span>
        </label>

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={cancelBtnStyle}>
            Cancel
          </button>
          <button
            onClick={onConfirm}
            style={{
              ...saveBtnStyle,
              background: '#B42318',
              opacity: acknowledged ? 1 : 0.5,
              cursor: acknowledged ? 'pointer' : 'not-allowed',
            }}
            disabled={!acknowledged}
          >
            Delete node
          </button>
        </div>
      </div>
    </div>
  );
}

export interface UnsavedWarningModalProps {
  onStay: () => void;
  onLeave: () => void;
}

export function UnsavedWarningModal({ onStay, onLeave }: UnsavedWarningModalProps) {
  return (
    <div style={overlayStyle} onClick={onStay}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={modalHeaderStyle}>
          <h3 style={{ fontSize: 18, fontWeight: 600 }}>Unsaved Changes</h3>
          <button onClick={onStay} style={closeBtnStyle}>
            <X size={20} />
          </button>
        </div>
        <p style={{ marginBottom: 20, color: '#344054' }}>
          Are you sure you want to leave without saving your draft?
        </p>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button onClick={onStay} style={secondaryBtnStyle}>
            No
          </button>
          <button onClick={onLeave} style={publishBtnStyle}>
            Yes
          </button>
        </div>
      </div>
    </div>
  );
}

export interface ValidationModalProps {
  errors: string[];
  onClose: () => void;
}

export function ValidationModal({ errors, onClose }: ValidationModalProps) {
  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={modalHeaderStyle}>
          <h3 style={{ fontSize: 18, fontWeight: 600, color: '#B42318' }}>
            Publish Validation Failed
          </h3>
          <button onClick={onClose} style={closeBtnStyle}>
            <X size={20} />
          </button>
        </div>
        <p style={{ marginBottom: 16, color: '#344054' }}>
          ⚠️ Cannot publish this flow due to the following issues:
        </p>
        <ul style={{ marginBottom: 20, paddingLeft: 20, color: '#344054' }}>
          {errors.map((error, idx) => (
            <li key={idx} style={{ marginBottom: 8 }}>{error}</li>
          ))}
        </ul>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={secondaryBtnStyle}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export interface PublishSuccessModalProps {
  onClose: () => void;
  onOk: () => void;
}

export function PublishSuccessModal({ onClose, onOk }: PublishSuccessModalProps) {
  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={modalHeaderStyle}>
          <h3 style={{ fontSize: 18, fontWeight: 600, color: '#10B981' }}>
            🎉 Congratulations!
          </h3>
          <button onClick={onClose} style={closeBtnStyle}>
            <X size={20} />
          </button>
        </div>
        <p style={{ marginBottom: 20, color: '#344054' }}>
          Your changes have been published! You can now use this workflow in your schemes.
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button onClick={onOk} style={publishBtnStyle}>
            OK
          </button>
        </div>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0, 0, 0, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 3000 };
const modalStyle: React.CSSProperties = { background: 'var(--ng-surface-panel, #fff)', borderRadius: 12, padding: 24, width: '90%', maxWidth: 500, boxShadow: '0 10px 25px rgba(0, 0, 0, 0.2)' };
const modalHeaderStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 };
const closeBtnStyle: React.CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#667085' };
const labelStyle: React.CSSProperties = { display: 'block', fontSize: 14, fontWeight: 500, marginBottom: 6, color: '#344054' };
const inputStyle: React.CSSProperties = { width: '100%', padding: '10px 12px', border: '1px solid #EAECF0', borderRadius: 8, fontSize: 14, outline: 'none' };
const cancelBtnStyle: React.CSSProperties = { padding: '10px 20px', border: '1px solid #EAECF0', borderRadius: 8, background: 'var(--ng-surface-panel, #fff)', color: '#344054', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const saveBtnStyle: React.CSSProperties = { padding: '10px 20px', border: 'none', borderRadius: 8, background: '#111827', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const deleteEdgeBtnStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 6, padding: '10px 20px', border: 'none', borderRadius: 8, background: '#B42318', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const publishBtnStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', border: 'none', borderRadius: 6, background: '#10B981', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const secondaryBtnStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', border: '1px solid #EAECF0', borderRadius: 6, background: 'var(--ng-surface-panel, #fff)', color: '#344054', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
