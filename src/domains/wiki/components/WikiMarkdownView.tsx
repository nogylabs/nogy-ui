import WikiMarkdownRenderer from '../utils/WikiMarkdownRenderer';

type Props = {
  markdown: string;
};

/** Read path only — never mounts Toast UI (NG-512). */
export default function WikiMarkdownView({ markdown }: Props) {
  return <WikiMarkdownRenderer markdown={markdown} />;
}
