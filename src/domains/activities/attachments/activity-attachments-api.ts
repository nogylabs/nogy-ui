export type ActivityAttachment = {
  attachmentId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  uploadedBy: { id: string; name: string };
  canDelete: boolean;
};

const apiBase = () => (window as any)._env_?.REACT_APP_API_BASE_URL || '';

const authHeadersJson = () => {
  const token = localStorage.getItem('token');
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
};

const authHeadersOnly = () => {
  const token = localStorage.getItem('token');
  return {
    Authorization: `Bearer ${token}`,
  };
};

export async function listActivityAttachments(activityId: string): Promise<ActivityAttachment[]> {
  const response = await fetch(`${apiBase()}/api/activities/${activityId}/attachments`, {
    headers: authHeadersJson(),
  });
  if (!response.ok) {
    throw new Error('Failed to fetch attachments');
  }
  const data = await response.json();
  return Array.isArray(data.items) ? data.items : [];
}

export async function uploadActivityAttachment(activityId: string, file: File): Promise<ActivityAttachment> {
  const token = localStorage.getItem('token');
  const body = new FormData();
  body.append('file', file, file.name);

  const response = await fetch(`${apiBase()}/api/activities/${activityId}/attachments`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body,
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as any).error || 'Failed to upload attachment');
  }

  return response.json();
}

export async function deleteActivityAttachment(activityId: string, attachmentId: string): Promise<void> {
  const response = await fetch(`${apiBase()}/api/activities/${activityId}/attachments/${attachmentId}`, {
    method: 'DELETE',
    headers: authHeadersJson(),
  });
  if (!response.ok) {
    throw new Error('Failed to delete attachment');
  }
}

function parseContentDispositionFilename(disposition: string): string | null {
  if (!disposition) return null;
  const utf8 = /filename\*=UTF-8''([^;\n]+)/i.exec(disposition);
  if (utf8?.[1]) {
    const raw = utf8[1].trim();
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }
  const quoted = /filename="((?:[^"\\]|\\.)*)"/i.exec(disposition);
  if (quoted?.[1]) return quoted[1].replace(/\\"/g, '"');
  const unquoted = /filename=([^;\n]+)/i.exec(disposition);
  if (unquoted?.[1]) return unquoted[1].trim().replace(/^"|"$/g, '');
  return null;
}

export async function downloadActivityAttachmentBlob(
  activityId: string,
  attachmentId: string,
  fallbackFileName?: string,
): Promise<{ blob: Blob; fileName: string }> {
  const response = await fetch(
    `${apiBase()}/api/activities/${activityId}/attachments/${attachmentId}/download`,
    { headers: authHeadersOnly() },
  );
  if (!response.ok) {
    throw new Error('Failed to download attachment');
  }
  const disposition = response.headers.get('Content-Disposition') || '';
  const fromHeader = parseContentDispositionFilename(disposition);
  const trimmedFallback = fallbackFileName?.trim();
  const fileName =
    (trimmedFallback && trimmedFallback.length > 0 ? trimmedFallback : null) ||
    (fromHeader && fromHeader.length > 0 ? fromHeader : null) ||
    'download';
  const blob = await response.blob();
  return { blob, fileName };
}

export async function fetchActivityAttachmentPreviewBlob(
  activityId: string,
  attachmentId: string,
): Promise<Blob> {
  const response = await fetch(
    `${apiBase()}/api/activities/${activityId}/attachments/${attachmentId}/preview`,
    { headers: authHeadersOnly() },
  );
  if (!response.ok) {
    throw new Error('Failed to load preview');
  }
  return response.blob();
}

export function isPreviewableAttachment(mime: string): boolean {
  if (!mime) return false;
  const m = mime.toLowerCase();
  return m.startsWith('image/') || m === 'application/pdf';
}
