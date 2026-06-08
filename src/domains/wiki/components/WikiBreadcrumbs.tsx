import { ChevronRight, PenLine } from 'lucide-react';
import type { WikiBreadcrumb } from '../utils/wiki-tree';

type Props = {
  crumbs: WikiBreadcrumb[];
  onNavigate: (pageId: string) => void;
  /** Current page title — shown on last crumb when set (NGB-052). */
  pageTitle?: string;
  canEditTitle?: boolean;
  titleEditing?: boolean;
  titleDraft?: string;
  onTitleDraftChange?: (value: string) => void;
  onStartTitleEdit?: () => void;
  onCommitTitleEdit?: () => void;
  onCancelTitleEdit?: () => void;
  commitTitleOnBlur?: boolean;
};

export default function WikiBreadcrumbs({
  crumbs,
  onNavigate,
  pageTitle,
  canEditTitle = false,
  titleEditing = false,
  titleDraft = '',
  onTitleDraftChange,
  onStartTitleEdit,
  onCommitTitleEdit,
  onCancelTitleEdit,
  commitTitleOnBlur = true,
}: Props) {
  if (crumbs.length === 0) return null;

  const lastIndex = crumbs.length - 1;

  return (
    <nav className="wiki-breadcrumbs" aria-label="Breadcrumb">
      {crumbs.map((crumb, i) => {
        const isLast = i === lastIndex;
        const showTitleChrome = isLast && pageTitle != null;

        return (
          <span key={crumb.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
            {i > 0 && <ChevronRight size={12} style={{ flexShrink: 0, opacity: 0.5 }} />}
            {showTitleChrome && titleEditing ? (
              <input
                className="wiki-breadcrumb-title-input"
                value={titleDraft}
                autoFocus
                aria-label="Page title"
                onChange={(e) => onTitleDraftChange?.(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    onCommitTitleEdit?.();
                  }
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    onCancelTitleEdit?.();
                  }
                }}
                onBlur={() => {
                  if (commitTitleOnBlur) onCommitTitleEdit?.();
                }}
              />
            ) : showTitleChrome ? (
              <span className="wiki-breadcrumb-current-row">
                <button
                  type="button"
                  className="wiki-breadcrumb-btn is-current"
                  onClick={() => onNavigate(crumb.id)}
                >
                  {pageTitle || crumb.title}
                </button>
                {canEditTitle ? (
                  <button
                    type="button"
                    className="wiki-breadcrumb-edit-btn"
                    title="Rename page"
                    aria-label="Rename page"
                    onClick={(e) => {
                      e.stopPropagation();
                      onStartTitleEdit?.();
                    }}
                  >
                    <PenLine size={12} />
                  </button>
                ) : null}
              </span>
            ) : (
              <button
                type="button"
                className="wiki-breadcrumb-btn"
                onClick={() => onNavigate(crumb.id)}
              >
                {crumb.title}
              </button>
            )}
          </span>
        );
      })}
    </nav>
  );
}
