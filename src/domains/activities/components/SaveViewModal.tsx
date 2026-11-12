import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import UserSelector, { type UserSelectorOption } from '../../../shared/components/UserSelector';
import type { SavedFilterQueryV1, SavedFilterVisibility } from '../../../shared/lib/savedFiltersApi';
import { createSavedFilter, updateSavedFilter } from '../../../shared/lib/savedFiltersApi';
import { getCurrentUser } from '../../../shared/lib/auth';

type ShareMode = 'PRIVATE' | 'PUBLIC' | 'SPECIFIC';

function buildDefaultDescription(query: SavedFilterQueryV1): string {
  const parts: string[] = [];
  const q = (query.q || '').trim();
  if (q) parts.push(`Search: "${q}"`);
  if (query.workspaceIds?.length) parts.push(`Workspaces: ${query.workspaceIds.length}`);
  if (query.typeKeys?.length) parts.push(`Types: ${query.typeKeys.join(', ')}`);
  if (query.statusKeys?.length) parts.push(`Statuses: ${query.statusKeys.join(', ')}`);
  if (query.assigneeIds?.length) parts.push(`Assignees: ${query.assigneeIds.length}`);
  if (query.reporterIds?.length) parts.push(`Reporters: ${query.reporterIds.length}`);
  return parts.length ? parts.join(' · ') : 'All activities';
}

