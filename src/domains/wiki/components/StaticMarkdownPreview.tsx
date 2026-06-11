import WikiMarkdownRenderer from '../utils/WikiMarkdownRenderer';

type Props = {
  markdown: string;
  onClick: () => void;
};

export default function StaticMarkdownPreview({ markdown, onClick }: Props) {
  return (
    <button type="button" className="wiki-text-block-preview" onClick={onClick}>
      <WikiMarkdownRenderer markdown={markdown || '\u00a0'} />
    </button>
  );
}
