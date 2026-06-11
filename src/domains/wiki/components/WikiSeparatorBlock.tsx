type Props = {
  onDelete?: () => void;
};

export default function WikiSeparatorBlock({ onDelete }: Props) {
  return (
    <div className="wiki-block wiki-separator-block">
      <hr />
      {onDelete && (
        <div className="wiki-block-actions">
          <button type="button" onClick={onDelete}>
            Delete
          </button>
        </div>
      )}
    </div>
  );
}
