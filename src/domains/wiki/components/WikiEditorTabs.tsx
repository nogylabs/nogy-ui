import { Code2, LayoutTemplate } from 'lucide-react';

export type WikiEditorTab = 'editor' | 'markdown';

type Props = {
  activeTab: WikiEditorTab;
  onTabChange: (tab: WikiEditorTab) => void;
};

export default function WikiEditorTabs({ activeTab, onTabChange }: Props) {
  return (
    <div className="wiki-editor-tabs-bar">
      <div className="wiki-editor-tabs">
        <button
          type="button"
          className={`wiki-editor-tab${activeTab === 'editor' ? ' is-active' : ''}`}
          onClick={() => onTabChange('editor')}
        >
          <LayoutTemplate size={14} />
          Editor
        </button>
        <button
          type="button"
          className={`wiki-editor-tab${activeTab === 'markdown' ? ' is-active' : ''}`}
          onClick={() => onTabChange('markdown')}
        >
          <Code2 size={14} />
          Markdown
        </button>
      </div>
      {activeTab === 'markdown' && (
        <span className="wiki-editor-tabs-hint">
          Editing raw markdown — changes sync back to editor
        </span>
      )}
    </div>
  );
}
