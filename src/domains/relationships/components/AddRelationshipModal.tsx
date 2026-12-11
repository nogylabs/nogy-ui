import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  FileCode,
  FileText,
  Presentation,
  Search,
} from 'lucide-react';
import { fetchGlobalSearch } from '../../search/api/global-search-api';
import { useDebouncedSearch } from '../../search/hooks/useDebouncedSearch';
import { searchWikiPages } from '../../wiki/api/wiki-attachments-api';
import { showToast } from '../../../shared/components/toast';
import {
  type CreateRelationshipInput,
  type RelationshipEndpointType,
  type RelationshipType,
} from '../api/relationships-api';

import {
  loadRelationshipLinkRecents,
  type RelationshipLinkSearchResult,
} from '../utils/relationship-link-recents';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

type RelationshipSearchResult = RelationshipLinkSearchResult;

type Props = {
  open: boolean;
  activityId: string;
  workspaceId: string;
  existingRelationships: Array<{ targetId: string; relationshipId: string; relationType: RelationshipType }>;
  initialTarget?: RelationshipSearchResult | null;
  initialRelationshipType?: RelationshipType;
  adding?: boolean;
  onClose: () => void;
  onAdd: (input: CreateRelationshipInput) => Promise<{ parentChildWarning: boolean }>;
};

type Step = 1 | 2 | 3;

type CategoryOption = {
  type: RelationshipEndpointType;
  label: string;
  description: string;
  icon: React.ElementType;
};

const CATEGORY_OPTIONS: CategoryOption[] = [
  {
    type: 'ACTIVITY',
    label: 'Activity',
    description: 'Dependencies and related work items',
    icon: FileText,
  },
  {
    type: 'WIKI_PAGE',
    label: 'Wiki page',
    description: 'Specifications, designs, and references',
    icon: FileCode,
  },
  {
    type: 'WHITEBOARD',
    label: 'Whiteboard',
    description: 'Visual plans, diagrams, and boards',
    icon: Presentation,
  },
];

const RELATIONSHIP_OPTIONS: Record<
  RelationshipEndpointType,
  Array<{ type: RelationshipType; label: string; description: string }>
> = {
  ACTIVITY: [
    { type: 'BLOCKS', label: 'Blocks', description: 'This activity depends on another activity finishing first.' },
    { type: 'RELATES_TO', label: 'Relates to', description: 'Connect two activities without a blocking dependency.' },
    { type: 'DUPLICATES', label: 'Duplicates', description: 'Mark another activity as duplicate work.' },
  ],
  WIKI_PAGE: [
    { type: 'SPECIFICATION', label: 'Specification', description: 'Link to the formal requirements or contract.' },
    { type: 'DESIGN', label: 'Design', description: 'Link to design decisions or architecture notes.' },
    { type: 'REFERENCE', label: 'Reference', description: 'Link to supporting documentation.' },
  ],
  WHITEBOARD: [
    { type: 'REFERENCE', label: 'Reference', description: 'Link to a visual board or planning surface.' },
  ],
};

function apiBase(): string {
  return getRuntimeApiBase();
}

