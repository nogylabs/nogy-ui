import { useEffect, useState } from 'react';
import { X, Globe } from 'lucide-react';
import ReactFlow, { Background, Controls, Node as FlowNode, Edge as FlowEdge, MarkerType } from 'reactflow';
import 'reactflow/dist/style.css';

type FlowPreviewModalProps = {
  flowId: string;
  onClose: () => void;
};

export default function FlowPreviewModal({ flowId, onClose }: FlowPreviewModalProps) {
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
  const [flow, setFlow] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [nodes, setNodes] = useState<FlowNode[]>([]);
  const [edges, setEdges] = useState<FlowEdge[]>([]);

  useEffect(() => {
    fetchFlow();
  }, [flowId]);

  const fetchFlow = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/activity-flows/${flowId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch flow');
      const data = await response.json();
      setFlow(data);

      if (data.nodes) {
        const flowNodes: FlowNode[] = data.nodes.map((node: any) => ({
          id: node.id,
          type: node.statusId ? 'default' : 'input',
          position: { x: node.posX, y: node.posY },
          data: { 
            label: node.statusId ? 
              `${node.status?.name || 'Unknown'}${node.label ? ` (${node.label})` : ''}` : 
              'START' 
          },
          style: {
            background: node.statusId ? '#fff' : '#000',
            color: node.statusId ? '#000' : '#fff',
            border: '2px solid #EAECF0',
            borderRadius: node.statusId ? 8 : '50%',
            padding: 10,
            fontSize: 12,
          },
        }));
        setNodes(flowNodes);
      }

      if (data.transitions) {
        const flowEdges: FlowEdge[] = data.transitions.map((trans: any) => ({
          id: trans.id,
          source: trans.fromNodeId,
          target: trans.toNodeId,
          label: trans.label || '',
          style: { stroke: '#667085', strokeWidth: 2 },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: '#667085',
          },
        }));
        setEdges(flowEdges);
      }
    } catch (error) {
      console.error('Failed to fetch flow:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={modalHeaderStyle}>
          <h3 style={{ fontSize: 18, fontWeight: 600 }}>
            {loading ? 'Loading...' : `${flow?.name} v${flow?.versionNumber ?? flow?.version ?? '?'}`}
          </h3>
          <button onClick={onClose} style={closeBtnStyle}>
            <X size={20} />
          </button>
        </div>

        {loading ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#667085' }}>
            Loading flow...
          </div>
        ) : (
          <>
            <div style={{ padding: '16px 24px', borderBottom: '1px solid #EAECF0' }}>
              <div style={{ 
                display: 'flex',
                gap: 24,
                fontSize: 13,
                color: '#667085',
              }}>
                <div><strong>Nodes:</strong> {flow?.nodes?.length || 0}</div>
                <div><strong>Transitions:</strong> {flow?.transitions?.length || 0}</div>
                <div><strong>Status:</strong> <span style={{ 
                  color: flow?.isDraft ? '#F59E0B' : '#10B981',
                  fontWeight: 500,
                }}>{flow?.isDraft ? 'Draft' : 'Published'}</span></div>
              </div>
            </div>
            
            <div style={{ height: 500, background: '#F9FAFB' }}>
              <ReactFlow
                nodes={nodes}
                edges={edges}
                fitView
                attributionPosition="bottom-left"
                nodesDraggable={false}
                nodesConnectable={false}
                elementsSelectable={false}
                panOnDrag={true}
                zoomOnScroll={true}
                zoomOnPinch={true}
              >
                <Background />
                <Controls showInteractive={false} />
              </ReactFlow>
            </div>
          </>
        )}

        <div style={{ padding: '12px 24px', borderTop: '1px solid #EAECF0' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              marginBottom: 12,
              fontSize: 13,
              color: '#667085',
            }}
          >
            <Globe size={18} style={{ color: '#667085', flexShrink: 0, marginTop: 2 }} aria-hidden />
            <div>
              <div style={{ fontWeight: 600, color: '#344054' }}>Accessible from anywhere</div>
              <div style={{ marginTop: 4 }}>
                Statuses with this icon can be entered directly from any other status in this workflow.
              </div>
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <button onClick={onClose} style={cancelBtnStyle}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0, 0, 0, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 };
const modalStyle: React.CSSProperties = { background: 'var(--ng-surface-panel, #fff)', borderRadius: 12, width: '90%', maxWidth: 900, maxHeight: '85vh', overflow: 'auto', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)' };
const modalHeaderStyle: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 24, borderBottom: '1px solid #EAECF0' };
const closeBtnStyle: React.CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#667085', display: 'flex', alignItems: 'center' };
const cancelBtnStyle: React.CSSProperties = { padding: '8px 16px', border: '1px solid #EAECF0', borderRadius: 6, background: 'var(--ng-surface-panel, #fff)', color: '#344054', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
