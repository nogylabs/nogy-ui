import { useCallback, useRef, useState } from 'react';
import type { SlashCommandOption } from '../../../shared/rich-document/slash/slash-command-types';
import { buildActivityMentionMarkdown } from '../../../shared/rich-document/mentions/mention-markdown';
import { createRelationship } from '../../relationships/api/relationships-api';
import InsertActivityReferenceModal from '../../relationships/components/InsertActivityReferenceModal';
import type { GlobalSearchActivityHit } from '../../search/api/global-search-api';
import { showToast } from '../../../shared/components/toast';
import type { WikiBlockEditorHandle } from './wiki-block-editor-types';
import WikiComponentPicker from './WikiComponentPicker';
import {
  isWikiModalInsertCommand,
  WIKI_INSERT_COMMANDS,
  wikiInsertMarkdownForCommand,
} from '../utils/wiki-slash-commands';

type Props = {
  wikiPageId: string;
  editorRef: React.RefObject<WikiBlockEditorHandle | null>;
  onOpenImageModal: () => void;
  onOpenMermaidModal: () => void;
  onOpenTableModal?: () => void;
  onRelationshipCreated?: () => void;
};

export function useWikiSlashCommands({
  wikiPageId,
  editorRef,
  onOpenImageModal,
  onOpenMermaidModal,
  onOpenTableModal,
  onRelationshipCreated,
}: Props) {
  const [slashOpen, setSlashOpen] = useState(false);
  const [slashFilter, setSlashFilter] = useState('');
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const activityModalTriggeredRef = useRef(false);

  const closeSlash = useCallback(() => {
    setSlashOpen(false);
    setSlashFilter('');
    setAnchorRect(null);
    activityModalTriggeredRef.current = false;
  }, []);

  const openActivityModal = useCallback(() => {
    editorRef.current?.saveMentionInsertSelection();
    closeSlash();
    setActivityModalOpen(true);
  }, [closeSlash, editorRef]);

  const insertMacroMarkdown = useCallback(
    (markdown: string) => {
      editorRef.current?.saveMentionInsertSelection();
      try {
        editorRef.current?.insertMentionMarkdown(markdown);
        editorRef.current?.focus();
      } catch (err) {
        showToast({
          variant: 'red',
          message: err instanceof Error ? err.message : 'Failed to insert macro',
        });
      }
    },
    [editorRef],
  );

  const handlePickCommand = useCallback(
    (command: SlashCommandOption) => {
      if (command.id === 'image') {
        editorRef.current?.removeSlashCommandAtCaret?.();
        closeSlash();
        onOpenImageModal();
        return;
      }
      if (command.id === 'mermaid') {
        editorRef.current?.removeSlashCommandAtCaret?.();
        closeSlash();
        onOpenMermaidModal();
        return;
      }
      if (command.id === 'table') {
        editorRef.current?.removeSlashCommandAtCaret?.();
        closeSlash();
        onOpenTableModal?.();
        return;
      }
      if (command.id === 'activity') {
        openActivityModal();
        return;
      }
      if (command.id === 'separator') {
        closeSlash();
        editorRef.current?.insertSeparatorBlock();
        return;
      }
      if (command.id === 'heading-2') {
        closeSlash();
        editorRef.current?.removeSlashCommandAtCaret?.();
        editorRef.current?.focus();
        editorRef.current?.exec('heading', { level: 2 });
        return;
      }
      if (command.id === 'code') {
        closeSlash();
        editorRef.current?.removeSlashCommandAtCaret?.();
        editorRef.current?.focus();
        editorRef.current?.exec('codeBlock');
        return;
      }
      const snippet = wikiInsertMarkdownForCommand(command.id);
      if (snippet) {
        closeSlash();
        insertMacroMarkdown(snippet);
      }
    },
    [
      closeSlash,
      insertMacroMarkdown,
      onOpenImageModal,
      onOpenMermaidModal,
      onOpenTableModal,
      openActivityModal,
      editorRef,
    ],
  );

  const syncSlashFromEditor = useCallback(() => {
    const ctx = editorRef.current?.getSlashCommandContext?.();
    if (!ctx) {
      if (slashOpen) closeSlash();
      return;
    }
    if (!slashOpen) {
      editorRef.current?.saveMentionInsertSelection();
    }
    setSlashOpen(true);
    setSlashFilter(ctx.filter);
    setAnchorRect(ctx.anchorRect);
    if (ctx.filter.toLowerCase() === 'activity' && !activityModalOpen && !activityModalTriggeredRef.current) {
      activityModalTriggeredRef.current = true;
      openActivityModal();
    }
  }, [activityModalOpen, closeSlash, editorRef, openActivityModal, slashOpen]);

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
        showToast({ variant: 'blue', message: 'Activity embedded as Reference', icon: { name: 'Link2' } });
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
    (e: KeyboardEvent) => {
      if (e.key === 'Escape' && slashOpen) {
        e.preventDefault();
        closeSlash();
        return;
      }
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        window.setTimeout(() => syncSlashFromEditor(), 0);
      }
    },
    [closeSlash, slashOpen, syncSlashFromEditor],
  );

  const onEditorKeyUp = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') return;
      syncSlashFromEditor();
    },
    [syncSlashFromEditor],
  );

  const picker = (
    <>
      <WikiComponentPicker
        open={slashOpen && !activityModalOpen}
        anchorRect={anchorRect}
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

  return {
    picker,
    onEditorKeyDown,
    onEditorKeyUp,
    syncSlashFromEditor,
    closeSlashMenu: closeSlash,
    pickInsertCommand: handlePickCommand,
  };
}

export { isWikiModalInsertCommand, WIKI_INSERT_COMMANDS };
