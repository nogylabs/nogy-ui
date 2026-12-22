import { readablePath } from '../../../shared/routing/readable-path';
import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import ActionButton from '../../../shared/components/ActionButton';
import { showToast } from '../../../shared/components/toast';
import { wikiPagePath } from '../../wiki/utils/wiki-page-path';
import {
  type RelationshipTarget,
  type RelationshipType,
} from '../api/relationships-api';
import { useActivityRelationships } from '../hooks/useActivityRelationships';
import AddRelationshipModal from './AddRelationshipModal';
import ImpactExpanderPanel from './ImpactExpanderPanel';
import UpdatedBadge from './UpdatedBadge';
import RelationshipEntityIcon from './RelationshipEntityIcon';

type Props = {
  activityId: string;
  activityKey: string;
  workspaceId: string;
  /** When set, ACTIVITY targets open in-panel instead of full page (NGDEV-462). */
  onOpenActivity?: (target: { id: string; key?: string; workspaceId?: string }) => void;
  canEdit?: boolean;
};

export default function ActivityRelationshipsSection({
  activityId,
  activityKey,
  workspaceId,
  onOpenActivity,
  canEdit = true,
}: Props) {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(['dependencies', 'dependencies-blocks', 'knowledge'])
  );
  const [addOpen, setAddOpen] = useState(false);
  const [impactOpen, setImpactOpen] = useState(false);
  const {
    relationships,
    impact,
    loading,
    saving,
    error,
    addRelationship,
    removeRelationship,
  } = useActivityRelationships(activityId);

  const existingRelationships = useMemo(() => {
    if (!relationships) return [];
    return [
      ...relationships.dependencies.blocks,
      ...relationships.dependencies.duplicates,
      ...relationships.knowledge.specifications,
      ...relationships.knowledge.designs,
      ...relationships.knowledge.references,
      ...relationships.whiteboards.referencedOn,
    ].map((item) => ({
      targetId: item.id,
      relationshipId: item.relationshipId,
      relationType: item.relationType,
    }));
  }, [relationships]);

  const toggle = (key: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const openTarget = (item: RelationshipTarget) => {
    switch (item.type) {
      case 'ACTIVITY':
        if (onOpenActivity) {
          onOpenActivity({
            id: item.id,
            key: item.key || undefined,
            workspaceId: item.workspaceId || workspaceId,
          });
          return;
        }
        navigate(readablePath(item.canonicalPath, `/workspaces/${item.workspaceId}/activities/${encodeURIComponent(item.id)}`));
        break;
      case 'WIKI_PAGE':
        navigate(wikiPagePath(item.workspaceId, item.id, item.canonicalPath));
        break;
      case 'WHITEBOARD':
        navigate(readablePath(item.canonicalPath, `/workspaces/${item.workspaceId}/whiteboards/${item.id}`));
        break;
    }
  };

  const handleRemove = async (item: RelationshipTarget) => {
    try {
      await removeRelationship(item.relationshipId);
      showToast({ variant: 'blue', message: 'Link removed', icon: { name: 'Link2' } });
    } catch (err) {
      showToast({
        variant: 'red',
        message: err instanceof Error ? err.message : 'Failed to remove link',
      });
    }
  };

  const dependencyCategories = relationships
    ? [
        { key: 'dependencies-blocks', title: 'Blocks', items: relationships.dependencies.blocks },
        { key: 'dependencies-blockedBy', title: 'Blocked by', items: relationships.dependencies.blockedBy },
        { key: 'dependencies-relatesTo', title: 'Relates to', items: relationships.dependencies.relatesTo },
        { key: 'dependencies-duplicates', title: 'Duplicates', items: relationships.dependencies.duplicates },
      ]
    : [];

  const knowledgeCategories = relationships
    ? [
        { key: 'knowledge-specifications', title: 'Specifications', items: relationships.knowledge.specifications },
        { key: 'knowledge-designs', title: 'Designs', items: relationships.knowledge.designs },
        { key: 'knowledge-references', title: 'References', items: relationships.knowledge.references },
      ]
    : [];

  const whiteboards = relationships?.whiteboards.referencedOn || [];
  const directCount = impact?.direct.length ?? relationships?.impact.directCount ?? 0;
  const indirectCount = impact?.indirect.length ?? relationships?.impact.indirectCount ?? 0;

  return (
    <>
      <section style={sectionStyle}>
        <div style={headingRowStyle}>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#667085' }}>Links</div>
          {canEdit ? (
            <ActionButton
              text="Add link"
              icon={Plus}
              color="gray"
              enabled={!saving}
              onClick={() => setAddOpen(true)}
            />
          ) : null}
        </div>

        {loading ? <div style={emptyStyle}>Loading links…</div> : null}
        {!loading && error ? <div style={{ ...emptyStyle, color: '#B42318' }}>{error}</div> : null}

        {!loading && !error ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <CollapsibleSection
              title="Dependencies"
              sectionKey="dependencies"
              expanded={expanded}
              onToggle={toggle}
              count={dependencyCategories.reduce((sum, category) => sum + category.items.length, 0)}
            >
              {dependencyCategories.map((category) => (
                <CategoryBlock
                  key={category.key}
                  title={category.title}
                  sectionKey={category.key}
                  expanded={expanded}
                  onToggle={toggle}
                  items={category.items}
                  onOpen={openTarget}
                  onRemove={handleRemove}
                  canEdit={canEdit}
                />
              ))}
            </CollapsibleSection>

            <CollapsibleSection
              title="Knowledge"
              sectionKey="knowledge"
              expanded={expanded}
              onToggle={toggle}
              count={knowledgeCategories.reduce((sum, category) => sum + category.items.length, 0)}
              highlight={knowledgeCategories.some((category) =>
                category.items.some((item) => item.isUpdatedSinceLink)
              )}
            >
              {knowledgeCategories.map((category) => (
                <CategoryBlock
                  key={category.key}
                  title={category.title}
                  sectionKey={category.key}
                  expanded={expanded}
                  onToggle={toggle}
                  items={category.items}
                  onOpen={openTarget}
                  onRemove={handleRemove}
                  canEdit={canEdit}
                />
              ))}
            </CollapsibleSection>

            <CollapsibleSection
              title="Whiteboards"
              sectionKey="whiteboards"
              expanded={expanded}
              onToggle={toggle}
              count={whiteboards.length}
              highlight={whiteboards.some((item) => item.isUpdatedSinceLink)}
            >
              <RelationshipList
                items={whiteboards}
                onOpen={openTarget}
                onRemove={handleRemove}
                canEdit={canEdit}
              />
            </CollapsibleSection>

            <CollapsibleSection
              title="Impact"
              sectionKey="impact"
              expanded={expanded}
              onToggle={toggle}
              count={directCount + indirectCount}
            >
              <button type="button" style={impactButtonStyle} onClick={() => setImpactOpen(true)}>
                <span>Direct impact</span>
                <span style={countPillStyle}>{directCount}</span>
              </button>
              <button type="button" style={impactButtonStyle} onClick={() => setImpactOpen(true)}>
                <span>Indirect impact</span>
                <span style={countPillStyle}>{indirectCount}</span>
              </button>
            </CollapsibleSection>
          </div>
        ) : null}
      </section>

      <AddRelationshipModal
        open={addOpen}
        activityId={activityId}
        workspaceId={workspaceId}
        existingRelationships={existingRelationships}
        adding={saving}
        onClose={() => setAddOpen(false)}
        onAdd={addRelationship}
      />

      <ImpactExpanderPanel
        open={impactOpen}
        activityKey={activityKey}
        workspaceId={workspaceId}
        directImpact={impact?.direct || []}
        indirectImpact={impact?.indirect || []}
        onClose={() => setImpactOpen(false)}
      />
    </>
  );
}

