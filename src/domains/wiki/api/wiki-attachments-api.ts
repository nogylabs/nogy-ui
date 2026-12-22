export type WikiAttachment = {
  attachmentId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  hasPreview: boolean;
  isImage: boolean;
  uploadedBy: { id: string; name: string };
};

export type WikiSearchHit = {
  canonicalPath?: string;
  pageId: string;
  title: string;
  slug: string;
  snippet: string;
  titleMatch: boolean;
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
  return { Authorization: `Bearer ${token}` };
};

/** In-flight dedupe — React StrictMode remounts otherwise fire ×2 identical GETs (NG-748 / NGB-097). */
const listAttachmentsInflight = new Map<string, Promise<WikiAttachment[]>>();

export async function listWikiPageAttachments(pageId: string): Promise<WikiAttachment[]> {
  const existing = listAttachmentsInflight.get(pageId);
  if (existing) return existing;

  const promise = (async () => {
    const response = await fetch(`${apiBase()}/api/wiki/pages/${pageId}/attachments`, {
      headers: authHeadersJson(),
    });
    if (!response.ok) {
      throw new Error('Failed to fetch wiki attachments');
    }
    const data = await response.json();
    return Array.isArray(data.items) ? (data.items as WikiAttachment[]) : [];
  })();

  listAttachmentsInflight.set(pageId, promise);
  try {
    return await promise;
  } finally {
    listAttachmentsInflight.delete(pageId);
  }
}

export type UploadWikiAttachmentOptions = {
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
};

export function uploadWikiAttachment(
  wikiPageId: string,
  file: File,
  options?: UploadWikiAttachmentOptions
): Promise<WikiAttachment> {
  return new Promise((resolve, reject) => {
    const token = localStorage.getItem('token');
    const xhr = new XMLHttpRequest();
    const form = new FormData();
    form.append('file', file, file.name);
    form.append('wikiPageId', wikiPageId);

    xhr.open('POST', `${apiBase()}/api/wiki/attachments`);
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && options?.onProgress) {
        options.onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as WikiAttachment);
        } catch {
          reject(new Error('Invalid upload response'));
        }
        return;
      }
      try {
        const err = JSON.parse(xhr.responseText);
        reject(new Error((err as { error?: string }).error || 'Failed to upload attachment'));
      } catch {
        reject(new Error('Failed to upload attachment'));
      }
    };

    xhr.onerror = () => reject(new Error('Failed to upload attachment'));
    xhr.onabort = () => reject(new DOMException('Upload cancelled', 'AbortError'));

    if (options?.signal) {
      if (options.signal.aborted) {
        reject(new DOMException('Upload cancelled', 'AbortError'));
        return;
      }
      options.signal.addEventListener('abort', () => xhr.abort());
    }

    xhr.send(form);
  });
}

export function replaceWikiAttachmentContent(
  attachmentId: string,
  file: Blob,
  fileName: string,
  mimeType: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const token = localStorage.getItem('token');
    const xhr = new XMLHttpRequest();
    const form = new FormData();
    form.append('file', file, fileName);

    xhr.open('PUT', `${apiBase()}/api/wiki/attachments/${attachmentId}/content`);
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
        return;
      }
      try {
        const err = JSON.parse(xhr.responseText);
        reject(new Error((err as { error?: string }).error || 'Failed to replace attachment'));
      } catch {
        reject(new Error('Failed to replace attachment'));
      }
    };

    xhr.onerror = () => reject(new Error('Failed to replace attachment'));
    xhr.send(form);
  });
}

export async function deleteWikiAttachment(attachmentId: string): Promise<void> {
  const response = await fetch(`${apiBase()}/api/wiki/attachments/${attachmentId}`, {
    method: 'DELETE',
    headers: authHeadersJson(),
  });
  if (!response.ok) {
    throw new Error('Failed to delete attachment');
  }
}

export function wikiAttachmentDownloadUrl(
  attachmentId: string,
  variant: 'preview' | 'original' = 'preview'
): string {
  return `${apiBase()}/api/wiki/attachments/${attachmentId}/download?variant=${variant}`;
}

export async function fetchWikiAttachmentBlob(
  attachmentId: string,
  variant: 'preview' | 'original' = 'preview'
): Promise<Blob> {
  const response = await fetch(wikiAttachmentDownloadUrl(attachmentId, variant), {
    headers: authHeadersOnly(),
  });
  if (!response.ok) {
    throw new Error('Failed to load attachment');
  }
  return response.blob();
}

export async function downloadWikiAttachmentBlob(
  attachmentId: string,
  fallbackFileName?: string
): Promise<{ blob: Blob; fileName: string }> {
  const response = await fetch(wikiAttachmentDownloadUrl(attachmentId, 'original'), {
    headers: authHeadersOnly(),
  });
  if (!response.ok) {
    throw new Error('Failed to download attachment');
  }
  const disposition = response.headers.get('Content-Disposition') || '';
  const fromHeader = parseContentDispositionFilename(disposition);
  const fileName =
    (fallbackFileName?.trim() ? fallbackFileName.trim() : null) ||
    (fromHeader && fromHeader.length > 0 ? fromHeader : null) ||
    'download';
  const blob = await response.blob();
  return { blob, fileName };
}

function parseContentDispositionFilename(disposition: string): string | null {
  if (!disposition) return null;
  const utf8 = /filename\*=UTF-8''([^;\n]+)/i.exec(disposition);
  if (utf8?.[1]) {
    try {
      return decodeURIComponent(utf8[1].trim());
    } catch {
      return utf8[1].trim();
    }
  }
  const quoted = /filename="((?:[^"\\]|\\.)*)"/i.exec(disposition);
  if (quoted?.[1]) return quoted[1].replace(/\\"/g, '"');
  return null;
}

export async function searchWikiPages(
  workspaceId: string,
  q: string,
  signal?: AbortSignal,
): Promise<WikiSearchHit[]> {
  const params = new URLSearchParams({ workspaceId, q });
  const response = await fetch(`${apiBase()}/api/wiki/search?${params}`, {
    headers: authHeadersJson(),
    signal,
  });
  if (!response.ok) {
    throw new Error('Wiki search failed');
  }
  const data = await response.json();
  return Array.isArray(data.items) ? data.items : [];
}

export function isWikiImageMime(mime: string): boolean {
  return mime.toLowerCase().startsWith('image/');
}
