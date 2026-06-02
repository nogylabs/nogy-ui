import RichDocumentEditorTabs, {
  type RichDocumentEditorTab,
} from '../../../shared/rich-document/editor/RichDocumentEditorTabs';

export type WikiEditorTab = RichDocumentEditorTab;

type Props = {
  activeTab: WikiEditorTab;
  onTabChange: (tab: WikiEditorTab) => void;
};

export default function WikiEditorTabs({ activeTab, onTabChange }: Props) {
  return (
    <RichDocumentEditorTabs
      activeTab={activeTab}
      onTabChange={onTabChange}
      classNamePrefix="wiki-editor"
    />
  );
}
