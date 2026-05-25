/**
 * NG-517 P9 — skeleton only.
 * Activity.description must migrate to RichDocumentEditor before new rich-markdown surfaces.
 * Full implementation: future NG plan (activity attachments API).
 */
import type { RichDocumentHostAdapter } from '../../../shared/rich-document/types';

export function createActivityRichDocumentAdapter(_activityId: string): RichDocumentHostAdapter {
  return {
    hostKind: 'activity',
    canEdit: false,
    canView: true,
    async listAttachments() {
      return [];
    },
    async uploadAttachment() {
      throw new Error('Activity rich document adapter not implemented (NG-517 skeleton)');
    },
    resolveEditorUrl(persistSrc: string) {
      return persistSrc;
    },
    async fetchBlob() {
      throw new Error('Activity rich document adapter not implemented (NG-517 skeleton)');
    },
  };
}
