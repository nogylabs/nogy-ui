import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import {
  fetchMentionCandidates,
  type MentionCandidateDto,
  type MentionSourceKind,
} from '../../lib/mention-candidates-api';
import type { RichDocumentEditorHandle } from '../editor/RichDocumentEditorHandle';
import {
  buildCanonicalActivityMentionToken,
  buildCanonicalUserMentionToken,
  isUuid,
  newOccurrenceId,
} from '../mentions/canonical-mention-token';
import type { MentionTriggerKind } from '../slash/toast-editor-mention-context';
import MentionPickerPopover from './MentionPickerPopover';

type EditorLike = Pick<
  RichDocumentEditorHandle,
  'getMentionTriggerContext' | 'saveMentionInsertSelection' | 'insertMentionMarkdown' | 'focus'
>;

type Args = {
  editorRef: RefObject<EditorLike | null>;
  sourceKind: MentionSourceKind;
  sourceId: string | undefined | null;
  enabled?: boolean;
};

export function useMentionPickerController({
  editorRef,
  sourceKind,
  sourceId,
  enabled = true,
}: Args): {
  picker: ReactNode;
  syncMentionFromEditor: () => void;
  onEditorKeyDown: (e: KeyboardEvent) => void;
  onEditorKeyUp: (e: KeyboardEvent) => void;
  closeMentionPicker: () => void;
} {
  const sourceReady = Boolean(enabled && sourceId && isUuid(sourceId));
  const [open, setOpen] = useState(false);
  const [trigger, setTrigger] = useState<MentionTriggerKind>('@');
  const [filter, setFilter] = useState('');
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const [items, setItems] = useState<MentionCandidateDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<number | null>(null);

  const closeMentionPicker = useCallback(() => {
    setOpen(false);
    setFilter('');
    setAnchorRect(null);
    setItems([]);
    setError(null);
    setLoading(false);
    abortRef.current?.abort();
    abortRef.current = null;
    if (debounceRef.current != null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
  }, []);

  const syncMentionFromEditor = useCallback(() => {
    if (!sourceReady) {
      if (open) closeMentionPicker();
      return;
    }
    const ctx = editorRef.current?.getMentionTriggerContext?.() ?? null;
    if (!ctx) {
      if (open) closeMentionPicker();
      return;
    }
    if (!open) {
      editorRef.current?.saveMentionInsertSelection?.();
    }
    setOpen(true);
    setTrigger(ctx.trigger);
    setFilter(ctx.filter);
    setAnchorRect(ctx.anchorRect);
  }, [closeMentionPicker, editorRef, open, sourceReady]);

  useEffect(() => {
    if (!open || !sourceReady || !sourceId) return;

    if (debounceRef.current != null) {
      window.clearTimeout(debounceRef.current);
    }

    debounceRef.current = window.setTimeout(() => {
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      setLoading(true);
      setError(null);
      void fetchMentionCandidates({
        sourceKind,
        sourceId,
        kind: trigger === '@' ? 'USER' : 'ACTIVITY',
        q: filter,
        limit: 20,
        signal: ac.signal,
      })
        .then((next) => {
          if (ac.signal.aborted) return;
          setItems(next);
          setLoading(false);
        })
        .catch((err: unknown) => {
          if (ac.signal.aborted) return;
          setItems([]);
          setLoading(false);
          setError(err instanceof Error ? err.message : 'Failed to load candidates');
        });
    }, 180);

    return () => {
      if (debounceRef.current != null) {
        window.clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
    };
  }, [filter, open, sourceId, sourceKind, sourceReady, trigger]);

  const handlePick = useCallback(
    (item: MentionCandidateDto) => {
      editorRef.current?.saveMentionInsertSelection?.();
      try {
        if (item.kind === 'USER') {
          // Insert canonical token — Toast widgetRules paint the resolved pill (NG-788-P2B).
          editorRef.current?.insertMentionMarkdown(
            buildCanonicalUserMentionToken(item.id, newOccurrenceId()),
          );
        } else {
          if (!isUuid(item.id)) return;
          editorRef.current?.insertMentionMarkdown(
            buildCanonicalActivityMentionToken(item.id, newOccurrenceId()),
          );
        }
        editorRef.current?.focus?.();
      } finally {
        closeMentionPicker();
      }
    },
    [closeMentionPicker, editorRef],
  );

  const onEditorKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        e.preventDefault();
        closeMentionPicker();
      }
    },
    [closeMentionPicker, open],
  );

  const onEditorKeyUp = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') return;
      syncMentionFromEditor();
    },
    [syncMentionFromEditor],
  );

  const picker = (
    <MentionPickerPopover
      open={open && sourceReady}
      anchorRect={anchorRect}
      trigger={trigger}
      items={items}
      loading={loading}
      error={error}
      onPick={handlePick}
      onClose={closeMentionPicker}
    />
  );

  return {
    picker,
    syncMentionFromEditor,
    onEditorKeyDown,
    onEditorKeyUp,
    closeMentionPicker,
  };
}
