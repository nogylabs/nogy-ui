import { Code2, LayoutTemplate } from 'lucide-react';

export type RichDocumentEditorTab = 'editor' | 'markdown';

type Props = {
  activeTab: RichDocumentEditorTab;
  onTabChange: (tab: RichDocumentEditorTab) => void;
  classNamePrefix?: string;
};

export default function RichDocumentEditorTabs({
  activeTab,
  onTabChange,
  classNamePrefix = 'rich-document-editor',
}: Props) {
  const bar = `${classNamePrefix}-tabs-bar`;
  const tabs = `${classNamePrefix}-tabs`;
  const tab = `${classNamePrefix}-tab`;
  const hint = `${classNamePrefix}-tabs-hint`;

  return (
    <div className={bar}>
      <div className={tabs}>
        <button
          type="button"
          className={`${tab}${activeTab === 'editor' ? ' is-active' : ''}`}
          onClick={() => onTabChange('editor')}
        >
          <LayoutTemplate size={14} />
          Editor
        </button>
        <button
          type="button"
          className={`${tab}${activeTab === 'markdown' ? ' is-active' : ''}`}
          onClick={() => onTabChange('markdown')}
        >
          <Code2 size={14} />
          Markdown
        </button>
      </div>
      {activeTab === 'markdown' && (
        <span className={hint}>Editing raw markdown — changes sync back to editor</span>
      )}
    </div>
  );
}