function CollapsibleSection({
  title,
  sectionKey,
  expanded,
  count,
  highlight = false,
  onToggle,
  children,
}: {
  title: string;
  sectionKey: string;
  expanded: Set<string>;
  count: number;
  highlight?: boolean;
  onToggle: (key: string) => void;
  children: React.ReactNode;
}) {
  const isExpanded = expanded.has(sectionKey);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <button type="button" onClick={() => onToggle(sectionKey)} style={sectionButtonStyle}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          <span style={{ fontSize: 13, fontWeight: 600, color: '#101828' }}>{title}</span>
          {highlight ? <UpdatedBadge /> : null}
        </span>
        <span style={countPillStyle}>{count}</span>
      </button>
      {isExpanded ? children : null}
    </div>
  );
}

function CategoryBlock({
  title,
  sectionKey,
  expanded,
  items,
  onToggle,
  onOpen,
  onRemove,
  canEdit = true,
}: {
  title: string;
  sectionKey: string;
  expanded: Set<string>;
  items: RelationshipTarget[];
  onToggle: (key: string) => void;
  onOpen: (item: RelationshipTarget) => void;
  onRemove: (item: RelationshipTarget) => void;
  canEdit?: boolean;
}) {
  if (items.length === 0) return null;
  const isExpanded = expanded.has(sectionKey);
  return (
    <div style={{ marginLeft: 24, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <button type="button" onClick={() => onToggle(sectionKey)} style={categoryButtonStyle}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <span style={{ fontSize: 12, fontWeight: 600, color: '#344054' }}>{title}</span>
        </span>
        <span style={subCountPillStyle}>{items.length}</span>
      </button>
      {isExpanded ? (
        <RelationshipList items={items} onOpen={onOpen} onRemove={onRemove} canEdit={canEdit} />
      ) : null}
    </div>
  );
}

function RelationshipList({
  items,
  onOpen,
  onRemove,
  canEdit = true,
}: {
  items: RelationshipTarget[];
  onOpen: (item: RelationshipTarget) => void;
  onRemove: (item: RelationshipTarget) => void;
  canEdit?: boolean;
}) {
  if (items.length === 0) {
    return <div style={emptyStyle}>None.</div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginLeft: 24 }}>
      {items.map((item) => (
        <div key={item.relationshipId} style={itemRowStyle}>
          <button type="button" onClick={() => onOpen(item)} style={itemOpenButtonStyle}>
            <RelationshipEntityIcon
              type={item.type}
              activityTypeIcon={item.activityTypeIcon}
              activityTypeColor={item.activityTypeColor}
            />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={itemTitleStyle}>
                {item.key ? <strong>{item.key}</strong> : null}
                {item.key ? ' ' : ''}
                {item.title}
              </span>
              <span style={itemMetaStyle}>
                {item.workspaceName}
                {item.relationType === 'BLOCKS' && item.requiredStatus?.length ? (
                  <>
                    {' · '}
                    requires {item.requiredStatus.join(', ')}
                    {item.blockerCurrentStatusKey ? ` (now ${item.blockerCurrentStatusKey})` : ''}
                  </>
                ) : null}
              </span>
            </span>
            {item.isUpdatedSinceLink ? <UpdatedBadge /> : null}
          </button>
          {canEdit ? (
            <button
              type="button"
              onClick={() => void onRemove(item)}
              title={`Remove ${relationshipLabel(item.relationType)} link`}
              style={removeButtonStyle}
            >
              <Trash2 size={14} />
            </button>
          ) : null}
        </div>
      ))}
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

const sectionStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 16,
};

const headingRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
};

