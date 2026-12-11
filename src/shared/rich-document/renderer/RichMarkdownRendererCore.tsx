import type { ComponentProps, ReactNode } from 'react';
import type { Element } from 'hast';
import ReactMarkdown from 'react-markdown';
import {
  isExternalHref,
  richDocumentRehypePlugins,
  richDocumentRemarkPlugins,
} from './rich-document-sanitize';
import { isAllowedExternalImageSrc } from '../serializer/image-markdown-helpers';
import MermaidRenderer from '../mermaid/MermaidRenderer';
import InlineActivityReferenceCardResolved from '../mentions/InlineActivityReferenceCardResolved';
import InlineUserMentionPillResolved from '../mentions/InlineUserMentionPillResolved';
import { activityMentionTokensToViewSpans } from '../mentions/mention-markdown';
import MentionWikiCard from '../mentions/MentionWikiCard';
import MentionWhiteboardCard from '../mentions/MentionWhiteboardCard';
import type { ActivityMentionPayload } from '../mentions/mention-types';
import {
  mergeTitleIntoMentionPayload,
  parseActivityMentionHref,
  parsePlainActivityMentionLink,
} from '../mentions/mention-href-codec';

export type RichMarkdownImageCropProps = {
  cropX?: string | number;
  cropY?: string | number;
  cropWidth?: string | number;
  cropHeight?: string | number;
};

export type RichMarkdownImageViewContext = {
  resolvedSrc: string;
  srcStr: string;
  node: Element | undefined;
  alt: string | undefined;
  width: string | number | undefined;
  height: string | number | undefined;
  cropProps: RichMarkdownImageCropProps;
  onImageClick?: (src: string) => void;
};

type Props = {
  markdown: string;
  className?: string;
  contentClassName?: string;
  emptyPlaceholder?: string;
  resolveImageSrcForView: (src: string, node: Element | undefined) => string | null;
  renderAuthenticatedImage: (ctx: RichMarkdownImageViewContext) => ReactNode;
  onImageClick?: (src: string) => void;
  onActivityMentionClick?: (payload: {
    activityId: string;
    key: string;
    workspaceId: string;
  }) => void;
  onUserMentionClick?: (payload: { userId: string }) => void;
  onWikiMentionClick?: (payload: { pageId: string; workspaceId: string }) => void;
  onWhiteboardMentionClick?: (payload: {
    whiteboardId: string;
    workspaceId: string;
  }) => void;
};

export function hastDataAttr(node: Element | undefined, name: string): string | undefined {
  if (!node?.properties) return undefined;
  const props = node.properties;
  const camel = name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
  const raw = props[name] ?? props[camel];
  if (Array.isArray(raw)) return String(raw[0]);
  if (typeof raw === 'string') return raw;
  if (typeof raw === 'number') return String(raw);
  return undefined;
}

/** Prefer `data-nogy-*`; fall back to legacy `data-nogira-*` for one release. */
export function hastBrandDataAttr(node: Element | undefined, nogyName: string): string | undefined {
  const legacy = nogyName.replace(/^data-nogy-/, 'data-nogira-');
  return hastDataAttr(node, nogyName) ?? (legacy !== nogyName ? hastDataAttr(node, legacy) : undefined);
}

