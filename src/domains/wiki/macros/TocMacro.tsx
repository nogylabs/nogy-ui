import { ChevronRight, List } from 'lucide-react';
import MacroWrapper from './MacroWrapper';
import { extractHeadingsFromMarkdown } from '../utils/wiki-toc-from-headings';

type Props = {
  markdown: string;
  isEditing: boolean;
  onConfigure?: () => void;
};

export default function TocMacro({ markdown, isEditing, onConfigure }: Props) {
  const headings = extractHeadingsFromMarkdown(markdown);

  return (
    <MacroWrapper isEditing={isEditing} onConfigure={onConfigure}>
      <div className="wiki-macro-toc">
        <div className="wiki-macro-toc-header">
          <List size={16} className="wiki-macro-toc-icon" />
          <span className="wiki-macro-toc-title">Contents</span>
        </div>
        <nav className="wiki-macro-toc-nav">
          {headings.map((h) => (
            <a
              key={`${h.slug}-${h.text}`}
              href={`#${h.slug}`}
              className={`wiki-macro-toc-link wiki-macro-toc-level-${h.level}`}
              onClick={(e) => {
                e.preventDefault();
                const el = document.getElementById(h.slug);
                el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            >
              {h.level > 1 && <ChevronRight size={12} className="wiki-macro-toc-chevron" />}
              {h.text}
            </a>
          ))}
          {headings.length === 0 && (
            <p className="wiki-macro-toc-empty">No headings found.</p>
          )}
        </nav>
      </div>
    </MacroWrapper>
  );
}
