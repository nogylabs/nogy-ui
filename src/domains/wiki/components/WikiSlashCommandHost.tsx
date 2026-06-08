import { useCallback, useState } from 'react';
import SlashCommandPicker from '../../../shared/rich-document/slash/SlashCommandPicker';
import type { SlashCommandOption } from '../../../shared/rich-document/slash/slash-command-types';
import {
  getCaretClientRect,
  parseSlashFilterBeforeCaret,
} from '../../../shared/lib/caret-rect';
import { buildActivityMentionMarkdown } from '../../../shared/rich-document/mentions/mention-markdown';
import { createRelationship } from '../../relationships/api/relationships-api';
import InsertActivityReferenceModal from '../../relationships/components/InsertActivityReferenceModal';
import type { GlobalSearchActivityHit } from '../../search/api/global-search-api';
import { showToast } from '../../../shared/components/toast';
import type { WikiEditorHandle } from './WikiEditor';

const WIKI_SLASH_COMMANDS: SlashCommandOption[] = [
  { id: 'image', label: 'Image', description: 'Insert an image from attachments or URL' },
  { id: 'mermaid', label: 'Mermaid', description: 'Insert a Mermaid diagram' },
  { id: 'activity', label: 'Activity', description: 'Embed activity card (Reference link)' },
];

type Props = {
  wikiPageId: string;
  editorRef: React.RefObject<WikiEditorHandle | null>;
  onOpenImageModal: () => void;
  onOpenMermaidModal: () => void;
  onRelationshipCreated?: () => void;
};

export function useWikiSlashCommands({
  wikiPageId,
  editorRef,
  onOpenImageModal,
  onOpenMermaidModal,
  onRelationshipCreated,
}: Props) {
  const [slashOpen, setSlashOpen] = useState(false);
  const [slashFilter, setSlashFilter] = useState('');
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const [activityModalOpen, setActivityModalOpen] = useState(false);

  const closeSlash = useCallback(() => {
    setSlashOpen(false);
    setSlashFilter('');
    setAnchorRect(null);
  }, []);

  const openActivityModal = useCallback(() => {
    editorRef.current?.saveMentionInsertSelection();
    closeSlash();
    setActivityModalOpen(true);
  }, [closeSlash, editorRef]);

  const syncSlashFromCaret = useCallback(
    (container: HTMLElement) => {
      const filter = parseSlashFilterBeforeCaret(container);
      if (filter === null) {
        if (slashOpen) closeSlash();
        return;
      }
      setSlashOpen(true);
      setSlashFilter(filter);
      setAnchorRect(getCaretClientRect(container));
      if (filter.toLowerCase() === 'activity') {
        openActivityModal();
      }
    },
    [closeSlash, openActivityModal, slashOpen],
  );

  const handlePickCommand = useCallback(
    (command: SlashCommandOption) => {
      if (command.id === 'image') {
        closeSlash();
        onOpenImageModal();
        return;
      }
      if (command.id === 'mermaid') {
        closeSlash();
        onOpenMermaidModal();
        return;
      }
      if (command.id === 'activity') {
        openActivityModal();
      }
    },
    [closeSlash, onOpenImageModal, onOpenMermaidModal, openActivityModal],
  );

  const handleActivitySelect = useCallback(
    async (hit: GlobalSearchActivityHit) => {
      const token = buildActivityMentionMarkdown({
        kind: 'activity',
        activityId: hit.id,
        key: hit.key,
        title: hit.summary,
        workspaceId: hit.workspace.id,
        workspaceName: hit.workspace.name,
        activityTypeIcon: hit.activityType.icon ?? undefined,
        activityTypeColor: hit.activityType.color ?? undefined,
        activityTypeName: hit.activityType.name,
        status: hit.currentStatus?.name,
        statusCategory: hit.currentStatus?.category,
        statusColor: hit.currentStatus?.color ?? undefined,
      });

      try {
        editorRef.current?.insertMentionMarkdown(token);
      } catch (err) {
        showToast({
          variant: 'red',
          message: err instanceof Error ? err.message : 'Failed to insert activity card',
        });
        throw err;
      }

      try {
        await createRelationship({
          sourceId: hit.id,
          targetId: wikiPageId,
          targetType: 'WIKI_PAGE',
          relationshipType: 'REFERENCE',
        });
        showToast({ variant: 'green', message: 'Activity embedded as Reference' });
        onRelationshipCreated?.();
      } catch (err) {
        showToast({
          variant: 'yellow',
          message:
            'Activity card inserted, but Reference link failed. Save the page and retry from Relationships.',
        });
        throw err;
      }
    },
    [editorRef, onRelationshipCreated, wikiPageId],
  );

  const onEditorKeyDown = useCallback(
    (e: KeyboardEvent, container: HTMLElement) => {
      if (!container.contains(e.target as Node)) return;
      if (e.key === 'Escape' && slashOpen) {
        e.preventDefault();
        closeSlash();
        return;
      }
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        window.setTimeout(() => syncSlashFromCaret(container), 0);
      }
    },
    [closeSlash, slashOpen, syncSlashFromCaret],
  );

  const onEditorKeyUp = useCallback(
    (e: KeyboardEvent, container: HTMLElement) => {
      if (!container.contains(e.target as Node)) return;
      if (e.key === 'Escape') return;
      syncSlashFromCaret(container);
    },
    [syncSlashFromCaret],
  );

  const picker = (
    <>
      <SlashCommandPicker
        open={slashOpen && !activityModalOpen}
        anchorRect={anchorRect}
        commands={WIKI_SLASH_COMMANDS}
        filterText={slashFilter}
        onPickCommand={handlePickCommand}
        onClose={closeSlash}
      />
      <InsertActivityReferenceModal
        open={activityModalOpen}
        onClose={() => setActivityModalOpen(false)}
        onSelect={handleActivitySelect}
      />
    </>
  );

  return { picker, onEditorKeyDown, onEditorKeyUp, closeSlashMenu: closeSlash };
}
