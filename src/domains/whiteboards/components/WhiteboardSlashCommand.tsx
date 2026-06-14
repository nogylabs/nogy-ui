import { useCallback, useState } from 'react';
import SlashCommandPicker from '../../../shared/rich-document/slash/SlashCommandPicker';
import type { SlashCommandOption } from '../../../shared/rich-document/slash/slash-command-types';
import { getTextareaCaretClientRect } from '../../../shared/lib/caret-rect';
import { buildWhiteboardActivityMentionToken } from '../../../shared/rich-document/mentions/mention-markdown';
import { createRelationship } from '../../relationships/api/relationships-api';
import InsertActivityReferenceModal from '../../relationships/components/InsertActivityReferenceModal';
import type { GlobalSearchActivityHit } from '../../search/api/global-search-api';
import { showToast } from '../../../shared/components/toast';

const WHITEBOARD_SLASH_COMMANDS: SlashCommandOption[] = [
  { id: 'activity', label: 'Activity', description: 'Link activity as Reference' },
];

type Props = {
  whiteboardId: string;
  canEdit: boolean;
  onTokenInserted: (elementId: string, nextContent: string) => void;
};

export function useWhiteboardStickySlash({
  whiteboardId,
  canEdit,
  onTokenInserted,
}: Props) {
  const [slashOpen, setSlashOpen] = useState(false);
  const [slashFilter, setSlashFilter] = useState('');
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const [activeElementId, setActiveElementId] = useState<string | null>(null);
  const [activeTextarea, setActiveTextarea] = useState<HTMLTextAreaElement | null>(null);
  const [activityModalOpen, setActivityModalOpen] = useState(false);

  const closeSlash = useCallback(() => {
    setSlashOpen(false);
    setSlashFilter('');
    setAnchorRect(null);
  }, []);

  const openActivityModal = useCallback(
    (elementId: string, textarea: HTMLTextAreaElement) => {
      setActiveElementId(elementId);
      setActiveTextarea(textarea);
      closeSlash();
      setActivityModalOpen(true);
    },
    [closeSlash],
  );

  const detectSlashInSticky = useCallback(
    (elementId: string, value: string, textarea: HTMLTextAreaElement) => {
      if (!canEdit) return;
      const caret = textarea.selectionStart ?? value.length;
      const before = value.slice(0, caret);

      if (/\/activity$/i.test(before)) {
        openActivityModal(elementId, textarea);
        return;
      }

      if (/\/[a-z]*$/i.test(before)) {
        setActiveElementId(elementId);
        setActiveTextarea(textarea);
        setAnchorRect(getTextareaCaretClientRect(textarea));
        setSlashOpen(true);
        const match = before.match(/\/([a-z]*)$/i);
        setSlashFilter(match?.[1] ?? '');
        if ((match?.[1] ?? '').toLowerCase() === 'activity') {
          openActivityModal(elementId, textarea);
        }
        return;
      }

      if (slashOpen) closeSlash();
    },
    [canEdit, closeSlash, openActivityModal, slashOpen],
  );

  const handlePickCommand = useCallback(
    (command: SlashCommandOption) => {
      if (command.id === 'activity' && activeElementId && activeTextarea) {
        openActivityModal(activeElementId, activeTextarea);
      }
    },
    [activeElementId, activeTextarea, openActivityModal],
  );

  const handleActivitySelect = useCallback(
    async (hit: GlobalSearchActivityHit) => {
      if (!activeElementId || !activeTextarea) return;
      const token = buildWhiteboardActivityMentionToken({
        kind: 'activity',
        activityId: hit.id,
        key: hit.key,
        title: hit.summary,
        workspaceId: hit.workspace.id,
      });
      const current = activeTextarea.value;
      const caret = activeTextarea.selectionStart ?? current.length;
      const before = current.slice(0, caret).replace(/\/[a-z]*$/i, `${token} `);
      const after = current.slice(caret);
      onTokenInserted(activeElementId, `${before}${after}`);
      try {
        await createRelationship({
          sourceId: hit.id,
          targetId: whiteboardId,
          targetType: 'WHITEBOARD',
          relationshipType: 'REFERENCE',
        });
        showToast({ variant: 'blue', message: 'Activity linked as Reference', icon: { name: 'Link2' } });
      } catch (err) {
        showToast({
          variant: 'red',
          message: err instanceof Error ? err.message : 'Failed to link activity',
        });
        throw err;
      }
      setActiveElementId(null);
      setActiveTextarea(null);
    },
    [activeElementId, activeTextarea, onTokenInserted, whiteboardId],
  );

  const picker = (
    <>
      <SlashCommandPicker
        open={slashOpen}
        anchorRect={anchorRect}
        commands={WHITEBOARD_SLASH_COMMANDS}
        filterText={slashFilter}
        onPickCommand={handlePickCommand}
        onClose={closeSlash}
      />
      <InsertActivityReferenceModal
        open={activityModalOpen}
        onClose={() => {
          setActivityModalOpen(false);
          setActiveElementId(null);
          setActiveTextarea(null);
        }}
        onSelect={handleActivitySelect}
      />
    </>
  );

  return { detectSlashInSticky, slashPicker: picker };
}

export { renderStickyContentWithMentions } from './WhiteboardStickyMention';
