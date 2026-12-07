import { Bell, Columns2, FileText, FolderTree, List, MessageSquareWarning } from 'lucide-react';
import AttachmentsListMacro from '../../macros/AttachmentsListMacro';
import CalloutMacro from '../../macros/CalloutMacro';
import ChildPagesMacro, { parseChildPagesDepth } from '../../macros/ChildPagesMacro';
import TocMacro from '../../macros/TocMacro';
import ActivityListMacro from '../../macros/ActivityListMacro';
import InlineActivityReferenceCardResolved from '../../../../shared/rich-document/mentions/InlineActivityReferenceCardResolved';
import InlineUserMentionPillResolved from '../../../../shared/rich-document/mentions/InlineUserMentionPillResolved';
import { CANONICAL_MENTION_TOKEN_RE } from '../../../../shared/rich-document/mentions/canonical-mention-token';
import {
  activityMentionPayloadFromTokenMatch,
  buildWhiteboardActivityMentionToken,
  WHITEBOARD_MENTION_TOKEN_RE,
} from '../../../../shared/rich-document/mentions/mention-markdown';
import type { ActivityMentionPayload } from '../../../../shared/rich-document/mentions/mention-types';
import type { MacroBlock, WikiMacroToken } from '../types';
import {
  MacroCategory,
  type MacroConfigProps,
  type MacroDefinition,
  type MacroProvider,
  type MacroRenderProps,
} from './macro-definition';
import {
  LAYOUT_PRESETS,
  isLayoutPreset,
  parseLayoutMacroBody,
  parseLayoutRatio,
  serializeLayoutMacroBody,
} from '../layout/wiki-layout-contract';

function makeMacroBlock(
  token: WikiMacroToken,
  version: number
): MacroBlock {
  return {
    id: '',
    position: 0,
    type: 'macro',
    macroType: token.macroType,
    attributes: token.attributes,
    body: token.body,
    raw: token.raw,
    definitionVersion: version,
  };
}

function serializeAttributes(attributes: Record<string, string>) {
  return Object.entries(attributes)
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${key}="${value.replace(/"/g, '&quot;')}"`)
    .join(' ');
}

function serializeVoidMacro(type: string, attributes: Record<string, string>) {
  const attrs = serializeAttributes(attributes);
  return attrs ? `{{${type} ${attrs}}}` : `{{${type}}}`;
}

function serializeBodyMacro(type: string, attributes: Record<string, string>, body = '') {
  const attrs = serializeAttributes(attributes);
  const open = attrs ? `{{${type} ${attrs}}}` : `{{${type}}}`;
  return `${open}${body}{{/${type}}}`;
}

const configurePlaceholder = ({ block }: { block: MacroBlock }) => (
  <p style={{ fontSize: 13, color: '#667085' }}>
    Configure {block.macroType} attributes in the Markdown tab for this slice.
  </p>
);

function activityMentionPayloadFromRawToken(raw?: string): ActivityMentionPayload | null {
  if (!raw) return null;
  const re = new RegExp(WHITEBOARD_MENTION_TOKEN_RE.source);
  const match = re.exec(raw);
  return match ? activityMentionPayloadFromTokenMatch(match) : null;
}

function serializeActivityMention(block: MacroBlock) {
  const payload = activityMentionPayloadFromRawToken(block.raw);
  return payload ? buildWhiteboardActivityMentionToken(payload) : block.raw ?? '{{nogira-mention}}';
}

function parseCanonicalMentionRaw(raw?: string): { kind: 'user' | 'activity'; targetId: string } | null {
  if (!raw) return null;
  const m = new RegExp(`^${CANONICAL_MENTION_TOKEN_RE.source}$`).exec(raw.trim());
  if (!m) return null;
  return { kind: m[1] as 'user' | 'activity', targetId: m[2] };
}

function ActivityMentionMacroBlock({
  block,
  onOpenActivity,
}: {
  block: MacroBlock;
  onOpenActivity?: (activityId: string, workspaceId: string) => void;
}) {
  const canonical = parseCanonicalMentionRaw(block.raw);
  if (canonical?.kind === 'user') {
    return <InlineUserMentionPillResolved userId={canonical.targetId} />;
  }
  if (canonical?.kind === 'activity') {
    return (
      <InlineActivityReferenceCardResolved
        activityId={canonical.targetId}
        keyLabel="Activity"
        title="…"
      />
    );
  }

  const payload = activityMentionPayloadFromRawToken(block.raw);

  if (!payload) {
    return (
      <div className="wiki-macro-unknown" data-macro-type="nogira-mention">
        Unknown activity mention
      </div>
    );
  }

  return (
    <InlineActivityReferenceCardResolved
      activityId={payload.activityId}
      keyLabel={payload.key}
      title={payload.title}
      workspaceId={payload.workspaceId}
      activityTypeIcon={payload.activityTypeIcon}
      activityTypeColor={payload.activityTypeColor}
      statusName={payload.status}
      statusCategory={payload.statusCategory}
      statusColor={payload.statusColor}
      onClick={
        onOpenActivity
          ? () => onOpenActivity(payload.activityId || payload.key, payload.workspaceId)
          : undefined
      }
    />
  );
}