export default function SaveViewModal({
  open,
  onClose,
  onSaved,
  users,
  queryJson,
  columnsJson,
  existing,
}: {
  open: boolean;
  onClose: () => void;
  onSaved?: (saved: { id: string; canonicalUrl: string; updatedAt: string }) => void;
  users: UserSelectorOption[];
  queryJson: SavedFilterQueryV1;
  columnsJson?: unknown;
  existing?: {
    id: string;
    name: string;
    description?: string | null;
    visibility: SavedFilterVisibility;
    sharedWithUserIds?: string[];
  };
}) {
  const currentUser = getCurrentUser();
  const canPublic = currentUser?.globalRole === 'SYSTEM_ADMIN';

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [shareMode, setShareMode] = useState<ShareMode>('PRIVATE');
  const [sharedUserIds, setSharedUserIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(existing?.name || '');
    setDescription(existing?.description || buildDefaultDescription(queryJson));
    setShareMode(
      existing?.visibility === 'ALL_USERS' ? 'PUBLIC' : existing?.visibility === 'SHARED' ? 'SPECIFIC' : 'PRIVATE',
    );
    setSharedUserIds(existing?.sharedWithUserIds || []);
    setSaving(false);
    setError(null);
  }, [open, queryJson, existing]);

  const visibility: SavedFilterVisibility = useMemo(() => {
    if (shareMode === 'PUBLIC') return 'ALL_USERS';
    if (shareMode === 'SPECIFIC') return 'SHARED';
    return 'PRIVATE';
  }, [shareMode]);

  const canSave = useMemo(() => {
    if (!name.trim()) return false;
    if (shareMode === 'PUBLIC' && !canPublic) return false;
    if (shareMode === 'SPECIFIC' && sharedUserIds.length === 0) return false;
    return true;
  }, [name, shareMode, sharedUserIds.length, canPublic]);

  if (!open) return null;

  const submit = async () => {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() ? description.trim() : null,
        visibility,
        queryJson,
        columnsJson,
        selectedFields: null,
        sharedWithUserIds: shareMode === 'SPECIFIC' ? sharedUserIds : [],
      };
      const saved = existing
        ? await updateSavedFilter(existing.id, payload)
        : await createSavedFilter(payload);
      onSaved?.(saved);
      onClose();
    } catch (e: any) {
      console.error(e);
      setError(e?.message || 'Failed to save view');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h3 style={{ fontSize: 18, fontWeight: 800, color: '#111827', margin: 0 }}>
            {existing ? 'Edit view' : 'Save view'}
          </h3>
          <button type="button" onClick={onClose} style={closeBtnStyle} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div style={fieldStyle}>
          <label style={labelStyle}>Filter name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. My bugs in progress"
            style={inputStyle}
            autoFocus
            disabled={saving}
          />
        </div>

        <div style={fieldStyle}>
          <label style={labelStyle}>Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            style={textareaStyle}
            disabled={saving}
          />
          <div style={{ fontSize: 12, color: '#667085', marginTop: 6 }}>
            Default is generated from the current Search state; you can edit it.
          </div>
        </div>

        <div style={fieldStyle}>
          <label style={labelStyle}>Shared with</label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label style={radioRowStyle}>
              <input
                type="radio"
                checked={shareMode === 'PRIVATE'}
                onChange={() => setShareMode('PRIVATE')}
                disabled={saving}
              />
              <span style={radioLabelStyle}>Private</span>
            </label>

            <label style={{ ...radioRowStyle, opacity: canPublic ? 1 : 0.5 }}>
              <input
                type="radio"
                checked={shareMode === 'PUBLIC'}
                onChange={() => setShareMode('PUBLIC')}
                disabled={saving || !canPublic}
              />
              <span style={radioLabelStyle}>Public (all users)</span>
              {!canPublic ? <span style={{ fontSize: 12, color: '#667085' }}>System admin only</span> : null}
            </label>

            <label style={radioRowStyle}>
              <input
                type="radio"
                checked={shareMode === 'SPECIFIC'}
                onChange={() => setShareMode('SPECIFIC')}
                disabled={saving}
              />
              <span style={radioLabelStyle}>Specific users</span>
            </label>
          </div>
        </div>

        {shareMode === 'SPECIFIC' ? (
          <div style={fieldStyle}>
            <label style={labelStyle}>Users</label>
            <UserSelector
              users={users}
              multiple
              allowClear
              placeholder="Select users…"
              value={sharedUserIds}
              onChange={(val) => setSharedUserIds(Array.isArray(val) ? val : val ? [val] : [])}
              disabled={saving}
            />
          </div>
        ) : null}

        {error ? <div style={{ marginTop: 10, color: '#B42318', fontSize: 13 }}>{error}</div> : null}

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 20 }}>
          <button type="button" onClick={onClose} style={cancelBtnStyle} disabled={saving}>
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            style={{
              ...saveBtnStyle,
              opacity: canSave && !saving ? 1 : 0.5,
              cursor: canSave && !saving ? 'pointer' : 'not-allowed',
            }}
            disabled={!canSave || saving}
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'rgba(0, 0, 0, 0.5)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 2000,
};

const modalStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  padding: 24,
  width: '90%',
  maxWidth: 560,
  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.2)',
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: 14,
};

const closeBtnStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 4,
  color: '#667085',
};

const fieldStyle: React.CSSProperties = {
  marginTop: 12,
};

const labelStyle: React.CSSProperties = {
  fontSize: 13,
  color: '#344054',
  fontWeight: 700,
  display: 'block',
  marginBottom: 8,
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 10,
  fontSize: 14,
  outline: 'none',
};

const textareaStyle: React.CSSProperties = {
  ...inputStyle,
  resize: 'vertical',
};

const radioRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
};

const radioLabelStyle: React.CSSProperties = {
  fontSize: 14,
  color: '#344054',
  fontWeight: 600,
};

const cancelBtnStyle: React.CSSProperties = {
  padding: '10px 18px',
  border: '1px solid #EAECF0',
  borderRadius: 10,
  background: 'var(--ng-surface-panel, #fff)',
  color: '#344054',
  fontSize: 14,
  fontWeight: 700,
  cursor: 'pointer',
};

const saveBtnStyle: React.CSSProperties = {
  padding: '10px 18px',
  border: '1px solid #111827',
  borderRadius: 10,
  background: '#111827',
  color: '#fff',
  fontSize: 14,
  fontWeight: 800,
};

