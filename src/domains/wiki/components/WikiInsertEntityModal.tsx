import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, FileCode, FileText, Presentation, Search } from 'lucide-react';
import { fetchGlobalSearch } from '../../search/api/global-search-api';
import { useDebouncedSearch } from '../../search/hooks/useDebouncedSearch';
import { searchWikiPages } from '../api/wiki-attachments-api';
import {
  type RelationshipEndpointType,
  type RelationshipType,
} from '../../relationships/api/relationships-api';
import {
  buildActivityMentionMarkdown,
  buildWhiteboardMentionMarkdown,
  buildWikiMentionMarkdown,
} from '../../../shared/rich-document/mentions/mention-markdown';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

export type WikiEntityInsertMode =
  | 'mention-activity'
  | 'insert-activity'
  | 'insert-wiki'
  | 'insert-whiteboard';

export type WikiEntitySearchResult = {
  id: string;
  type: RelationshipEndpointType;
  key?: string;
  title: string;
  workspaceId: string;
  workspaceName: string;
  subtitle?: string;
  status?: string;
  priority?: string;
};

export type WikiEntityInsertResult = {
  mode: WikiEntityInsertMode;
  markdownBlock: string;
  sourceActivityId: string;
  targetId: string;
  targetType: RelationshipEndpointType;
  relationshipType: RelationshipType;
};

type Props = {
  open: boolean;
  mode: WikiEntityInsertMode;
  workspaceId: string;
  currentWikiPageId: string;
  onClose: () => void;
  onConfirm: (result: WikiEntityInsertResult) => Promise<void>;
};

type Step = 'target' | 'type' | 'host';

const KNOWLEDGE_TYPES: RelationshipType[] = ['SPECIFICATION', 'DESIGN', 'REFERENCE'];
const ACTIVITY_TYPES: RelationshipType[] = ['BLOCKS', 'RELATES_TO', 'DUPLICATES'];

const TYPE_LABELS: Record<RelationshipType, string> = {
  BLOCKS: 'Blocks',
  RELATES_TO: 'Relates to',
  DUPLICATES: 'Duplicates',
  SPECIFICATION: 'Specification',
  DESIGN: 'Design',
  REFERENCE: 'Reference',
};

const TYPE_DESCRIPTIONS: Record<RelationshipType, string> = {
  BLOCKS: 'This activity depends on another activity finishing first.',
  RELATES_TO: 'Connect two activities without a blocking dependency.',
  DUPLICATES: 'Mark another activity as duplicate work.',
  SPECIFICATION: 'Link this wiki page as the formal specification.',
  DESIGN: 'Link this wiki page as design documentation.',
  REFERENCE: 'Link this wiki page as supporting reference material.',
};

function apiBase(): string {
  return getRuntimeApiBase();
}

function modeTitle(mode: WikiEntityInsertMode): string {
  switch (mode) {
    case 'mention-activity':
      return 'Mention activity';
    case 'insert-activity':
      return 'Insert activity';
    case 'insert-wiki':
      return 'Insert wiki page';
    case 'insert-whiteboard':
      return 'Insert whiteboard';
    default:
      return 'Insert entity';
  }
}

function targetTypeForMode(mode: WikiEntityInsertMode): RelationshipEndpointType {
  if (mode === 'insert-wiki') return 'WIKI_PAGE';
  if (mode === 'insert-whiteboard') return 'WHITEBOARD';
  return 'ACTIVITY';
}

function relationshipTypesForMode(mode: WikiEntityInsertMode): RelationshipType[] {
  if (mode === 'insert-activity') return ACTIVITY_TYPES;
  if (mode === 'mention-activity') return [...KNOWLEDGE_TYPES, ...ACTIVITY_TYPES];
  if (mode === 'insert-wiki') return KNOWLEDGE_TYPES;
  return ['REFERENCE'];
}

