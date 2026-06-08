import { FileCode } from 'lucide-react';

type Props = {
  title: string;
  pageId: string;
  workspaceId: string;
  onClick?: () => void;
};

export default function MentionWikiCard({ title, pageId, workspaceId, onClick }: Props) {
  return (
    <div
      className="nogira-mention-wiki-card"
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      data-page-id={pageId}
      data-workspace-id={workspaceId}
    >
      <FileCode size={14} className="nogira-mention-wiki-card-icon" aria-hidden />
      <span className="nogira-mention-wiki-card-title">{title}</span>
    </div>
  );
}
