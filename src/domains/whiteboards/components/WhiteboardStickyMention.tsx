import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { fetchGlobalSearch, type GlobalSearchActivityHit } from '../../search/api/global-search-api';
import { createRelationship, type RelationshipType } from '../../relationships/api/relationships-api';
import { showToast } from '../../../shared/components/toast';
import {
  buildWhiteboardActivityMentionToken,
  stripWhiteboardMentionTokens,
} from '../../../shared/rich-document/mentions/mention-markdown';

const KNOWLEDGE_TYPES: Array<{ type: RelationshipType; label: string }> = [
  { type: 'SPECIFICATION', label: 'Specification' },
  { type: 'DESIGN', label: 'Design' },
  { type: 'REFERENCE', label: 'Reference' },
];

type MentionSession = {
  elementId: string;
  query: string;
  anchorRect: DOMRect;
};

type Props = {
  whiteboardId: string;
  workspaceId: string;
  canEdit: boolean;
  onTokenInserted: (elementId: string, nextContent: string) => void;
};

export function renderStickyContentWithMentions(content: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const re = /\{\{nogira-mention:activity:([^:{}]+):([^:{}]+):([^:{}]+):([^:{}]+)(?::([^:]*):([^:]*):([^:]*):([^:]*):([^:]*))?\}\}/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(content)) !== null) {
    if (match.index > lastIndex) {
      parts.push(content.slice(lastIndex, match.index));
    }
    parts.push(
      <span key={`${match.index}-${match[1]}`} className="wb-sticky-mention-chip">
        @{match[2]}
      </span>,
    );
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < content.length) {
    parts.push(content.slice(lastIndex));
  }
  return parts.length ? parts : [content];
}

export function useWhiteboardStickyMentions({
  whiteboardId,
  workspaceId,
  canEdit,
  onTokenInserted,
}: Props) {
  const [session, setSession] = useState<MentionSession | null>(null);
  const [results, setResults] = useState<GlobalSearchActivityHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [pendingType, setPendingType] = useState<GlobalSearchActivityHit | null>(null);
  const debounceRef = useRef<number | null>(null);

  const close = useCallback(() => {
    setSession(null);
    setResults([]);
    setPendingType(null);
  }, []);

  useEffect(() => {
    if (!session) return;
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      setLoading(true);
      void fetchGlobalSearch(session.query)
        .then((data) => setResults(data.activities.slice(0, 8)))
        .catch(() => setResults([]))
        .finally(() => setLoading(false));
    }, 200);
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [session]);

  const detectMentionInSticky = useCallback(
    (elementId: string, value: string, textarea: HTMLTextAreaElement) => {
      if (!canEdit) return;
      const caret = textarea.selectionStart ?? value.length;
      const before = value.slice(0, caret);
      const atMatch = before.match(/@([A-Za-z0-9_-]*)$/);
      if (!atMatch) {
        if (!pendingType) close();
        return;
      }
      const rect = textarea.getBoundingClientRect();
      setSession({
        elementId,
        query: atMatch[1] ?? '',
        anchorRect: rect,
      });
    },
    [canEdit, close, pendingType],
  );

  const applyMention = useCallback(
    async (activity: GlobalSearchActivityHit, relationshipType: RelationshipType) => {
      if (!session) return;
      const token = buildWhiteboardActivityMentionToken({
        kind: 'activity',
        activityId: activity.id,
        key: activity.key,
        title: activity.summary,
        workspaceId: activity.workspace.id,
      });
      const textarea = document.querySelector<HTMLTextAreaElement>(
        `textarea[data-wb-sticky-id="${session.elementId}"]`,
      );
      const current = textarea?.value ?? '';
      const caret = textarea?.selectionStart ?? current.length;
      const before = current.slice(0, caret);
      const after = current.slice(caret);
      const replacedBefore = before.replace(/@([A-Za-z0-9_-]*)$/, `${token} `);
      const next = `${replacedBefore}${after}`;
      onTokenInserted(session.elementId, next);
      try {
        await createRelationship({
          sourceId: activity.id,
          targetId: whiteboardId,
          targetType: 'WHITEBOARD',
          relationshipType,
        });
        showToast({ variant: 'blue', message: 'Activity linked from sticky mention', icon: { name: 'Link2' } });
      } catch (err) {
        showToast({
          variant: 'red',
          message: err instanceof Error ? err.message : 'Failed to create relationship',
        });
      }
      close();
    },
    [close, onTokenInserted, session, whiteboardId],
  );

  const picker = session ? (
    <div
      className="wb-mention-picker"
      style={{
        left: session.anchorRect.left,
        top: session.anchorRect.bottom + 4,
      }}
    >
      {pendingType ? (
        KNOWLEDGE_TYPES.map((option) => (
          <button
            key={option.type}
            type="button"
            className="wb-mention-picker-item"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => void applyMention(pendingType, option.type)}
          >
            {option.label}
          </button>
        ))
      ) : loading ? (
        <div className="wb-mention-picker-item">Searching…</div>
      ) : results.length === 0 ? (
        <div className="wb-mention-picker-item">No activities found</div>
      ) : (
        results.map((item) => (
          <button
            key={item.id}
            type="button"
            className="wb-mention-picker-item"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setPendingType(item)}
          >
            {item.key} — {item.summary}
          </button>
        ))
      )}
    </div>
  ) : null;

  return { detectMentionInSticky, mentionPicker: picker, closeMentionPicker: close };
}

export function plainStickyTextWithoutMentionTokens(content: string): string {
  return stripWhiteboardMentionTokens(content).trim();
}
