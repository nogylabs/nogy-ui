import WikiMarkdownRenderer from '../utils/WikiMarkdownRenderer';

type Props = {
  markdown: string;
  onImageClick?: (src: string) => void;
};

/** Read path only — never mounts Toast UI (NG-512). */
export default function WikiMarkdownView({ markdown, onImageClick }: Props) {
  return <WikiMarkdownRenderer markdown={markdown} onImageClick={onImageClick} />;
}
