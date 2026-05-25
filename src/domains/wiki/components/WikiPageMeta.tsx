import { Clock, Hash, User } from 'lucide-react';
import type { WikiPage } from '../api/wiki-api';

/** Tags row UI-only until NG-515 — pass empty tags for now. */
type Props = {
  page: WikiPage;
  tags?: string[];
};

function formatRelative(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 172800) return 'Yesterday';
  return new Date(iso).toLocaleDateString();
}

export default function WikiPageMeta({ page, tags = [] }: Props) {
  const author = page.updatedBy.fullName || page.updatedBy.email;

  return (
    <div className="wiki-page-meta">
      <span>
        <User size={12} />
        {author}
      </span>
      <span>
        <Clock size={12} />
        {formatRelative(page.updatedAt)}
      </span>
      {tags.length > 0 && (
        <span>
          <Hash size={12} />
          {tags.map((tag) => (
            <span key={tag} className="wiki-tag-badge">
              {tag}
            </span>
          ))}
        </span>
      )}
    </div>
  );
}
