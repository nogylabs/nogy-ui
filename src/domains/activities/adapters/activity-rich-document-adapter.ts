import type { RichDocumentHostAdapter } from '../../../shared/rich-document/types';
import {
  downloadActivityAttachmentBlob,
  listActivityAttachments,
  uploadActivityAttachment,
} from '../attachments/activity-attachments-api';
import { activityPersistSrcForAttachment } from '../utils/activity-image-markdown';

const apiBase = () =>
  (window as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_?.REACT_APP_API_BASE_URL ||
  'http://localhost:4003';

export function createActivityRichDocumentAdapter(activityId: string): RichDocumentHostAdapter {
  return {
    hostKind: 'activity',
    canEdit: true,
    canView: true,
    async listAttachments() {
      const items = await listActivityAttachments(activityId);
      return items
        .filter((a) => a.mimeType.startsWith('image/'))
        .map((a) => ({
          attachmentId: a.attachmentId,
          fileName: a.fileName,
          mimeType: a.mimeType,
          persistSrc: activityPersistSrcForAttachment(activityId, a.attachmentId),
        }));
    },
    async uploadAttachment(file: File) {
      const created = await uploadActivityAttachment(activityId, file);
      return {
        attachmentId: created.attachmentId,
        persistSrc: activityPersistSrcForAttachment(activityId, created.attachmentId),
      };
    },
    resolveEditorUrl(persistSrc: string) {
      const base = apiBase().replace(/\/$/, '');
      const trimmed = persistSrc.trim();
      if (/^https?:\/\//i.test(trimmed)) return trimmed;
      return `${base}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
    },
    async fetchBlob(persistSrc: string) {
      const m =
        /\/api\/activities\/([0-9a-f-]{36})\/attachments\/([0-9a-f-]{36})\/download/i.exec(
          persistSrc,
        );
      if (!m) throw new Error('Invalid activity attachment URL');
      const { blob } = await downloadActivityAttachmentBlob(m[1], m[2]);
      return blob;
    },
  };
}
