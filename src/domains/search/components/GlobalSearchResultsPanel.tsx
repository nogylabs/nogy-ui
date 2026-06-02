import GlobalSearchHitRow, { sectionHeadingStyle, type GlobalSearchRow } from './GlobalSearchHitRow';

type Props = {
  rows: GlobalSearchRow[];
  selectedIndex: number;
  onSelectRow: (row: GlobalSearchRow) => void;
  loading: boolean;
  q: string;
  showLiveEmpty: boolean;
  showHint: boolean;
};

export default function GlobalSearchResultsPanel({
  rows,
  selectedIndex,
  onSelectRow,
  loading,
  q,
  showLiveEmpty,
  showHint,
}: Props) {
  let lastSection: string | null = null;

  const sectionFor = (row: GlobalSearchRow): string | null => {
    if (row.type === 'recent-query') return 'Recent searches';
    if (row.type === 'recent-item') return 'Recent';
    if (row.type === 'activity') return 'Activities';
    if (row.type === 'wiki') return 'Wiki pages';
    return null;
  };

  return (
    <div style={panelStyle} role="listbox" aria-label="Search results">
      {showHint ? (
        <div style={hintStyle}>Type at least 2 characters to search…</div>
      ) : null}
      {loading ? <div style={hintStyle}>Searching…</div> : null}
      {!loading && showLiveEmpty ? (
        <div style={hintStyle}>No activities or pages match &quot;{q.trim()}&quot;</div>
      ) : null}
      {rows.map((row, index) => {
        const section = sectionFor(row);
        const showHeading = section && section !== lastSection;
        if (showHeading) lastSection = section;
        return (
          <div key={row.id}>
            {showHeading ? <div style={sectionHeadingStyle()}>{section}</div> : null}
            <GlobalSearchHitRow
              row={row}
              selected={index === selectedIndex}
              onSelect={() => onSelectRow(row)}
            />
          </div>
        );
      })}
    </div>
  );
}

const panelStyle: React.CSSProperties = {
  maxHeight: 420,
  overflowY: 'auto',
  paddingBottom: 4,
};

const hintStyle: React.CSSProperties = {
  padding: '10px 12px',
  fontSize: 12,
  color: '#667085',
};
