import { createContext, type ReactNode } from 'react';
import type { WikiTreeNode } from '../../api/wiki-api';
import type { WikiAttachment } from '../../api/wiki-attachments-api';

export type WikiLayoutColumnEditorProps = {
  /** Stable per column instance; changes force a fresh nested editor. */
  columnKey: string;
  initialMarkdown: string;
  onMarkdownChange: (markdown: string) => void;
};

/**
 * Provided by the top-level edit-mode WikiBlockEditor so layout columns can host a nested
 * block editor without WikiLayoutBlock importing the editor (keeps Toast out of View).
 */
export type WikiLayoutEditContextValue = {
  renderColumnEditor: (props: WikiLayoutColumnEditorProps) => ReactNode;
};

export const WikiLayoutEditContext = createContext<WikiLayoutEditContextValue | null>(null);

/** View-mode callbacks so column content behaves like top-level content. */
export type WikiLayoutViewContextValue = {
  childNodes?: WikiTreeNode[];
  attachments?: WikiAttachment[];
  onImageClick?: (src: string) => void;
  onDiagramOpen?: (source: string) => void;
  onDownloadAttachment?: (attachmentId: string) => void;
  onOpenActivity?: (activityId: string, workspaceId: string) => void;
};

export const WikiLayoutViewContext = createContext<WikiLayoutViewContextValue>({});
