import type { WikiEditLeaseDto } from '../api/wiki-api';

type Props = {
  lease: WikiEditLeaseDto;
  onRequestControl: () => void;
  onViewPublished: () => void;
  requesting?: boolean;
};

export default function WikiEditOwnershipBanner({
  lease,
  onRequestControl,
  onViewPublished,
  requesting,
}: Props) {
  const name = lease.holderName?.trim() || 'Someone';
  return (
    <div className="wiki-conflict-banner wiki-ownership-banner" role="status">
      <span>
        <strong>{name}</strong> is editing this page. You can view the published version or request
        editing control.
      </span>
      <button type="button" className="wiki-btn wiki-btn-sm wiki-btn-ghost" onClick={onViewPublished}>
        View published
      </button>
      <button
        type="button"
        className="wiki-btn wiki-btn-sm wiki-btn-primary"
        onClick={onRequestControl}
        disabled={requesting || Boolean(lease.pendingHandoff)}
      >
        {lease.pendingHandoff ? 'Request pending…' : requesting ? 'Requesting…' : 'Request control'}
      </button>
    </div>
  );
}