const tocDefinition: MacroDefinition = {
  type: 'toc',
  version: 1,
  parse: (token) => makeMacroBlock(token, 1),
  serialize: (block) => serializeVoidMacro('toc', block.attributes),
  render({ context, isEditing, onConfigure }: MacroRenderProps) {
    return (
      <TocMacro
        markdown={context.markdown}
        isEditing={isEditing}
        onConfigure={onConfigure}
      />
    );
  },
  configure: configurePlaceholder,
  supportsBody: () => false,
  icon: () => <List size={16} />,
  displayName: () => 'Table of contents',
  category: () => MacroCategory.NAVIGATION,
  description: () => 'Show headings from this wiki page.',
  defaultAttributes: () => ({}),
  slashMetadata: () => ({ keywords: ['toc', 'contents', 'table'], order: 10 }),
};

const calloutDefinition: MacroDefinition = {
  type: 'callout',
  version: 1,
  parse: (token) => makeMacroBlock(token, 1),
  serialize: (block) => serializeBodyMacro('callout', block.attributes, block.body ?? ''),
  render({ block, isEditing, onConfigure, onUpdate }: MacroRenderProps) {
    return (
      <CalloutMacro
        type={block.attributes.type}
        content={block.body ?? ''}
        isEditing={isEditing}
        onConfigure={onConfigure}
        onContentChange={(body) => onUpdate?.({ body })}
      />
    );
  },
  configure: configurePlaceholder,
  supportsBody: () => true,
  icon: () => <MessageSquareWarning size={16} />,
  displayName: () => 'Callout',
  category: () => MacroCategory.CONTENT,
  description: () => 'Highlight information, warnings, decisions, success, or tips.',
  defaultAttributes: () => ({ type: 'info' }),
  slashMetadata: () => ({ keywords: ['callout', 'info', 'warning', 'decision'], order: 20 }),
};

const childPagesDefinition: MacroDefinition = {
  type: 'child-pages',
  version: 1,
  parse: (token) => makeMacroBlock(token, 1),
  serialize: (block) => serializeVoidMacro('child-pages', block.attributes),
  render({ block, context, isEditing, onConfigure, onUpdate }: MacroRenderProps) {
    return (
      <ChildPagesMacro
        children={context.childNodes}
        depth={parseChildPagesDepth(block.attributes.depth)}
        initialView={(block.attributes.view as 'cards' | 'list' | 'gallery') || 'cards'}
        isEditing={isEditing}
        onConfigure={onConfigure}
        onViewChange={(view) => onUpdate?.({ attributes: { ...block.attributes, view } })}
        onNavigate={context.onNavigate}
      />
    );
  },
  configure: configurePlaceholder,
  supportsBody: () => false,
  icon: () => <FolderTree size={16} />,
  displayName: () => 'Child pages',
  category: () => MacroCategory.NAVIGATION,
  description: () => 'Show child pages for the current page.',
  defaultAttributes: () => ({ depth: '2', view: 'cards' }),
  slashMetadata: () => ({ keywords: ['child', 'children', 'pages'], order: 30 }),
};

const attachmentsListDefinition: MacroDefinition = {
  type: 'attachments-list',
  version: 1,
  parse: (token) => makeMacroBlock(token, 1),
  serialize: (block) => serializeVoidMacro('attachments-list', block.attributes),
  render({ context, isEditing, onConfigure }: MacroRenderProps) {
    return (
      <AttachmentsListMacro
        attachments={context.attachments}
        isEditing={isEditing}
        onConfigure={onConfigure}
        onDownload={context.onDownloadAttachment}
      />
    );
  },
  configure: configurePlaceholder,
  supportsBody: () => false,
  icon: () => <FileText size={16} />,
  displayName: () => 'Attachments list',
  category: () => MacroCategory.CONTENT,
  description: () => 'Show attachments for this page.',
  defaultAttributes: () => ({}),
  slashMetadata: () => ({ keywords: ['attachments', 'files'], order: 40 }),
};