function needsHostActivity(
  mode: WikiEntityInsertMode,
  relationshipType: RelationshipType | null,
  target: WikiEntitySearchResult | null,
): boolean {
  if (!relationshipType || !target) return false;
  if (mode === 'insert-activity') return true;
  if (mode === 'insert-wiki' || mode === 'insert-whiteboard') return true;
  if (mode === 'mention-activity') {
    if (KNOWLEDGE_TYPES.includes(relationshipType)) {
      return false;
    }
    return true;
  }
  return false;
}

function defaultSourceForKnowledgeMention(target: WikiEntitySearchResult): string {
  return target.id;
}

export default function WikiInsertEntityModal({
  open,
  mode,
  workspaceId,
  currentWikiPageId,
  onClose,
  onConfirm,
}: Props) {
  const [step, setStep] = useState<Step>('target');
  const [query, setQuery] = useState('');
  const [selectedTarget, setSelectedTarget] = useState<WikiEntitySearchResult | null>(null);
  const [selectedType, setSelectedType] = useState<RelationshipType | null>(null);
  const [selectedHost, setSelectedHost] = useState<WikiEntitySearchResult | null>(null);
  const [hostQuery, setHostQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const reset = useCallback(() => {
    setStep('target');
    setQuery('');
    setSelectedTarget(null);
    setSelectedType(null);
    setSelectedHost(null);
    setHostQuery('');
    setSubmitting(false);
  }, []);

  useEffect(() => {
    if (!open) reset();
  }, [open, reset, mode]);

  const targetEndpointType = targetTypeForMode(mode);
  const typeOptions = relationshipTypesForMode(mode);

  const searchFn = useCallback(
    async (trimmed: string, signal: AbortSignal): Promise<WikiEntitySearchResult[]> => {
      if (targetEndpointType === 'ACTIVITY') {
        const data = await fetchGlobalSearch(trimmed, signal);
        return data.activities.map((item) => ({
          id: item.id,
          type: 'ACTIVITY' as const,
          key: item.key,
          title: item.summary,
          workspaceId: item.workspace.id,
          workspaceName: item.workspace.name,
          subtitle: item.activityType.name,
        }));
      }
      if (targetEndpointType === 'WIKI_PAGE') {
        const items = await searchWikiPages(workspaceId, trimmed, signal);
        return items
          .filter((item) => item.pageId !== currentWikiPageId)
          .map((item) => ({
            id: item.pageId,
            type: 'WIKI_PAGE' as const,
            title: item.title,
            workspaceId,
            workspaceName: 'Current workspace',
            subtitle: item.snippet || item.slug,
          }));
      }
      const token = localStorage.getItem('token');
      const params = new URLSearchParams({ q: trimmed, pageSize: '12' });
      const response = await fetch(
        `${apiBase()}/api/workspaces/${workspaceId}/whiteboards?${params.toString()}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          credentials: 'include',
          signal,
        },
      );
      if (!response.ok) throw new Error('Whiteboard search failed');
      const data = await response.json();
      const items = Array.isArray(data?.items) ? data.items : [];
      return items.map((item: { id: string; title: string; description?: string | null }) => ({
        id: item.id,
        type: 'WHITEBOARD' as const,
        title: item.title,
        workspaceId,
        workspaceName: 'Current workspace',
        subtitle: item.description || 'Whiteboard',
      }));
    },
    [currentWikiPageId, targetEndpointType, workspaceId],
  );

  const hostSearchFn = useCallback(async (trimmed: string, signal: AbortSignal) => {
    const data = await fetchGlobalSearch(trimmed, signal);
    return data.activities.map((item) => ({
      id: item.id,
      type: 'ACTIVITY' as const,
      key: item.key,
      title: item.summary,
      workspaceId: item.workspace.id,
      workspaceName: item.workspace.name,
      subtitle: item.activityType.name,
    }));
  }, []);

  const { loading, error, data: results } = useDebouncedSearch<WikiEntitySearchResult[]>(
    query,
    open && step === 'target',
    [],
    searchFn,
    [mode, workspaceId],
  );

  const {
    loading: hostLoading,
    error: hostError,
    data: hostResults,
  } = useDebouncedSearch<WikiEntitySearchResult[]>(
    hostQuery,
    open && step === 'host',
    [],
    hostSearchFn,
    [],
  );

  const showHostStep = useMemo(
    () => needsHostActivity(mode, selectedType, selectedTarget),
    [mode, selectedTarget, selectedType],
  );

  const handleClose = () => {
    reset();
    onClose();
  };

  const handlePickTarget = (item: WikiEntitySearchResult) => {
    setSelectedTarget(item);
    if (mode === 'insert-activity' || mode === 'mention-activity') {
      setStep('type');
      return;
    }
    setStep('type');
  };

  const handlePickType = (type: RelationshipType) => {
    setSelectedType(type);
    if (needsHostActivity(mode, type, selectedTarget)) {
      setStep('host');
      return;
    }
    void handleSubmit(type, selectedTarget, null);
  };

  const handlePickHost = (host: WikiEntitySearchResult) => {
    setSelectedHost(host);
    void handleSubmit(selectedType, selectedTarget, host);
  };

  const handleSubmit = async (
    relationshipType: RelationshipType | null,
    target: WikiEntitySearchResult | null,
    host: WikiEntitySearchResult | null,
  ) => {
    if (!relationshipType || !target || submitting) return;

    let sourceActivityId: string;
    let targetId: string;
    let targetType: RelationshipEndpointType;

    if (
      mode === 'mention-activity' &&
      KNOWLEDGE_TYPES.includes(relationshipType)
    ) {
      sourceActivityId = defaultSourceForKnowledgeMention(target);
      targetId = currentWikiPageId;
      targetType = 'WIKI_PAGE';
    } else if (mode === 'insert-wiki') {
      if (!host) return;
      sourceActivityId = host.id;
      targetId = target.id;
      targetType = 'WIKI_PAGE';
    } else if (mode === 'insert-whiteboard') {
      if (!host) return;
      sourceActivityId = host.id;
      targetId = target.id;
      targetType = 'WHITEBOARD';
    } else {
      if (!host) return;
      sourceActivityId = host.id;
      targetId = target.id;
      targetType = 'ACTIVITY';
    }

    setSubmitting(true);
    try {
      let markdownBlock = '';
      if (target.type === 'ACTIVITY' && target.key) {
        markdownBlock = buildActivityMentionMarkdown({
          kind: 'activity',
          activityId: target.id,
          key: target.key,
          title: target.title,
          workspaceId: target.workspaceId,
          status: target.status,
          priority: target.priority,
        });
      } else if (target.type === 'WIKI_PAGE') {
        markdownBlock = buildWikiMentionMarkdown({
          kind: 'wiki',
          pageId: target.id,
          title: target.title,
          workspaceId: target.workspaceId,
        });
      } else if (target.type === 'WHITEBOARD') {
        markdownBlock = buildWhiteboardMentionMarkdown({
          kind: 'whiteboard',
          whiteboardId: target.id,
          title: target.title,
          workspaceId: target.workspaceId,
        });
      }

      await onConfirm({
        mode,
        markdownBlock,
        sourceActivityId,
        targetId,
        targetType,
        relationshipType,
      });
      handleClose();
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  const TargetIcon =
    targetEndpointType === 'ACTIVITY'
      ? FileText
      : targetEndpointType === 'WIKI_PAGE'
        ? FileCode
        : Presentation;

  return (
    <div className="wiki-entity-modal-overlay" onClick={handleClose}>
      <div className="wiki-entity-modal" onClick={(e) => e.stopPropagation()}>
        <div className="wiki-entity-modal-header">
          {step !== 'target' ? (
            <button
              type="button"
              className="wiki-btn wiki-btn-sm wiki-btn-ghost"
              style={{ marginBottom: 8, padding: '4px 8px' }}
              onClick={() => {
                if (step === 'host') setStep('type');
                else setStep('target');
              }}
            >
              <ChevronLeft size={14} />
              Back
            </button>
          ) : null}
          <h3>{modeTitle(mode)}</h3>
        </div>

        <div className="wiki-entity-modal-body">
          {step === 'target' ? (
            <>
              <div style={{ position: 'relative' }}>
                <Search
                  size={14}
                  style={{ position: 'absolute', left: 10, top: 11, color: '#667085' }}
                />
                <input
                  className="wiki-entity-modal-search"
                  style={{ paddingLeft: 32 }}
                  placeholder={`Search ${targetEndpointType === 'ACTIVITY' ? 'activities' : targetEndpointType === 'WIKI_PAGE' ? 'wiki pages' : 'whiteboards'}…`}
                  value={query}
                  autoFocus
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              {loading ? <div className="wiki-entity-modal-item-sub">Searching…</div> : null}
              {error ? (
                <div className="wiki-entity-modal-item-sub" style={{ color: '#B42318' }}>
                  {error}
                </div>
              ) : null}
              <div className="wiki-entity-modal-list">
                {(results ?? []).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`wiki-entity-modal-item${selectedTarget?.id === item.id ? ' selected' : ''}`}
                    onClick={() => handlePickTarget(item)}
                  >
                    <span className="wiki-entity-modal-item-title">
                      {item.key ? `${item.key} — ` : ''}
                      {item.title}
                    </span>
                    <span className="wiki-entity-modal-item-sub">
                      {item.workspaceName}
                      {item.subtitle ? ` · ${item.subtitle}` : ''}
                    </span>
                  </button>
                ))}
              </div>
            </>
          ) : null}

          {step === 'type' ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <TargetIcon size={16} />
                <span style={{ fontSize: 14, fontWeight: 500 }}>
                  {selectedTarget?.key ? `${selectedTarget.key} — ` : ''}
                  {selectedTarget?.title}
                </span>
              </div>
              <div className="wiki-entity-modal-type-list">
                {typeOptions.map((type) => (
                  <button
                    key={type}
                    type="button"
                    className={`wiki-entity-modal-type-btn${selectedType === type ? ' selected' : ''}`}
                    disabled={submitting}
                    onClick={() => handlePickType(type)}
                  >
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{TYPE_LABELS[type]}</div>
                    <div style={{ fontSize: 12, color: '#667085', marginTop: 2 }}>
                      {TYPE_DESCRIPTIONS[type]}
                    </div>
                  </button>
                ))}
              </div>
            </>
          ) : null}

          {step === 'host' ? (
            <>
              <p style={{ fontSize: 13, color: '#667085', margin: '0 0 10px' }}>
                Which activity does this link from?
              </p>
              <div style={{ position: 'relative' }}>
                <Search
                  size={14}
                  style={{ position: 'absolute', left: 10, top: 11, color: '#667085' }}
                />
                <input
                  className="wiki-entity-modal-search"
                  style={{ paddingLeft: 32 }}
                  placeholder="Search activities…"
                  value={hostQuery}
                  autoFocus
                  onChange={(e) => setHostQuery(e.target.value)}
                />
              </div>
              {hostLoading ? <div className="wiki-entity-modal-item-sub">Searching…</div> : null}
              {hostError ? (
                <div className="wiki-entity-modal-item-sub" style={{ color: '#B42318' }}>
                  {hostError}
                </div>
              ) : null}
              <div className="wiki-entity-modal-list">
                {(hostResults ?? []).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`wiki-entity-modal-item${selectedHost?.id === item.id ? ' selected' : ''}`}
                    disabled={submitting}
                    onClick={() => handlePickHost(item)}
                  >
                    <span className="wiki-entity-modal-item-title">
                      {item.key} — {item.title}
                    </span>
                    <span className="wiki-entity-modal-item-sub">{item.workspaceName}</span>
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>

        <div className="wiki-entity-modal-actions">
          <button type="button" className="wiki-btn wiki-btn-sm wiki-btn-ghost" onClick={handleClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export { needsHostActivity, KNOWLEDGE_TYPES };
