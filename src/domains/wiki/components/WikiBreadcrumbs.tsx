import { ChevronRight } from 'lucide-react';
import type { WikiBreadcrumb } from '../utils/wiki-tree';

type Props = {
  crumbs: WikiBreadcrumb[];
  onNavigate: (pageId: string) => void;
};

export default function WikiBreadcrumbs({ crumbs, onNavigate }: Props) {
  if (crumbs.length === 0) return null;

  return (
    <nav className="wiki-breadcrumbs" aria-label="Breadcrumb">
      {crumbs.map((crumb, i) => (
        <span key={crumb.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
          {i > 0 && <ChevronRight size={12} style={{ flexShrink: 0, opacity: 0.5 }} />}
          <button
            type="button"
            className={`wiki-breadcrumb-btn${i === crumbs.length - 1 ? ' is-current' : ''}`}
            onClick={() => onNavigate(crumb.id)}
          >
            {crumb.title}
          </button>
        </span>
      ))}
    </nav>
  );
}