export default function RichMarkdownRendererCore({
  markdown,
  className,
  contentClassName = 'wiki-content wiki-markdown-view',
  emptyPlaceholder = '_Empty_',
  resolveImageSrcForView,
  renderAuthenticatedImage,
  onImageClick,
  onActivityMentionClick,
  onUserMentionClick,
  onWikiMentionClick,
  onWhiteboardMentionClick,
}: Props) {
  const rootClass = [contentClassName, className].filter(Boolean).join(' ');
  const viewMarkdown = activityMentionTokensToViewSpans(markdown);

  const renderImg = (
    node: Element | undefined,
    src: string | undefined,
    alt: string | undefined,
    width: string | number | undefined,
    height: string | number | undefined,
  ) => {
    if (!src) return null;
    const srcStr = String(src);
    const resolved = resolveImageSrcForView(srcStr, node);
    if (!resolved) return null;

    const cropProps = {
      cropX: hastBrandDataAttr(node, 'data-nogy-crop-x'),
      cropY: hastBrandDataAttr(node, 'data-nogy-crop-y'),
      cropWidth: hastBrandDataAttr(node, 'data-nogy-crop-width'),
      cropHeight: hastBrandDataAttr(node, 'data-nogy-crop-height'),
    };

    const ctx: RichMarkdownImageViewContext = {
      resolvedSrc: resolved,
      srcStr,
      node,
      alt,
      width,
      height,
      cropProps,
      onImageClick,
    };

    const auth = renderAuthenticatedImage(ctx);
    if (auth != null) return auth;

    if (isAllowedExternalImageSrc(resolved)) {
      return (
        <img
          src={resolved}
          alt={alt ?? ''}
          width={width}
          height={height}
          loading="lazy"
          style={{
            maxWidth: '100%',
            height: 'auto',
            cursor: onImageClick ? 'zoom-in' : undefined,
          }}
          onClick={
            onImageClick
              ? (e) => {
                  e.preventDefault();
                  onImageClick(resolved);
                }
              : undefined
          }
        />
      );
    }

    return null;
  };

  const renderActivityMention = (node: Element | undefined, legacyBlock = false) => {
    const activityId = hastDataAttr(node, 'data-activity-id');
    const key = hastDataAttr(node, 'data-activity-key');
    const title = hastDataAttr(node, 'data-activity-title');
    const workspaceId = hastDataAttr(node, 'data-workspace-id');
    const activityTypeIcon = hastDataAttr(node, 'data-activity-type-icon');
    const activityTypeColor = hastDataAttr(node, 'data-activity-type-color');
    const statusName = hastDataAttr(node, 'data-status');
    const statusCategory = hastDataAttr(node, 'data-status-category');
    const statusColor = hastDataAttr(node, 'data-status-color');
    if (!activityId) return null;
    // Canonical tokens may only carry activityId — resolve live card snapshot.
    if (!key || !title || !workspaceId) {
      return (
        <InlineActivityReferenceCardResolved
          activityId={activityId}
          keyLabel={key || '…'}
          title={title || 'Activity'}
          workspaceId={workspaceId}
          activityTypeIcon={activityTypeIcon || undefined}
          activityTypeColor={activityTypeColor || undefined}
          statusName={statusName || undefined}
          statusCategory={statusCategory || undefined}
          statusColor={statusColor || undefined}
          block={legacyBlock}
          onClick={
            onActivityMentionClick
              ? () =>
                  onActivityMentionClick({
                    activityId,
                    key: key || activityId,
                    workspaceId: workspaceId || '',
                  })
              : undefined
          }
        />
      );
    }
    return renderActivityMentionPayload(
      {
        kind: 'activity',
        activityId,
        key,
        title,
        workspaceId,
        activityTypeIcon: activityTypeIcon || undefined,
        activityTypeColor: activityTypeColor || undefined,
        status: statusName || undefined,
        statusCategory: statusCategory || undefined,
        statusColor: statusColor || undefined,
      },
      legacyBlock,
    );
  };

  const renderUserMention = (node: Element | undefined) => {
    const userId = hastDataAttr(node, 'data-user-id');
    if (!userId) return null;
    return (
      <InlineUserMentionPillResolved
        userId={userId}
        onClick={onUserMentionClick ? () => onUserMentionClick({ userId }) : undefined}
      />
    );
  };

  const renderActivityMentionPayload = (payload: ActivityMentionPayload, legacyBlock = false) => (
    <InlineActivityReferenceCardResolved
      activityId={payload.activityId || undefined}
      keyLabel={payload.key}
      title={payload.title}
      workspaceId={payload.workspaceId}
      activityTypeIcon={payload.activityTypeIcon}
      activityTypeColor={payload.activityTypeColor}
      statusName={payload.status || undefined}
      statusCategory={payload.statusCategory || undefined}
      statusColor={payload.statusColor || undefined}
      block={legacyBlock}
      onClick={
        onActivityMentionClick
          ? () =>
              onActivityMentionClick({
                activityId: payload.activityId || payload.key,
                key: payload.key,
                workspaceId: payload.workspaceId,
              })
          : undefined
      }
    />
  );

  const flattenLinkText = (children: ReactNode): string => {
    if (typeof children === 'string') return children;
    if (Array.isArray(children)) return children.map(flattenLinkText).join('');
    return '';
  };

  return (
    <div className={rootClass}>
      <ReactMarkdown
        remarkPlugins={richDocumentRemarkPlugins}
        rehypePlugins={
          richDocumentRehypePlugins as unknown as ComponentProps<typeof ReactMarkdown>['rehypePlugins']
        }
        components={{
          pre: ({ children }) => <div className="wiki-pre-wrap">{children}</div>,
          code: ({ className: codeClass, children }) => {
            const lang = /language-(\w+)/.exec(codeClass ?? '')?.[1];
            if (lang === 'mermaid') {
              const source = String(children).replace(/\n$/, '');
              return <MermaidRenderer source={source} />;
            }
            return <code className={codeClass}>{children}</code>;
          },
          figure: ({ className: figureClass, children }) => (
            <figure className={figureClass}>{children}</figure>
          ),
          img: ({ node, src, alt, width, height }) =>
            renderImg(node, src, alt, width, height),
          a: ({ href, node, children }) => {
            const url = href ?? '';
            const linkText = flattenLinkText(children);
            const fromHref = parseActivityMentionHref(url);
            const fromPlain = fromHref ? null : parsePlainActivityMentionLink(url, linkText);
            const payload = fromHref
              ? mergeTitleIntoMentionPayload(fromHref, linkText)
              : fromPlain
                ? mergeTitleIntoMentionPayload(fromPlain, linkText)
                : null;
            if (payload) {
              return renderActivityMentionPayload(payload, false);
            }
            if (hastBrandDataAttr(node, 'data-nogy-mention') === 'activity') {
              return renderActivityMention(node, false);
            }
            if (isExternalHref(url)) {
              return (
                <a href={url} target="_blank" rel="noopener noreferrer">
                  {children}
                </a>
              );
            }
            return <a href={url}>{children}</a>;
          },
          span: ({ node, children }) => {
            const mentionKind = hastBrandDataAttr(node, 'data-nogy-mention');
            if (mentionKind === 'activity') {
              return renderActivityMention(node, false);
            }
            if (mentionKind === 'user') {
              return renderUserMention(node);
            }
            return <span>{children}</span>;
          },
          div: ({ node }) => {
            const mentionKind = hastBrandDataAttr(node, 'data-nogy-mention');
            if (mentionKind === 'activity') {
              return renderActivityMention(node, true);
            }
            if (mentionKind === 'user') {
              return renderUserMention(node);
            }
            if (mentionKind === 'wiki') {
              const pageId = hastDataAttr(node, 'data-page-id');
              const title = hastDataAttr(node, 'data-page-title');
              const workspaceId = hastDataAttr(node, 'data-workspace-id');
              if (!pageId || !title || !workspaceId) return null;
              return (
                <MentionWikiCard
                  pageId={pageId}
                  title={title}
                  workspaceId={workspaceId}
                  onClick={
                    onWikiMentionClick
                      ? () => onWikiMentionClick({ pageId, workspaceId })
                      : undefined
                  }
                />
              );
            }
            if (mentionKind === 'whiteboard') {
              const whiteboardId = hastDataAttr(node, 'data-whiteboard-id');
              const title = hastDataAttr(node, 'data-whiteboard-title');
              const workspaceId = hastDataAttr(node, 'data-workspace-id');
              if (!whiteboardId || !title || !workspaceId) return null;
              return (
                <MentionWhiteboardCard
                  whiteboardId={whiteboardId}
                  title={title}
                  workspaceId={workspaceId}
                  onClick={
                    onWhiteboardMentionClick
                      ? () => onWhiteboardMentionClick({ whiteboardId, workspaceId })
                      : undefined
                  }
                />
              );
            }
            return null;
          },
        }}
      >
        {viewMarkdown || emptyPlaceholder}
      </ReactMarkdown>
    </div>
  );
}