const activityListDefinition: MacroDefinition = {
  type: 'activity-list',
  version: 1,
  parse: (token) => makeMacroBlock(token, 1),
  serialize: (block) => serializeVoidMacro('activity-list', block.attributes),
  render({ context, isEditing, onConfigure }: MacroRenderProps) {
    return (
      <ActivityListMacro
        pageId={context.pageId}
        isEditing={isEditing}
        onConfigure={onConfigure}
        onOpenActivity={context.onOpenActivity}
      />
    );
  },
  configure: configurePlaceholder,
  supportsBody: () => false,
  icon: () => <Bell size={16} />,
  displayName: () => 'Activity list',
  category: () => MacroCategory.REPORTING,
  description: () => 'Show activities linked to this wiki page.',
  defaultAttributes: () => ({}),
  slashMetadata: () => ({ keywords: ['activity', 'activities', 'work'], order: 50 }),
};

const activityMentionDefinition: MacroDefinition = {
  type: 'nogira-mention',
  version: 1,
  parse: (token) => makeMacroBlock(token, 1),
  serialize: serializeActivityMention,
  render({ block, context }: MacroRenderProps) {
    return (
      <ActivityMentionMacroBlock
        block={block}
        onOpenActivity={context.onOpenActivity}
      />
    );
  },
  configure: configurePlaceholder,
  supportsBody: () => false,
  icon: () => <Bell size={16} />,
  displayName: () => 'Activity mention',
  category: () => MacroCategory.CONTENT,
  description: () => 'Render a linked NoGira activity mention token.',
  defaultAttributes: () => ({}),
  slashMetadata: () => ({ keywords: ['mention', 'activity'], order: 999 }),
  includeInSlashMenu: false,
};

function LayoutConfigure({ block, onChange }: MacroConfigProps) {
  const preset = isLayoutPreset(block.attributes.preset) ? block.attributes.preset : '50/50';
  return (
    <label className="wiki-layout-preset-label">
      Column preset
      <select
        className="wiki-layout-preset-select"
        value={preset}
        onChange={(e) => {
          const next = e.target.value;
          if (!isLayoutPreset(next)) return;
          onChange({ attributes: { ...block.attributes, version: '1', preset: next } });
        }}
      >
        {LAYOUT_PRESETS.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>
    </label>
  );
}

const layoutDefinition: MacroDefinition = {
  type: 'layout',
  version: 1,
  parse: (token) => {
    const parsed = parseLayoutMacroBody(token.attributes, token.body ?? '');
    if (!parsed.ok) {
      return {
        ...makeMacroBlock(token, 1),
        attributes: { ...token.attributes, __unsupported: '1' },
      };
    }
    const ratio = parseLayoutRatio(parsed.preset, token.attributes.ratio);
    return makeMacroBlock(
      {
        ...token,
        attributes: {
          version: '1',
          preset: parsed.preset,
          ...(ratio != null ? { ratio: String(ratio) } : {}),
        },
        body: `\n${serializeLayoutMacroBody(parsed.payload)}\n`,
      },
      1
    );
  },
  serialize: (block) => {
    // Preserve unknown/invalid layouts byte-stably via original raw when present.
    if (block.attributes.__unsupported === '1' && block.raw) {
      return block.raw;
    }
    const preset = isLayoutPreset(block.attributes.preset) ? block.attributes.preset : '50/50';
    const ratio = parseLayoutRatio(preset, block.attributes.ratio);
    return serializeBodyMacro(
      'layout',
      {
        version: block.attributes.version || '1',
        preset,
        ...(ratio != null ? { ratio: String(ratio) } : {}),
      },
      block.body ?? ''
    );
  },
  render() {
    // Actual UI is rendered by WikiMacroBlock (avoids CSS imports in Node unit tests).
    return <div className="wiki-layout-host" data-wiki-layout-host />;
  },
  configure: (props) => <LayoutConfigure {...props} />,
  supportsBody: () => true,
  icon: () => <Columns2 size={16} />,
  displayName: () => 'Columns',
  category: () => MacroCategory.CONTENT,
  description: () => 'Arrange content in one, two, or three columns.',
  defaultAttributes: () => ({ version: '1', preset: '50/50' }),
  slashMetadata: () => ({ keywords: ['layout', 'columns', 'grid'], order: 55 }),
  // Columns are configured per section (row Columns icon), not inserted as a component.
  includeInSlashMenu: false,
};

export const builtinMacroProvider: MacroProvider = {
  id: 'builtin',
  getMacros: () => [
    tocDefinition,
    calloutDefinition,
    childPagesDefinition,
    attachmentsListDefinition,
    activityListDefinition,
    activityMentionDefinition,
    layoutDefinition,
  ],
};
