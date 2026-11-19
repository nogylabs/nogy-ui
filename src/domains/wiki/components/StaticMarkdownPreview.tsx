import WikiMarkdownRenderer from '../utils/WikiMarkdownRenderer';

export type TextBlockClickPoint = { x: number; y: number };

type Props = {
  markdown: string;
  onClick: (point?: TextBlockClickPoint) => void;
};

/** Inactive text block surface — click activates Toast; caret lands at the click point (end as fallback). */
export default function StaticMarkdownPreview({ markdown, onClick }: Props) {
  return (
    <button
      type="button"
      className="wiki-text-block-preview"
      onMouseDown={(e) => {
        // Keep focus path predictable before React swaps preview → Toast.
        e.preventDefault();
      }}
      onClick={(e) => onClick(e.detail > 0 ? { x: e.clientX, y: e.clientY } : undefined)}
    >
      <WikiMarkdownRenderer markdown={markdown || '\u00a0'} />
    </button>
  );
}