export default function AddRelationshipModal({
  open,
  activityId,
  workspaceId,
  existingRelationships,
  initialTarget,
  initialRelationshipType,
  adding = false,
  onClose,
  onAdd,
}: Props) {
  const [step, setStep] = useState<Step>(1);
  const [selectedCategory, setSelectedCategory] = useState<RelationshipEndpointType | null>(null);
  const [selectedRelationType, setSelectedRelationType] = useState<RelationshipType | null>(null);
  const [query, setQuery] = useState('');
  const [selectedTarget, setSelectedTarget] = useState<RelationshipSearchResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [recentItems, setRecentItems] = useState<RelationshipSearchResult[]>([]);
  const [recentLoading, setRecentLoading] = useState(false);
  const [recentError, setRecentError] = useState<string | null>(null);

  const reset = useCallback(() => {
    setStep(1);
    setSelectedCategory(null);
    setSelectedRelationType(null);
    setQuery('');
    setSelectedTarget(null);
    setSubmitting(false);
    setRecentItems([]);
    setRecentLoading(false);
    setRecentError(null);
  }, []);

  const close = useCallback(() => {
    reset();
    onClose();
  }, [onClose, reset]);

  useEffect(() => {
    if (!open || !initialTarget) return;
    setStep(3);
    setSelectedCategory(initialTarget.type);
    setSelectedRelationType(initialRelationshipType || 'BLOCKS');
    setSelectedTarget(initialTarget);
    setQuery('');
  }, [initialRelationshipType, initialTarget, open]);

  useEffect(() => {
    if (!open || step !== 3 || !selectedCategory) {
      setRecentItems([]);
      setRecentLoading(false);
      setRecentError(null);
      return;
    }
    const controller = new AbortController();
    setRecentLoading(true);
    setRecentError(null);
    void loadRelationshipLinkRecents({
      category: selectedCategory,
      workspaceId,
      activityId,
      signal: controller.signal,
    })
      .then((items) => {
        if (!controller.signal.aborted) setRecentItems(items);
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setRecentError(err instanceof Error ? err.message : 'Failed to load recent items');
          setRecentItems([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setRecentLoading(false);
      });
    return () => controller.abort();
  }, [activityId, open, selectedCategory, step, workspaceId]);

  const searchFn = useCallback(
    async (trimmed: string, signal: AbortSignal): Promise<RelationshipSearchResult[]> => {
      if (!selectedCategory) return [];
      if (selectedCategory === 'ACTIVITY') {
        const data = await fetchGlobalSearch(trimmed, signal);
        return data.activities
          .filter((item) => item.id !== activityId)
          .map((item) => ({
            id: item.id,
            type: 'ACTIVITY' as const,
            key: item.key,
            title: item.summary,
            workspaceId: item.workspace.id,
            workspaceName: item.workspace.name,
            subtitle: item.activityType.name,
          }));
      }
      if (selectedCategory === 'WIKI_PAGE') {
        const items = await searchWikiPages(workspaceId, trimmed, signal);
        return items.map((item) => ({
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
        }
      );
      if (!response.ok) {
        throw new Error('Whiteboard search failed');
      }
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
    [activityId, selectedCategory, workspaceId]
  );

  const { loading, error, data } = useDebouncedSearch<RelationshipSearchResult[]>(
    query,
    open && step === 3 && selectedCategory !== null,
    [],
    searchFn,
    [selectedCategory, workspaceId, activityId]
  );

  const existingMatch = useMemo(() => {
    if (!selectedTarget) return null;
    return existingRelationships.find((item) => item.targetId === selectedTarget.id) || null;
  }, [existingRelationships, selectedTarget]);

  const selectedCategoryMeta = useMemo(
    () => CATEGORY_OPTIONS.find((option) => option.type === selectedCategory) || null,
    [selectedCategory]
  );

  const relationshipOptions = useMemo(
    () => (selectedCategory ? RELATIONSHIP_OPTIONS[selectedCategory] : []),
    [selectedCategory]
  );

  const handleSubmit = async () => {
    if (!selectedCategory || !selectedRelationType || !selectedTarget || submitting || adding) return;
    setSubmitting(true);
    try {
      const result = await onAdd({
        sourceId: activityId,
        targetId: selectedTarget.id,
        targetType: selectedCategory,
        relationshipType: selectedRelationType,
      });
      showToast({ variant: 'blue', message: 'Link added', icon: { name: 'Link2' } });
      if (result.parentChildWarning) {
        showToast({
          variant: 'yellow',
          message: 'This link matches an existing parent/child structure.',
        });
      }
      close();
    } catch (err) {
      showToast({
        variant: 'red',
        message: err instanceof Error ? err.message : 'Failed to add link',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div style={overlayStyle} onClick={close}>
      <div style={modalStyle} onClick={(event) => event.stopPropagation()}>
        <div style={headerStyle}>
          <div>
            <h3 style={titleStyle}>Add link</h3>
            <p style={subtitleStyle}>
              {step === 1
                ? 'Choose what you want to link.'
                : step === 2
                  ? `Choose how the ${selectedCategoryMeta?.label.toLowerCase() || 'item'} relates to this activity.`
                  : `Search for the ${selectedCategoryMeta?.label.toLowerCase() || 'item'} to link.`}
            </p>
          </div>
          <button type="button" onClick={close} style={closeButtonStyle} aria-label="Close">
            ×
          </button>
        </div>

        {step === 1 ? (
          <div style={categoryGridStyle}>
            {CATEGORY_OPTIONS.map((option) => {
              const Icon = option.icon;
              return (
                <button
                  key={option.type}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(option.type);
                    setStep(2);
                  }}
                  style={cardButtonStyle}
                >
                  <span style={cardIconWrapStyle}>
                    <Icon size={22} />
                  </span>
                  <span style={cardTitleStyle}>{option.label}</span>
                  <span style={cardDescriptionStyle}>{option.description}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {step === 2 && selectedCategory ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {relationshipOptions.map((option) => (
              <button
                key={option.type}
                type="button"
                onClick={() => {
                  setSelectedRelationType(option.type);
                  setSelectedTarget(null);
                  setQuery('');
                  setStep(3);
                }}
                style={listButtonStyle}
              >
                <span style={listButtonTitleStyle}>{option.label}</span>
                <span style={listButtonDescriptionStyle}>{option.description}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setSelectedCategory(null);
                setStep(1);
              }}
              style={backButtonStyle}
            >
              <ChevronLeft size={14} />
              Back
            </button>
          </div>
        ) : null}

        {step === 3 && selectedCategory && selectedRelationType ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={searchWrapStyle}>
              <Search size={16} style={searchIconStyle} />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={`Search ${selectedCategoryMeta?.label.toLowerCase()}...`}
                style={searchInputStyle}
              />
            </div>

            {existingMatch && selectedTarget ? (
              <div style={warningStyle}>
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div style={{ fontWeight: 600 }}>This item is already linked.</div>
                  <div style={{ marginTop: 4 }}>
                    Current type: {relationshipLabel(existingMatch.relationType)}. Saving will replace it with{' '}
                    {relationshipLabel(selectedRelationType)}.
                  </div>
                </div>
              </div>
            ) : null}

            <div style={resultsWrapStyle}>
              {query.trim().length < 2 ? (
                <>
                  <div style={recentHeaderStyle}>Recent</div>
                  {recentLoading ? (
                    <div style={emptyStateStyle}>Loading recent items…</div>
                  ) : recentError ? (
                    <div style={{ ...emptyStateStyle, color: '#B42318' }}>{recentError}</div>
                  ) : recentItems.length === 0 ? (
                    <div style={emptyStateStyle}>No recent items yet. Type to search.</div>
                  ) : (
                    recentItems.map((item) => (
                      <button
                        key={`recent-${item.type}-${item.id}`}
                        type="button"
                        onClick={() => setSelectedTarget(item)}
                        style={{
                          ...resultRowStyle,
                          ...(selectedTarget?.id === item.id ? selectedResultRowStyle : null),
                        }}
                      >
                        <span style={resultIconStyle}>{iconForType(item.type)}</span>
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <span style={resultTitleStyle}>
                            {item.key ? <strong>{item.key}</strong> : null}
                            {item.key ? ' ' : ''}
                            {item.title}
                          </span>
                          <span style={resultMetaStyle}>
                            {item.workspaceName}
                            {item.subtitle ? ` · ${item.subtitle}` : ''}
                          </span>
                        </span>
                      </button>
                    ))
                  )}
                </>
              ) : loading ? (
                <div style={emptyStateStyle}>Searching…</div>
              ) : error ? (
                <div style={{ ...emptyStateStyle, color: '#B42318' }}>{error}</div>
              ) : data.length === 0 ? (
                <div style={emptyStateStyle}>No results found.</div>
              ) : (
                data.map((item) => (
                  <button
                    key={`${item.type}-${item.id}`}
                    type="button"
                    onClick={() => setSelectedTarget(item)}
                    style={{
                      ...resultRowStyle,
                      ...(selectedTarget?.id === item.id ? selectedResultRowStyle : null),
                    }}
                  >
                    <span style={resultIconStyle}>{iconForType(item.type)}</span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={resultTitleStyle}>
                        {item.key ? <strong>{item.key}</strong> : null}
                        {item.key ? ' ' : ''}
                        {item.title}
                      </span>
                      <span style={resultMetaStyle}>
                        {item.workspaceName}
                        {item.subtitle ? ` · ${item.subtitle}` : ''}
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>

            <div style={footerStyle}>
              <button
                type="button"
                onClick={() => {
                  setSelectedRelationType(null);
                  setSelectedTarget(null);
                  setQuery('');
                  setStep(2);
                }}
                style={ghostButtonStyle}
              >
                <ChevronLeft size={14} />
                Back
              </button>
              <button
                type="button"
                onClick={() => void handleSubmit()}
                disabled={!selectedTarget || submitting || adding}
                style={{
                  ...primaryButtonStyle,
                  opacity: !selectedTarget || submitting || adding ? 0.6 : 1,
                  cursor: !selectedTarget || submitting || adding ? 'not-allowed' : 'pointer',
                }}
              >
                {submitting || adding ? 'Adding…' : existingMatch ? 'Update link' : 'Add link'}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function relationshipLabel(type: RelationshipType): string {
  switch (type) {
    case 'BLOCKS':
      return 'Blocks';
    case 'RELATES_TO':
      return 'Relates to';
    case 'DUPLICATES':
      return 'Duplicates';
    case 'SPECIFICATION':
      return 'Specification';
    case 'DESIGN':
      return 'Design';
    case 'REFERENCE':
      return 'Reference';
  }
}

function iconForType(type: RelationshipEndpointType) {
  switch (type) {
    case 'ACTIVITY':
      return <FileText size={15} color="#667085" />;
    case 'WIKI_PAGE':
      return <FileCode size={15} color="#667085" />;
    case 'WHITEBOARD':
      return <Presentation size={15} color="#667085" />;
  }
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(16, 24, 40, 0.45)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1200,
  padding: 16,
};

const modalStyle: React.CSSProperties = {
  width: '100%',
  maxWidth: 720,
  background: '#FFFFFF',
  borderRadius: 12,
  boxShadow: '0 18px 48px rgba(16, 24, 40, 0.18)',
  padding: 24,
  display: 'flex',
  flexDirection: 'column',
  gap: 16,
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: 12,
};

const titleStyle: React.CSSProperties = { margin: 0, fontSize: 18, fontWeight: 600, color: '#101828' };
const subtitleStyle: React.CSSProperties = { margin: '6px 0 0', fontSize: 13, color: '#667085' };

const closeButtonStyle: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  color: '#667085',
  fontSize: 24,
  lineHeight: 1,
  cursor: 'pointer',
  padding: 0,
};

const categoryGridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  gap: 12,
};

const cardButtonStyle: React.CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 12,
  background: '#FFFFFF',
  padding: 18,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  gap: 10,
  cursor: 'pointer',
  textAlign: 'left',
};

const cardIconWrapStyle: React.CSSProperties = {
  width: 40,
  height: 40,
  borderRadius: 10,
  border: '1px solid #EAECF0',
  background: '#F9FAFB',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#344054',
};

const cardTitleStyle: React.CSSProperties = { fontSize: 14, fontWeight: 600, color: '#101828' };
const cardDescriptionStyle: React.CSSProperties = { fontSize: 12, color: '#667085', lineHeight: 1.5 };

const listButtonStyle: React.CSSProperties = {
  width: '100%',
  border: '1px solid #EAECF0',
  borderRadius: 10,
  background: '#FFFFFF',
  padding: '12px 14px',
  textAlign: 'left',
  cursor: 'pointer',
};

const listButtonTitleStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 14,
  fontWeight: 600,
  color: '#101828',
};

const listButtonDescriptionStyle: React.CSSProperties = {
  display: 'block',
  marginTop: 4,
  fontSize: 12,
  color: '#667085',
  lineHeight: 1.45,
};

const backButtonStyle: React.CSSProperties = {
  marginTop: 4,
  alignSelf: 'flex-start',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  border: 'none',
  background: 'transparent',
  color: '#344054',
  cursor: 'pointer',
  padding: 0,
  fontSize: 13,
  fontWeight: 500,
};

const searchWrapStyle: React.CSSProperties = { position: 'relative' };
const searchIconStyle: React.CSSProperties = {
  position: 'absolute',
  left: 12,
  top: '50%',
  transform: 'translateY(-50%)',
  color: '#667085',
};

const searchInputStyle: React.CSSProperties = {
  width: '100%',
  height: 38,
  padding: '0 12px 0 38px',
  border: '1px solid #D0D5DD',
  borderRadius: 8,
  fontSize: 14,
  outline: 'none',
  boxSizing: 'border-box',
};

const warningStyle: React.CSSProperties = {
  display: 'flex',
  gap: 10,
  padding: 12,
  border: '1px solid #FEC84B',
  borderRadius: 10,
  background: '#FFFAEB',
  color: '#7A2E0E',
  fontSize: 12,
  lineHeight: 1.5,
};

const resultsWrapStyle: React.CSSProperties = {
  maxHeight: 320,
  overflowY: 'auto',
  border: '1px solid #EAECF0',
  borderRadius: 10,
};

const recentHeaderStyle: React.CSSProperties = {
  padding: '10px 14px',
  borderBottom: '1px solid #EAECF0',
  fontSize: 11,
  fontWeight: 600,
  color: '#667085',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  background: '#FCFCFD',
};

const emptyStateStyle: React.CSSProperties = {
  padding: 24,
  textAlign: 'center',
  fontSize: 13,
  color: '#667085',
};

const resultRowStyle: React.CSSProperties = {
  width: '100%',
  padding: '12px 14px',
  border: 'none',
  borderBottom: '1px solid #EAECF0',
  background: '#FFFFFF',
  display: 'flex',
  alignItems: 'flex-start',
  gap: 10,
  cursor: 'pointer',
  textAlign: 'left',
};

const selectedResultRowStyle: React.CSSProperties = {
  background: '#F9FAFB',
};

const resultIconStyle: React.CSSProperties = {
  width: 28,
  height: 28,
  borderRadius: 8,
  border: '1px solid #EAECF0',
  background: '#FFFFFF',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

const resultTitleStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 13,
  color: '#101828',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const resultMetaStyle: React.CSSProperties = {
  display: 'block',
  marginTop: 4,
  fontSize: 12,
  color: '#667085',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const footerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
};

const ghostButtonStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  border: '1px solid #D0D5DD',
  background: '#FFFFFF',
  color: '#344054',
  borderRadius: 8,
  padding: '8px 12px',
  fontSize: 13,
  fontWeight: 500,
  cursor: 'pointer',
};

const primaryButtonStyle: React.CSSProperties = {
  border: 'none',
  background: '#111827',
  color: '#FFFFFF',
  borderRadius: 8,
  padding: '9px 14px',
  fontSize: 13,
  fontWeight: 600,
};
