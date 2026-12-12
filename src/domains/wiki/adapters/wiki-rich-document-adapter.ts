import type { RichDocumentHostAdapter } from '../../../shared/rich-document/types';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';
import {
  fetchWikiAttachmentBlob,
  listWikiPageAttachments,
  uploadWikiAttachment,
} from '../api/wiki-attachments-api';

export function createWikiRichDocumentAdapter(pageId: string): RichDocumentHostAdapter {
  return {
    hostKind: 'wiki',
    canEdit: true,
    canView: true,
    async listAttachments() {
      const items = await listWikiPageAttachments(pageId);
      return items
        .filter((a) => a.mimeType.startsWith('image/'))
        .map((a) => ({
          attachmentId: a.attachmentId,
          fileName: a.fileName,
          mimeType: a.mimeType,
          persistSrc: `/api/wiki/attachments/${a.attachmentId}/download?variant=preview`,
        }));
    },
    async uploadAttachment(file: File) {
      const created = await uploadWikiAttachment(pageId, file);
      return {
        attachmentId: created.attachmentId,
        persistSrc: `/api/wiki/attachments/${created.attachmentId}/download?variant=preview`,
      };
    },
    resolveEditorUrl(persistSrc: string) {
      const base =
        getRuntimeApiBase();
      const trimmed = persistSrc.trim();
      if (/^https?:\/\//i.test(trimmed)) return trimmed;
      return `${base.replace(/\/$/, '')}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
    },
    async fetchBlob(persistSrc: string) {
      const m = /\/api\/wiki\/attachments\/([0-9a-f-]{36})\/download/i.exec(persistSrc);
      if (!m) throw new Error('Invalid attachment URL');
      const variant = persistSrc.includes('variant=original') ? 'original' : 'preview';
      return fetchWikiAttachmentBlob(m[1], variant);
    },
  };
}
