import { FileCode, Presentation } from 'lucide-react';
import LucideGlyph from '../../../shared/components/LucideGlyph';
import type { RelationshipEndpointType } from '../api/relationships-api';

type Props = {
  type: RelationshipEndpointType;
  activityTypeIcon?: string | null;
  activityTypeColor?: string | null;
  size?: number;
};

const iconWrapStyle: React.CSSProperties = {
  width: 28,
  height: 28,
  borderRadius: 8,
  border: '1px solid #EAECF0',
  background: '#F9FAFB',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

/** Icon tile for relationship rows — activity type glyph, wiki FileCode, whiteboard Presentation. */
export default function RelationshipEntityIcon({
  type,
  activityTypeIcon,
  activityTypeColor,
  size = 15,
}: Props) {
  return (
    <span style={iconWrapStyle}>
      {type === 'ACTIVITY' ? (
        <LucideGlyph name={activityTypeIcon} size={size} color={activityTypeColor || '#667085'} />
      ) : type === 'WIKI_PAGE' ? (
        <FileCode size={size} color="#667085" />
      ) : (
        <Presentation size={size} color="#667085" />
      )}
    </span>
  );
}
