type Props = {
  lang: string;
  source: string;
  onDelete?: () => void;
};

export default function WikiCodeBlock({ lang, source, onDelete }: Props) {
  return (
    <div className="wiki-block wiki-code-block">
      <div className="wiki-code-block-header">
        <span>{lang || 'code'}</span>
        {onDelete && (
          <button type="button" onClick={onDelete}>
            Delete
          </button>
        )}
      </div>
      <pre>
        <code>{source}</code>
      </pre>
    </div>
  );
}
