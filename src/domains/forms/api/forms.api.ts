export function formsApiBase(): string {
  return (window as unknown as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_?.REACT_APP_API_BASE_URL ?? '';
}

function headers(): HeadersInit {
  const token = localStorage.getItem('token');
  return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}

async function send<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${formsApiBase()}${path}`, { ...init, headers: headers(), credentials: 'include' });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string }).error || `Request failed (${res.status})`);
  return body as T;
}

export type FormFieldDraft = {
  fieldId: string;
  key: string;
  type: string;
  position: number;
  label: string;
  sourceName: string;
  helpText: string;
  required: boolean;
  optionIds: string[];
  options: Array<{ id: string; label: string }>;
};

export type FormDraft = {
  id: string;
  code: string;
  name: string;
  description: string;
  access: 'INTERNAL' | 'PUBLIC';
  status: string;
  configVersion: number;
  activityTypeId: string;
  bannerColor: string;
  hasLogo: boolean;
  defaultCreatorUserId: string;
  defaultAssigneeUserId: string;
  allowRepeatSubmissions: boolean;
  allowRegistration: boolean;
  thirdPartySharingEnabled: boolean;
  thirdPartySharingParties: string;
  thirdPartySharingPurpose: string;
  successMessage: string;
  errorMessage: string;
  unavailableMessage: string;
  confirmationBody: string;
  fields: FormFieldDraft[];
};

export function listForms(workspaceId?: string) {
  const query = workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : '';
  return send<{ forms: Array<Record<string, unknown>> }>(`/api/admin/forms${query}`);
}

export function getForm(id: string) {
  return send<{ form: any }>(`/api/admin/forms/${id}`);
}

export function createForm(input: { workspaceId: string; activityTypeId: string; name: string }) {
  return send<{ form: any }>('/api/admin/forms', { method: 'POST', body: JSON.stringify(input) });
}

export function saveForm(id: string, draft: FormDraft) {
  return send<{ form: any }>(`/api/admin/forms/${id}`, {
    method: 'PUT',
    body: JSON.stringify({
      expectedConfigVersion: draft.configVersion,
      name: draft.name,
      description: draft.description,
      bannerColor: draft.bannerColor || null,
      activityTypeId: draft.activityTypeId,
      access: draft.access,
      defaultCreatorUserId: draft.defaultCreatorUserId || null,
      defaultAssigneeUserId: draft.defaultAssigneeUserId || null,
      allowRepeatSubmissions: draft.allowRepeatSubmissions,
      allowRegistration: draft.allowRegistration,
      thirdPartySharingEnabled: draft.thirdPartySharingEnabled,
      thirdPartySharingParties: draft.thirdPartySharingParties,
      thirdPartySharingPurpose: draft.thirdPartySharingPurpose,
      successMessage: draft.successMessage,
      errorMessage: draft.errorMessage,
      unavailableMessage: draft.unavailableMessage,
      confirmationBody: draft.confirmationBody,
      fields: draft.fields.map((field) => ({
        fieldId: field.fieldId,
        position: field.position,
        label: field.label,
        helpText: field.helpText,
        required: field.required,
        optionIds: field.optionIds,
      })),
    }),
  });
}

export function disableForm(id: string) {
  return send<{ form: any }>(`/api/admin/forms/${id}/disable`, { method: 'POST', body: '{}' });
}

export function duplicateForm(id: string) {
  return send<{ form: any }>(`/api/admin/forms/${id}/duplicate`, { method: 'POST', body: '{}' });
}

export function deleteForm(id: string) {
  return send<{ deleted: true }>(`/api/admin/forms/${id}`, { method: 'DELETE' });
}

export function publishForm(id: string) {
  return send<{ form: any }>(`/api/admin/forms/${id}/publish`, { method: 'POST', body: '{}' });
}

/** Re-enable a DISABLED form by publishing (Core clears disabledReason → PUBLISHED). */
export function enableForm(id: string) {
  return publishForm(id);
}

export function previewForm(id: string, expectedConfigVersion: number) {
  return send<{ token: string; code: string }>(`/api/admin/forms/${id}/preview`, {
    method: 'POST',
    body: JSON.stringify({ expectedConfigVersion }),
  });
}

export async function uploadFormLogo(id: string, file: File) {
  const token = localStorage.getItem('token');
  const body = new FormData();
  body.append('file', file);
  const res = await fetch(`${formsApiBase()}/api/admin/forms/${id}/logo`, {
    method: 'POST',
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body,
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((payload as { error?: string }).error || `Request failed (${res.status})`);
}

export async function deleteFormLogo(id: string) {
  await send<{ hasLogo: boolean }>(`/api/admin/forms/${id}/logo`, { method: 'DELETE' });
}

export async function fetchFormLogoObjectUrl(path: string): Promise<string | null> {
  const token = localStorage.getItem('token');
  const res = await fetch(`${formsApiBase()}${path}`, {
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) return null;
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export function loadScreenFields(workspaceId: string, activityTypeId: string) {
  return send<{ fields: any[] }>(
    `/api/admin/forms/screen-fields?workspaceId=${encodeURIComponent(workspaceId)}&activityTypeId=${encodeURIComponent(activityTypeId)}`,
  );
}
