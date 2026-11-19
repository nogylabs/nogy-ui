import { useMemo } from 'react';
import { tableToGfm, type TableData } from '../blocks/table/wiki-table-model';
import WikiMarkdownRenderer from '../utils/WikiMarkdownRenderer';
import '../styles/wiki-table.css';

type Props = {
  data: TableData;
  onImageClick?: (src: string) => void;
};

export default function WikiTableView({ data, onImageClick }: Props) {
  const markdown = useMemo(() => tableToGfm(data), [data]);
  const classes = [
    'wiki-table-view',
    data.headerRow ? '' : 'no-header-row',
    data.headerColumn ? 'has-header-column' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={classes}>
      <WikiMarkdownRenderer markdown={markdown} onImageClick={onImageClick} />
    </div>
  );
}
