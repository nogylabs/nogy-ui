import { useWorkspaceHref } from '../routing/workspace-route';
import { Link } from 'react-router-dom';
import { Archive } from 'lucide-react';

type Props = {
  workspaceId: string;
  elementLabel?: string;
};

/** Read-only callout when viewing an archived workspace element (NG-715-P5). */
export default function ArchivedElementBanner({ workspaceId, elementLabel = 'This item' }: Props) {
  const workspacePath = useWorkspaceHref(workspaceId);
  return (
    <div style={bannerStyle}>
      <Archive size={16} style={{ flexShrink: 0, color: '#B54708' }} />
      <span>
        <strong>{elementLabel} has been archived.</strong> It is read-only here.{' '}
        <Link to={`${workspacePath}/archive`} style={linkStyle}>
          Open workspace Archive
        </Link>{' '}
        to restore or permanently delete.
      </span>
    </div>
  );
}

const bannerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: 10,
  padding: '12px 16px',
  marginBottom: 16,
  background: '#FFFAEB',
  border: '1px solid #FEC84B',
  borderRadius: 8,
  fontSize: 13,
  color: '#7A2E0E',
  lineHeight: 1.5,
};

const linkStyle: React.CSSProperties = {
  color: '#B54708',
  fontWeight: 600,
  textDecoration: 'underline',
};
