import { Presentation } from 'lucide-react';

type Props = {
  title: string;
  whiteboardId: string;
  workspaceId: string;
  onClick?: () => void;
};

export default function MentionWhiteboardCard({ title, whiteboardId, workspaceId, onClick }: Props) {
  return (
    <div
      className="nogira-mention-whiteboard-card"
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
      data-whiteboard-id={whiteboardId}
      data-workspace-id={workspaceId}
    >
      <Presentation size={14} className="nogira-mention-whiteboard-card-icon" aria-hidden />
      <span className="nogira-mention-whiteboard-card-title">{title}</span>
    </div>
  );
}