const sectionButtonStyle: React.CSSProperties = {
  width: '100%',
  border: 'none',
  background: 'transparent',
  padding: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  cursor: 'pointer',
  textAlign: 'left',
};

const categoryButtonStyle: React.CSSProperties = {
  width: '100%',
  border: 'none',
  background: 'transparent',
  padding: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  cursor: 'pointer',
  textAlign: 'left',
};

const countPillStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: 22,
  height: 20,
  padding: '0 8px',
  borderRadius: 999,
  background: '#F2F4F7',
  color: '#344054',
  fontSize: 11,
  fontWeight: 600,
};

const subCountPillStyle: React.CSSProperties = {
  ...countPillStyle,
  minWidth: 20,
  height: 18,
  padding: '0 6px',
};

const emptyStyle: React.CSSProperties = {
  fontSize: 13,
  color: '#667085',
};

const impactButtonStyle: React.CSSProperties = {
  width: '100%',
  marginLeft: 24,
  border: '1px solid #EAECF0',
  borderRadius: 10,
  background: '#FFFFFF',
  padding: '10px 12px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  cursor: 'pointer',
  textAlign: 'left',
  color: '#344054',
  fontSize: 13,
};

const itemRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'stretch',
  gap: 8,
};

const itemOpenButtonStyle: React.CSSProperties = {
  flex: 1,
  minWidth: 0,
  border: '1px solid #EAECF0',
  borderRadius: 10,
  background: '#FFFFFF',
  padding: '10px 12px',
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  cursor: 'pointer',
  textAlign: 'left',
};

const itemTitleStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 13,
  color: '#101828',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const itemMetaStyle: React.CSSProperties = {
  display: 'block',
  marginTop: 4,
  fontSize: 12,
  color: '#667085',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const removeButtonStyle: React.CSSProperties = {
  width: 36,
  flexShrink: 0,
  border: '1px solid #EAECF0',
  borderRadius: 10,
  background: '#FFFFFF',
  color: '#B42318',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};
