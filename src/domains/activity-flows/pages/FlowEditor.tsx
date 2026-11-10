import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import ReactFlow, {
  Node,
  Edge,
  Connection,
  useNodesState,
  useEdgesState,
  Background,
  Controls,
  MiniMap,
  ConnectionMode,
  Panel,
  ReactFlowProvider,
  useReactFlow,
  MarkerType,
} from 'reactflow';
import 'reactflow/dist/style.css';
import StatusNode from '../components/FlowNodes/StatusNode';
import StartNode from '../components/FlowNodes/StartNode';
import FlowToolbar from '../components/FlowToolbar';
import FlowPalette from '../components/FlowPalette';
import { showNotice } from '../../../shared/components/notice';
import {
  EdgeEditModal,
  DeleteNodeModal,
  UnsavedWarningModal,
  ValidationModal,
  PublishSuccessModal,
} from '../components/FlowEditorModals';

const nodeTypes = {
  statusNode: StatusNode,
  startNode: StartNode,
};

const defaultEdgeOptions = {
  animated: true,
  style: { stroke: '#667085', strokeWidth: 2 },
  markerEnd: {
    type: MarkerType.ArrowClosed,
    color: '#667085',
  },
};

type ActivityStatus = {
  id: string;
  key: string;
  name: string;
  category: 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'WAITING' | 'DONE';
  color?: string;
  defaultDescription: string;
};

type ActivityFlow = {
  id: string;
  name: string;
  description?: string;
  latestPublishedVersionNumber: number;
  latestPublishedVersionId: string | null;
  currentDraftVersionId: string | null;
  definitionJson?: any;
  nodes?: any[];
  transitions?: any[];
};

const STATUS_COLORS = {
  gray: { background: '#F3F4F6', text: '#374151', border: 'rgba(55, 65, 81, 0.4)' },
  blue: { background: '#DBEAFE', text: '#1D4ED8', border: 'rgba(29, 78, 216, 0.4)' },
  red: { background: '#FEE2E2', text: '#B91C1C', border: 'rgba(185, 28, 28, 0.4)' },
  purple: { background: '#F3E8FF', text: '#7E22CE', border: 'rgba(126, 34, 206, 0.4)' },
  green: { background: '#DCFCE7', text: '#15803D', border: 'rgba(21, 128, 61, 0.4)' },
};

