import { memo } from 'react';
import { Handle, Position } from 'reactflow';

const STATUS_COLORS = {
  gray: { background: '#F3F4F6', text: '#374151', border: 'rgba(55, 65, 81, 0.4)' },
  blue: { background: '#DBEAFE', text: '#1D4ED8', border: 'rgba(29, 78, 216, 0.4)' },
  red: { background: '#FEE2E2', text: '#B91C1C', border: 'rgba(185, 28, 28, 0.4)' },
  purple: { background: '#F3E8FF', text: '#7E22CE', border: 'rgba(126, 34, 206, 0.4)' },
  green: { background: '#DCFCE7', text: '#15803D', border: 'rgba(21, 128, 61, 0.4)' },
};

type ReadOnlyStatusNodeProps = {
  data: {
    status: any;
    label: string;
    description: string;
    colors: { background: string; text: string; border?: string };
    isCurrentStatus?: boolean;
  };
  selected: boolean;
};

const ReadOnlyStatusNode = memo(({ data, selected }: ReadOnlyStatusNodeProps) => {
  const colors = data.colors || STATUS_COLORS.gray;
  const truncatedDescription = data.description.length > 80
    ? data.description.substring(0, 80) + '...'
    : data.description;

  return (
    <div
      style={{
        ...nodeContainerStyle,
        borderColor: data.isCurrentStatus ? (colors.border ?? '#EAECF0') : '#EAECF0',
        boxShadow: data.isCurrentStatus ? `0 0 0 2px ${colors.background}` : '0 2px 4px rgba(0,0,0,0.1)',
      }}
    >
      {/* Header */}
      <div style={{ ...headerStyle, background: colors.background, color: colors.text }}>
        <div style={{ fontWeight: 600, fontSize: 14 }}>
          {data.status?.name || 'Unknown'}
          {data.label && <span style={{ marginLeft: 6, fontSize: 12, opacity: 0.8 }}>({data.label})</span>}
        </div>
      </div>

      {/* Description */}
      <div style={bodyStyle}>
        <div style={{ fontSize: 13, color: '#667085' }}>
          {truncatedDescription || 'No description'}
        </div>
      </div>

      {/* 12 Connection Ports - Hidden but functional for edge connections */}
      <>
        {/* Top ports - stacked source and target */}
        <Handle type="target" position={Position.Top} id="TOP_LEFT" style={{ ...handleStyle, left: '25%', opacity: 0, background: colors.text }} />
        <Handle type="source" position={Position.Top} id="TOP_LEFT" style={{ ...handleStyle, left: '25%', opacity: 0, background: colors.text }} />
        <Handle type="target" position={Position.Top} id="TOP_CENTER" style={{ ...handleStyle, left: '50%', opacity: 0, background: colors.text }} />
        <Handle type="source" position={Position.Top} id="TOP_CENTER" style={{ ...handleStyle, left: '50%', opacity: 0, background: colors.text }} />
        <Handle type="target" position={Position.Top} id="TOP_RIGHT" style={{ ...handleStyle, left: '75%', opacity: 0, background: colors.text }} />
        <Handle type="source" position={Position.Top} id="TOP_RIGHT" style={{ ...handleStyle, left: '75%', opacity: 0, background: colors.text }} />

        {/* Right ports - stacked source and target */}
        <Handle type="target" position={Position.Right} id="RIGHT_TOP" style={{ ...handleStyle, top: '25%', opacity: 0, background: colors.text }} />
        <Handle type="source" position={Position.Right} id="RIGHT_TOP" style={{ ...handleStyle, top: '25%', opacity: 0, background: colors.text }} />
        <Handle type="target" position={Position.Right} id="RIGHT_CENTER" style={{ ...handleStyle, top: '50%', opacity: 0, background: colors.text }} />
        <Handle type="source" position={Position.Right} id="RIGHT_CENTER" style={{ ...handleStyle, top: '50%', opacity: 0, background: colors.text }} />
        <Handle type="target" position={Position.Right} id="RIGHT_BOTTOM" style={{ ...handleStyle, top: '75%', opacity: 0, background: colors.text }} />
        <Handle type="source" position={Position.Right} id="RIGHT_BOTTOM" style={{ ...handleStyle, top: '75%', opacity: 0, background: colors.text }} />

        {/* Bottom ports - stacked source and target */}
        <Handle type="target" position={Position.Bottom} id="BOTTOM_LEFT" style={{ ...handleStyle, left: '25%', opacity: 0, background: colors.text }} />
        <Handle type="source" position={Position.Bottom} id="BOTTOM_LEFT" style={{ ...handleStyle, left: '25%', opacity: 0, background: colors.text }} />
        <Handle type="target" position={Position.Bottom} id="BOTTOM_CENTER" style={{ ...handleStyle, left: '50%', opacity: 0, background: colors.text }} />
        <Handle type="source" position={Position.Bottom} id="BOTTOM_CENTER" style={{ ...handleStyle, left: '50%', opacity: 0, background: colors.text }} />
        <Handle type="target" position={Position.Bottom} id="BOTTOM_RIGHT" style={{ ...handleStyle, left: '75%', opacity: 0, background: colors.text }} />
        <Handle type="source" position={Position.Bottom} id="BOTTOM_RIGHT" style={{ ...handleStyle, left: '75%', opacity: 0, background: colors.text }} />

        {/* Left ports - stacked source and target */}
        <Handle type="target" position={Position.Left} id="LEFT_TOP" style={{ ...handleStyle, top: '25%', opacity: 0, background: colors.text }} />
        <Handle type="source" position={Position.Left} id="LEFT_TOP" style={{ ...handleStyle, top: '25%', opacity: 0, background: colors.text }} />
        <Handle type="target" position={Position.Left} id="LEFT_CENTER" style={{ ...handleStyle, top: '50%', opacity: 0, background: colors.text }} />
        <Handle type="source" position={Position.Left} id="LEFT_CENTER" style={{ ...handleStyle, top: '50%', opacity: 0, background: colors.text }} />
        <Handle type="target" position={Position.Left} id="LEFT_BOTTOM" style={{ ...handleStyle, top: '75%', opacity: 0, background: colors.text }} />
        <Handle type="source" position={Position.Left} id="LEFT_BOTTOM" style={{ ...handleStyle, top: '75%', opacity: 0, background: colors.text }} />
      </>
    </div>
  );
});

ReadOnlyStatusNode.displayName = 'ReadOnlyStatusNode';

export default ReadOnlyStatusNode;

// Styles - exact same as StatusNode.tsx
const nodeContainerStyle: React.CSSProperties = {
  background: '#fff',
  border: '2px solid #EAECF0',
  borderRadius: 8,
  minWidth: 200,
  maxWidth: 300,
  overflow: 'hidden',
};

const headerStyle: React.CSSProperties = {
  padding: '10px 12px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  borderBottom: '1px solid rgba(0,0,0,0.1)',
};

const bodyStyle: React.CSSProperties = {
  padding: '12px',
  minHeight: 60,
};

const handleStyle: React.CSSProperties = {
  width: 10,
  height: 10,
  border: '2px solid #fff',
  borderRadius: '50%',
};