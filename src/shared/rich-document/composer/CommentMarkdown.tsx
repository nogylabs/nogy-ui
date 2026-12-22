import ReadOnlyMarkdown from '../renderer/ReadOnlyMarkdown';
import './composer.css';

export default function CommentMarkdown({ markdown, className }: { markdown: string; className?: string }) {
  return (
    <div className={['comment-markdown', className].filter(Boolean).join(' ')}>
      <ReadOnlyMarkdown>{markdown}</ReadOnlyMarkdown>
    </div>
  );
}