function FlowEditorInner() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const reactFlowInstance = useReactFlow();

  const [flow, setFlow] = useState<ActivityFlow | null>(null);
  const [statuses, setStatuses] = useState<ActivityStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [nodes, setNodes, onNodesChangeBase] = useNodesState([]);
  const [edges, setEdges, onEdgesChangeBase] = useEdgesState([]);

  /** Latest graph for handlers wired during async `fetchFlow` (avoids stale `nodes`/`edges` closure). */
  const nodesRef = useRef(nodes);
  const edgesRef = useRef(edges);
  nodesRef.current = nodes;
  edgesRef.current = edges;

  const onNodesChange = useCallback((changes: any) => {
    onNodesChangeBase(changes);
    const hasRealChange = changes.some((c: any) => c.type === 'position' || c.type === 'remove');
    if (hasRealChange) setHasUnsavedChanges(true);
  }, [onNodesChangeBase]);

  const onEdgesChange = useCallback((changes: any) => {
    onEdgesChangeBase(changes);
    const hasRealChange = changes.some((c: any) => c.type === 'remove');
    if (hasRealChange) setHasUnsavedChanges(true);
  }, [onEdgesChangeBase]);

  const [searchQuery, setSearchQuery] = useState('');
  const [showPalette, setShowPalette] = useState(true);

  const [editingEdge, setEditingEdge] = useState<Edge | null>(null);
  const [edgeLabel, setEdgeLabel] = useState('');
  const [deleteNodeModal, setDeleteNodeModal] = useState<{
    node: Node;
    incomingEdges: Edge[];
    outgoingEdges: Edge[];
  } | null>(null);
  const [deleteNodeAcknowledged, setDeleteNodeAcknowledged] = useState(false);
  const [unsavedWarningModal, setUnsavedWarningModal] = useState(false);
  const [validationModal, setValidationModal] = useState<string[] | null>(null);
  const [publishSuccessModal, setPublishSuccessModal] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [tempName, setTempName] = useState('');

  useEffect(() => {
    fetchFlow();
    fetchStatuses();
  }, [id]);

  const fetchFlow = async () => {
    if (!id) return;

    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch(`${base}/api/workspace-settings/activity-flows/${id}`, {
        credentials: 'include',
        headers,
      });

      if (!response.ok) throw new Error('Failed to fetch flow');
      const data = await response.json();
      setFlow(data);

      if (data.nodes) {
        const reactFlowNodes: Node[] = data.nodes.map((node: any) => {
          const nodeId = node.id;
          const baseData = {
            status: node.status,
            label: node.label || '',
            description: node.description,
            isInitial: node.isInitial,
            isGlobalEntry: node.statusId ? Boolean(node.isGlobalEntry) : false,
            onDelete: () => handleDeleteNode(nodeId),
            onDescriptionChange: (desc: string) => {
              setNodes((nds) =>
                nds.map((n) =>
                  n.id === node.id ? { ...n, data: { ...n.data, description: desc } } : n
                )
              );
              setHasUnsavedChanges(true);
            },
            onLabelChange: (label: string) => {
              setNodes((nds) =>
                nds.map((n) => (n.id === node.id ? { ...n, data: { ...n.data, label } } : n))
              );
              setHasUnsavedChanges(true);
            },
            onIsGlobalEntryChange: (v: boolean) => {
              setNodes((nds) =>
                nds.map((n) =>
                  n.id === nodeId ? { ...n, data: { ...n.data, isGlobalEntry: v } } : n
                )
              );
              setHasUnsavedChanges(true);
            },
          };
          return {
            id: nodeId,
            type: node.statusId ? 'statusNode' : 'startNode',
            position: { x: node.posX, y: node.posY },
            data: baseData,
          };
        });
        setNodes(reactFlowNodes);
      }

      if (data.transitions) {
        const reactFlowEdges: Edge[] = data.transitions.map((trans: any) => ({
          id: trans.id,
          source: trans.fromNodeId,
          target: trans.toNodeId,
          sourceHandle: trans.fromPort,
          targetHandle: trans.toPort,
          label: trans.label || '',
          animated: true,
          style: { stroke: '#667085', strokeWidth: 2 },
          markerEnd: { type: MarkerType.ArrowClosed, color: '#667085' },
        }));
        setEdges(reactFlowEdges);
      }
    } catch (error) {
      console.error('Failed to fetch flow:', error);
      showNotice({ variant: 'warning', message: 'Failed to load flow' });
      navigate('/settings/activity-flows');
    } finally {
      setLoading(false);
    }
  };

  const fetchStatuses = async () => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch(`${base}/api/workspace-settings/activity-statuses`, {
        credentials: 'include',
        headers,
      });

      if (!response.ok) throw new Error('Failed to fetch statuses');
      const data = await response.json();
      setStatuses(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch statuses:', error);
    }
  };

  const handleConnect = useCallback(
    (connection: Connection) => {
      const newEdge = {
        ...connection,
        id: `edge-${Date.now()}`,
        animated: true,
        style: { stroke: '#667085', strokeWidth: 2 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#667085' },
      };
      setEdges((eds) => [...eds, newEdge as Edge]);
      setHasUnsavedChanges(true);
    },
    [nodes, edges, setEdges]
  );

  const handleEdgeUpdate = useCallback(
    (oldEdge: Edge, newConnection: Connection) => {
      setEdges((els) => {
        const filtered = els.filter((e) => e.id !== oldEdge.id);
        const newEdge = {
          ...newConnection,
          id: oldEdge.id,
          label: oldEdge.label,
          animated: true,
          style: { stroke: '#667085', strokeWidth: 2 },
          markerEnd: { type: MarkerType.ArrowClosed, color: '#667085' },
        };
        return [...filtered, newEdge as Edge];
      });
      setHasUnsavedChanges(true);
    },
    [setEdges]
  );

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const statusId = event.dataTransfer.getData('application/reactflow');
      if (!statusId) return;

      const status = statuses.find(s => s.id === statusId);
      if (!status) return;

      const existingNodesWithStatus = nodes.filter((n: Node) => n.data?.status?.id === statusId);
      let autoLabel = '';
      if (existingNodesWithStatus.length > 0) {
        const nextLetter = String.fromCharCode(65 + existingNodesWithStatus.length);
        autoLabel = nextLetter;

        if (existingNodesWithStatus.length === 1 && !existingNodesWithStatus[0].data.label) {
          setNodes((nds) =>
            nds.map((n) => {
              if (n.id === existingNodesWithStatus[0].id) {
                return { ...n, data: { ...n.data, label: 'A' } };
              }
              return n;
            })
          );
          setHasUnsavedChanges(true);
        }
      }

      const position = reactFlowInstance.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      const nodeId = `node-${Date.now()}`;
      const newNode: Node = {
        id: nodeId,
        type: 'statusNode',
        position,
        data: {
          status,
          label: autoLabel,
          description: status.defaultDescription,
          isInitial: false,
          isGlobalEntry: true,
          onDelete: () => handleDeleteNode(nodeId),
          onDescriptionChange: (desc: string) => {
            setNodes((nds) =>
              nds.map((n) =>
                n.id === nodeId ? { ...n, data: { ...n.data, description: desc } } : n
              )
            );
            setHasUnsavedChanges(true);
          },
          onLabelChange: (label: string) => {
            setNodes((nds) =>
              nds.map((n) => (n.id === nodeId ? { ...n, data: { ...n.data, label } } : n))
            );
            setHasUnsavedChanges(true);
          },
          onIsGlobalEntryChange: (v: boolean) => {
            setNodes((nds) =>
              nds.map((n) =>
                n.id === nodeId ? { ...n, data: { ...n.data, isGlobalEntry: v } } : n
              )
            );
            setHasUnsavedChanges(true);
          },
        },
      };

      setNodes((nds) => nds.concat(newNode));
      setHasUnsavedChanges(true);
    },
    [reactFlowInstance, statuses, nodes, setNodes]
  );

  const handleSaveDraft = async () => {
    if (!flow) return;

    setSaving(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const backendNodes = nodes.map((node) => ({
        id: node.id,
        statusId: node.data?.status?.id || null,
        isInitial: node.data?.isInitial || false,
        isGlobalEntry: node.data?.isInitial ? false : Boolean(node.data?.isGlobalEntry),
        label: node.data?.label || '',
        description: node.data?.description || '',
        posX: Math.round(node.position.x),
        posY: Math.round(node.position.y),
      }));

      const backendTransitions = edges.map((edge) => ({
        id: edge.id,
        fromNodeId: edge.source,
        toNodeId: edge.target,
        fromPort: edge.sourceHandle || 'RIGHT_CENTER',
        toPort: edge.targetHandle || 'LEFT_CENTER',
        label: edge.label || '',
        style: 'SOLID',
      }));

      await fetch(`${base}/api/workspace-settings/activity-flows/${flow.id}`, {
        method: 'PATCH',
        headers,
        credentials: 'include',
        body: JSON.stringify({
          name: tempName || flow.name,
          description: flow.description,
          nodes: backendNodes,
          transitions: backendTransitions,
        }),
      });

      setHasUnsavedChanges(false);
      setFlow({ ...flow, name: tempName || flow.name });
      setEditingName(false);
    } catch (error) {
      console.error('Save draft failed:', error);
      showNotice({ variant: 'warning', message: 'Failed to save draft. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const validatePublish = (): string[] => {
    const errors: string[] = [];
    const startNode = nodes.find((n) => n.type === 'startNode');
    if (startNode) {
      const startOutgoing = edges.filter((e) => e.source === startNode.id);
      if (startOutgoing.length === 0) {
        errors.push('Start node has no outgoing transitions');
      }
    }
    const nonStartNodes = nodes.filter((n) => n.type !== 'startNode');
    for (const node of nonStartNodes) {
      const incoming = edges.filter((e) => e.target === node.id);
      if (incoming.length === 0 && !node.data?.isGlobalEntry) {
        const statusName = node.data?.status?.name || 'Unknown';
        errors.push(`Status "${statusName}" has no incoming transitions`);
      }
    }
    return errors;
  };

  const handlePublish = async () => {
    if (!flow) return;

    const validationErrors = validatePublish();
    if (validationErrors.length > 0) {
      setValidationModal(validationErrors);
      return;
    }

    setSaving(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch(`${base}/api/workspace-settings/activity-flows/${flow.id}/publish`, {
        method: 'POST',
        headers,
        credentials: 'include',
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        showNotice({ variant: 'warning', message: data?.message || 'Failed to publish flow' });
        setSaving(false);
        return;
      }

      setPublishSuccessModal(true);
      setHasUnsavedChanges(false);
      fetchFlow();
    } catch (error) {
      console.error('Publish error:', error);
      showNotice({ variant: 'warning', message: 'Network error. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const handleEdgeClick = (_event: React.MouseEvent, edge: Edge) => {
    setEditingEdge(edge);
    setEdgeLabel(edge.label as string || '');
  };

  const handleEdgeLabelSave = () => {
    if (!editingEdge) return;
    setEdges((eds) =>
      eds.map((e) => (e.id === editingEdge.id ? { ...e, label: edgeLabel } : e))
    );
    setEditingEdge(null);
    setHasUnsavedChanges(true);
  };

  const handleDeleteEdge = () => {
    if (!editingEdge) return;
    setEdges((eds) => eds.filter((e) => e.id !== editingEdge.id));
    setEditingEdge(null);
    setHasUnsavedChanges(true);
  };

  const handleDeleteNode = useCallback((nodeId: string) => {
    const node = nodesRef.current.find((n) => n.id === nodeId);
    if (!node) return;
    if (node.type === 'startNode') {
      showNotice({ variant: 'warning', message: 'Cannot delete the Start node' });
      return;
    }
    const incomingEdges = edgesRef.current.filter((e) => e.target === nodeId);
    const outgoingEdges = edgesRef.current.filter((e) => e.source === nodeId);
    setDeleteNodeModal({ node, incomingEdges, outgoingEdges });
    setDeleteNodeAcknowledged(false);
  }, []);

  const confirmDeleteNode = async () => {
    if (!deleteNodeModal || !deleteNodeAcknowledged) return;

    const nodeId = deleteNodeModal.node.id;
    setNodes((nds) => nds.filter((n) => n.id !== nodeId));
    setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
    setDeleteNodeModal(null);
    setDeleteNodeAcknowledged(false);
    setHasUnsavedChanges(true);
  };

  if (loading) return <div style={{ padding: 20 }}>Loading flow editor...</div>;
  if (!flow) return <div style={{ padding: 20 }}>Flow not found</div>;

  return (
    <div style={{ display: 'flex', height: '100%', minHeight: 0, background: 'var(--ng-surface-panel, #fff)' }}>
      {showPalette && (
        <FlowPalette
          statuses={statuses}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />
      )}

      <div style={{ flex: 1, position: 'relative' }}>
        <FlowToolbar
          flow={flow}
          hasUnsavedChanges={hasUnsavedChanges}
          saving={saving}
          editingName={editingName}
          tempName={tempName}
          showPalette={showPalette}
          onBack={() => {
            if (hasUnsavedChanges) {
              setUnsavedWarningModal(true);
            } else {
              navigate('/settings/activity-flows');
            }
          }}
          onSaveDraft={handleSaveDraft}
          onPublish={handlePublish}
          onTogglePalette={() => setShowPalette(!showPalette)}
          onEditNameStart={() => {
            setTempName(flow.name);
            setEditingName(true);
          }}
          onTempNameChange={setTempName}
          onEditNameBlur={() => {
            if (tempName.trim() && tempName !== flow.name) {
              setHasUnsavedChanges(true);
            } else {
              setTempName(flow.name);
              setEditingName(false);
            }
          }}
          onEditNameKeyDown={(e) => {
            if (e.key === 'Enter') {
              if (tempName.trim() && tempName !== flow.name) {
                setHasUnsavedChanges(true);
                setEditingName(false);
              }
            } else if (e.key === 'Escape') {
              setTempName(flow.name);
              setEditingName(false);
            }
          }}
        />

        <div
          style={{ height: 'calc(100% - 60px)' }}
          onDrop={onDrop}
          onDragOver={onDragOver}
        >
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={handleConnect}
            onEdgeClick={handleEdgeClick}
            onReconnect={handleEdgeUpdate}
            nodeTypes={nodeTypes}
            defaultEdgeOptions={defaultEdgeOptions}
            connectionMode={ConnectionMode.Loose}
            fitView
            snapToGrid
            snapGrid={[15, 15]}
          >
            <Background />
            <Controls />
            <MiniMap nodeColor={(node) => {
              if (node.type === 'startNode') return '#111827';
              const colorKey = node.data?.status?.color || 'gray';
              const colors = STATUS_COLORS[colorKey as keyof typeof STATUS_COLORS] || STATUS_COLORS.gray;
              return colors.background;
            }} />
            <Panel position="top-right">
              <div style={infoPanelStyle}>
                <div style={{ fontSize: 12, color: '#667085' }}>
                  💡 Drag statuses from palette to canvas • Connect nodes via ports (hover to see)
                </div>
              </div>
            </Panel>
          </ReactFlow>
        </div>
      </div>

      {editingEdge && (
        <EdgeEditModal
          edge={editingEdge}
          edgeLabel={edgeLabel}
          onEdgeLabelChange={setEdgeLabel}
          onSave={handleEdgeLabelSave}
          onDelete={handleDeleteEdge}
          onClose={() => setEditingEdge(null)}
        />
      )}

      {deleteNodeModal && (
        <DeleteNodeModal
          node={deleteNodeModal.node}
          incomingEdges={deleteNodeModal.incomingEdges}
          outgoingEdges={deleteNodeModal.outgoingEdges}
          allNodes={nodes}
          acknowledged={deleteNodeAcknowledged}
          onAcknowledgedChange={setDeleteNodeAcknowledged}
          onConfirm={confirmDeleteNode}
          onClose={() => {
            setDeleteNodeModal(null);
            setDeleteNodeAcknowledged(false);
          }}
        />
      )}

      {unsavedWarningModal && (
        <UnsavedWarningModal
          onStay={() => setUnsavedWarningModal(false)}
          onLeave={() => {
            setUnsavedWarningModal(false);
            setHasUnsavedChanges(false);
            navigate('/settings/activity-flows');
          }}
        />
      )}

      {validationModal && (
        <ValidationModal
          errors={validationModal}
          onClose={() => setValidationModal(null)}
        />
      )}

      {publishSuccessModal && (
        <PublishSuccessModal
          onClose={() => setPublishSuccessModal(false)}
          onOk={() => {
            setPublishSuccessModal(false);
            navigate('/settings/activity-flows');
          }}
        />
      )}
    </div>
  );
}

export default function FlowEditor() {
  return (
    <ReactFlowProvider>
      <FlowEditorInner />
    </ReactFlowProvider>
  );
}

const infoPanelStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  padding: '8px 12px',
  fontSize: 12,
  boxShadow: '0 2px 4px rgba(0,0,0,0.05)',
};
