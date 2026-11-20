import { X } from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import { useActivityForm, type CreateActivitySuccessPayload } from '../hooks/useActivityForm';
import type { ScreenField } from '../hooks/useActivityForm';
import { useEffect, useMemo, useRef, useState } from 'react';
import useMediaQuery from '../../../shared/hooks/useMediaQuery';
import { MOBILE_SHELL_MEDIA_QUERY } from '../../../shared/lib/viewportBreakpoints';
import CatalogueFieldSelector from '../../catalogue/components/CatalogueFieldSelector';
import ActivityTypeSelector from './ActivityTypeSelector';
import SprintFieldSelector from './SprintFieldSelector';
import ActionButton from '../../../shared/components/ActionButton';
import UserSelector from '../../../shared/components/UserSelector';
import ActivityRichTextComposer, {
  type ActivityRichTextComposerHandle,
} from './ActivityRichTextComposer';

const CATALOGUE_FIELD_KEYS = new Set(['PRODUCT', 'SERVICE', 'COMPONENT', 'VERSION', 'FIX_VERSION']);

function catalogueSourceForKey(key: string): 'product' | 'service' | 'component' | 'productVersion' {
  if (key === 'PRODUCT') return 'product';
  if (key === 'SERVICE') return 'service';
  if (key === 'COMPONENT') return 'component';
  return 'productVersion';
}

function asIdArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
    } catch {
      return [value];
    }
  }
  return [];
}

type CreateActivityModalProps = {
  open: boolean;
  onClose: () => void;
  onSuccess: (payload: CreateActivitySuccessPayload) => void;
  defaultWorkspaceId?: string;
};

export default function CreateActivityModal({ open, onClose, onSuccess, defaultWorkspaceId }: CreateActivityModalProps) {
  const form = useActivityForm({ open, defaultWorkspaceId, onSuccess, onClose });
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL || '';
  const token = localStorage.getItem('token');
  const parentWrapRef = useRef<HTMLDivElement | null>(null);
  const descriptionEditorRef = useRef<ActivityRichTextComposerHandle>(null);
  const [parentOpen, setParentOpen] = useState(false);
  const [parentQuery, setParentQuery] = useState('');
  const [parentLoading, setParentLoading] = useState(false);
  const [parentItems, setParentItems] = useState<any[]>([]);

  useEffect(() => {
    const onDocMouseDown = (e: MouseEvent) => {
      if (!parentWrapRef.current) return;
      if (!parentWrapRef.current.contains(e.target as Node)) setParentOpen(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, []);

  useEffect(() => {
    if (!parentOpen || !form.selectedWorkspaceId || !form.selectedTypeId) return;
    let cancelled = false;
    setParentLoading(true);
    fetch(
      `${base}/api/workspaces/${form.selectedWorkspaceId}/parent-candidates?childTypeId=${encodeURIComponent(
        form.selectedTypeId
      )}&limit=8&q=${encodeURIComponent(parentQuery)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled) return;
        setParentItems(Array.isArray(data?.items) ? data.items : []);
      })
      .catch(() => {
        if (cancelled) return;
        setParentItems([]);
      })
      .finally(() => {
        if (cancelled) return;
        setParentLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [parentOpen, parentQuery, base, token, form.selectedWorkspaceId, form.selectedTypeId]);

  const isMobileShell = useMediaQuery(MOBILE_SHELL_MEDIA_QUERY);
  const selectedParent = useMemo(() => {
    if (!form.parentId) return null;
    return parentItems.find((i) => i.id === form.parentId) || null;
  }, [form.parentId, parentItems]);

  const renderIcon = (iconName: string | null | undefined, color?: string | null) => {
    if (!iconName) return null;
    const IconComponent = (LucideIcons as any)[iconName];
    if (!IconComponent) return <span>{iconName}</span>;
    return <IconComponent size={16} style={{ color: color || 'currentColor' }} />;
  };

  const catalogueSiblingIds = useMemo(() => {
    const byKey = (key: string) => {
      const sf = form.screenFields.find((row) => row.field.key === key);
      if (!sf) return [] as string[];
      return asIdArray(form.customFieldValues[sf.fieldId]);
    };
    return {
      productIds: byKey('PRODUCT'),
      serviceIds: byKey('SERVICE'),
    };
  }, [form.screenFields, form.customFieldValues]);

  const renderField = (sf: ScreenField) => {
    const field = sf.field;
    const value = form.customFieldValues[sf.fieldId] || '';

    if (field.isSystem) return null;

    if (field.key === 'SPRINT') {
      return (
        <div key={sf.fieldId} style={fieldStyle}>
          <label style={labelStyle}>
            {field.name} {sf.required && <span style={{ color: '#B42318' }}>*</span>}
          </label>
          <SprintFieldSelector
            value={form.sprintFieldValue}
            disabled={!form.selectedWorkspaceId}
            onChange={form.handleSprintFieldChange}
          />
        </div>
      );
    }

    const catalogueKey = field.key === 'FIX_VERSION' ? 'VERSION' : field.key;
    if (CATALOGUE_FIELD_KEYS.has(field.key) || field.settings?.catalogueField) {
      const source = catalogueSourceForKey(catalogueKey);
      const ids = asIdArray(value);
      return (
        <div key={sf.fieldId} style={fieldStyle}>
          <label style={labelStyle}>
            {field.name} {sf.required && <span style={{ color: '#B42318' }}>*</span>}
          </label>
          <CatalogueFieldSelector
            workspaceId={form.selectedWorkspaceId}
            source={source}
            value={ids}
            disabled={!form.selectedWorkspaceId}
            productIds={source === 'product' ? undefined : catalogueSiblingIds.productIds}
            serviceIds={source === 'service' || source === 'product' ? undefined : catalogueSiblingIds.serviceIds}
            placeholder={`Select ${field.name.toLowerCase()}…`}
            onChange={(next) => form.handleCustomFieldChange(sf.fieldId, next)}
          />
        </div>
      );
    }

    switch (field.type) {
      case 'TEXT':
      case 'URL':
        return (
          <div key={sf.fieldId} style={fieldStyle}>
            <label style={labelStyle}>
              {field.name} {sf.required && <span style={{ color: '#B42318' }}>*</span>}
            </label>
            <input
              type="text"
              value={value}
              onChange={(e) => form.handleCustomFieldChange(sf.fieldId, e.target.value)}
              placeholder={`Enter ${field.name.toLowerCase()}`}
              style={inputStyle}
            />
          </div>
        );

      case 'TEXTAREA':
      case 'MARKDOWN':
        return (
          <div key={sf.fieldId} style={fieldStyle}>
            <label style={labelStyle}>
              {field.name} {sf.required && <span style={{ color: '#B42318' }}>*</span>}
            </label>
            <textarea
              value={value}
              onChange={(e) => form.handleCustomFieldChange(sf.fieldId, e.target.value)}
              placeholder={`Enter ${field.name.toLowerCase()}`}
              style={textareaStyle}
              rows={3}
            />
          </div>
        );

      case 'NUMBER':
        return (
          <div key={sf.fieldId} style={fieldStyle}>
            <label style={labelStyle}>
              {field.name} {sf.required && <span style={{ color: '#B42318' }}>*</span>}
            </label>
            <input
              type="number"
              value={value}
              onChange={(e) => form.handleCustomFieldChange(sf.fieldId, e.target.value)}
              placeholder={`Enter ${field.name.toLowerCase()}`}
              style={inputStyle}
              step={field.settings?.allowDecimal ? '0.01' : '1'}
            />
          </div>
        );

      case 'TOGGLE':
        return (
          <div key={sf.fieldId} style={fieldStyle}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={value === true}
                onChange={(e) => form.handleCustomFieldChange(sf.fieldId, e.target.checked)}
              />
              <span style={{ fontSize: 14, color: '#344054' }}>
                {field.name} {sf.required && <span style={{ color: '#B42318' }}>*</span>}
              </span>
            </label>
          </div>
        );

      case 'DATE':
        return (
          <div key={sf.fieldId} style={fieldStyle}>
            <label style={labelStyle}>
              {field.name} {sf.required && <span style={{ color: '#B42318' }}>*</span>}
            </label>
            <input
              type="date"
              value={value}
              onChange={(e) => form.handleCustomFieldChange(sf.fieldId, e.target.value)}
              style={inputStyle}
            />
          </div>
        );

      case 'DATETIME':
        return (
          <div key={sf.fieldId} style={fieldStyle}>
            <label style={labelStyle}>
              {field.name} {sf.required && <span style={{ color: '#B42318' }}>*</span>}
            </label>
            <input
              type="datetime-local"
              value={value}
              onChange={(e) => form.handleCustomFieldChange(sf.fieldId, e.target.value)}
              style={inputStyle}
            />
          </div>
        );

      case 'SINGLE_SELECT':
        return (
          <div key={sf.fieldId} style={fieldStyle}>
            <label style={labelStyle}>
              {field.name} {sf.required && <span style={{ color: '#B42318' }}>*</span>}
            </label>
            <select
              value={value}
              onChange={(e) => form.handleCustomFieldChange(sf.fieldId, e.target.value)}
              style={selectStyle}
            >
              <option value="">Select {field.name}</option>
              {field.options?.map(option => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        );

      case 'MULTI_SELECT':
        return (
          <div key={sf.fieldId} style={fieldStyle}>
            <label style={labelStyle}>
              {field.name} {sf.required && <span style={{ color: '#B42318' }}>*</span>}
            </label>
            <select
              multiple
              value={value || []}
              onChange={(e) => {
                const selected = Array.from(e.target.selectedOptions, option => option.value);
                form.handleCustomFieldChange(sf.fieldId, selected);
              }}
              style={{ ...selectStyle, height: 100 }}
            >
              {field.options?.map(option => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
            <div style={{ fontSize: 11, color: '#667085', marginTop: 4 }}>
              Hold Ctrl/Cmd to select multiple
            </div>
          </div>
        );

      case 'USER_SINGLE':
        return (
          <div key={sf.fieldId} style={fieldStyle}>
            <label style={labelStyle}>
              {field.name} {sf.required && <span style={{ color: '#B42318' }}>*</span>}
            </label>
            <UserSelector
              users={form.users}
              value={typeof value === 'string' ? value : null}
              onChange={(nextValue) => form.handleCustomFieldChange(sf.fieldId, typeof nextValue === 'string' ? nextValue : '')}
              placeholder="Select user"
            />
          </div>
        );

      case 'USER_MULTI':
        return (
          <div key={sf.fieldId} style={fieldStyle}>
            <label style={labelStyle}>
              {field.name} {sf.required && <span style={{ color: '#B42318' }}>*</span>}
            </label>
            <UserSelector
              users={form.users}
              value={Array.isArray(value) ? value : []}
              onChange={(nextValue) => form.handleCustomFieldChange(sf.fieldId, Array.isArray(nextValue) ? nextValue : [])}
              placeholder="Select one or more users"
              multiple
            />
          </div>
        );

      default:
        return null;
    }
  };

  if (!open) return null;

  return (
    <div style={{ ...overlayStyle, ...(isMobileShell ? mobileOverlayStyle : null) }} onClick={onClose}>
      <div style={{ ...modalStyle, ...(isMobileShell ? mobileModalStyle : null) }} onClick={(e) => e.stopPropagation()}>
        <div style={modalHeaderStyle}>
          <h3 style={{ fontSize: 18, fontWeight: 600 }}>Create Activity</h3>
          <button onClick={onClose} style={closeBtnStyle}>
            <X size={20} />
          </button>
        </div>

        <div style={modalBodyStyle}>
          {form.loading ? (
            <div style={{ textAlign: 'center', padding: 40, color: '#667085' }}>
              Loading...
            </div>
          ) : (
            <>
              <ActivityTypeSelector
                workspaces={form.workspaces}
                selectedWorkspaceId={form.selectedWorkspaceId}
                onWorkspaceChange={form.setSelectedWorkspaceId}
                activityTypes={form.activityTypes}
                selectedTypeId={form.selectedTypeId}
                onTypeChange={form.setSelectedTypeId}
              />

              {/* Dynamic Form Fields */}
              {form.selectedTypeId && form.screenFields.length > 0 && (
                <>
                  <div style={dividerStyle} />

                  {/* Summary (System Field) */}
                  <div style={fieldStyle}>
                    <label style={labelStyle}>
                      Summary <span style={{ color: '#B42318' }}>*</span>
                    </label>
                    <input
                      type="text"
                      value={form.summary}
                      onChange={(e) => form.setSummary(e.target.value)}
                      placeholder="Brief description of the activity"
                      style={inputStyle}
                    />
                  </div>

                  {/* Description (System Field) */}
                  <div style={fieldStyle}>
                    <label style={labelStyle}>Description</label>
                    <ActivityRichTextComposer
                      ref={descriptionEditorRef}
                      initialMarkdown={form.description}
                      onMarkdownChange={form.setDescription}
                      variant="description"
                    />
                  </div>

                  {/* Reporter (System Field) */}
                  <div style={fieldStyle}>
                    <label style={labelStyle}>Reporter</label>
                    <UserSelector
                      users={form.users}
                      value={form.reporterId || null}
                      onChange={(value) => form.setReporterId(typeof value === 'string' ? value : '')}
                      placeholder="Select reporter"
                      allowClear={false}
                    />
                  </div>

                  {/* Parent (System Field) */}
                  <div style={fieldStyle}>
                    <label style={labelStyle}>Parent</label>
                    <div ref={parentWrapRef} style={{ position: 'relative' }}>
                      <div
                        style={inputStyle}
                        onClick={() => {
                          if (!form.selectedWorkspaceId || !form.selectedTypeId) return;
                          setParentOpen((o) => !o);
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <div style={{ minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {selectedParent ? `${selectedParent.key} — ${selectedParent.summary}` : 'No parent'}
                          </div>
                          {form.parentId ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                form.setParentId(null);
                                setParentOpen(false);
                                setParentQuery('');
                              }}
                              style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#667085' }}
                              aria-label="Clear parent"
                            >
                              <X size={14} />
                            </button>
                          ) : null}
                        </div>
                      </div>

                      {parentOpen ? (
                        <div
                          style={{
                            position: 'absolute',
                            top: 'calc(100% + 6px)',
                            left: 0,
                            right: 0,
                            background: 'var(--ng-surface-panel, #fff)',
                            border: '1px solid #EAECF0',
                            borderRadius: 8,
                            boxShadow: '0 12px 24px rgba(16, 24, 40, 0.12)',
                            zIndex: 50,
                            overflow: 'hidden',
                          }}
                        >
                          <input
                            value={parentQuery}
                            onChange={(e) => setParentQuery(e.target.value)}
                            placeholder="Search by key or summary..."
                            style={{ ...inputStyle, border: 'none', borderBottom: '1px solid #EAECF0', borderRadius: 0 }}
                            autoFocus
                          />
                          <div style={{ maxHeight: 240, overflow: 'auto' }}>
                            {parentLoading ? (
                              <div style={{ padding: 12, fontSize: 13, color: '#667085' }}>Loading…</div>
                            ) : parentItems.length === 0 ? (
                              <div style={{ padding: 12, fontSize: 13, color: '#667085' }}>No activities found</div>
                            ) : (
                              parentItems.map((it) => (
                                <button
                                  key={it.id}
                                  type="button"
                                  onClick={() => {
                                    form.setParentId(it.id);
                                    setParentOpen(false);
                                  }}
                                  style={{
                                    width: '100%',
                                    textAlign: 'left',
                                    padding: '10px 12px',
                                    border: 'none',
                                    background: 'var(--ng-surface-panel, #fff)',
                                    cursor: 'pointer',
                                  }}
                                >
                                  <div style={{ fontSize: 13, fontWeight: 500, color: '#111827' }}>
                                    {it.key} — {it.summary}
                                  </div>
                                </button>
                              ))
                            )}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Assignee (System Field) */}
                  <div style={fieldStyle}>
                    <label style={labelStyle}>Assignee</label>
                    <UserSelector
                      users={form.users}
                      value={form.assigneeId || null}
                      onChange={(value) => form.setAssigneeId(typeof value === 'string' ? value : '')}
                      placeholder="Unassigned"
                    />
                  </div>

                  {/* Custom Fields */}
                  {form.screenFields
                    .filter(sf => !sf.field.isSystem)
                    .map(sf => renderField(sf))}
                </>
              )}
            </>
          )}
        </div>

        <div style={modalFooterStyle}>
          <ActionButton text="Cancel" color="gray" size="md" onClick={onClose} enabled={!form.saving} />
          <ActionButton
            text={form.saving ? 'Creating…' : 'Create Activity'}
            color="black"
            size="md"
            onClick={() => {
              void (async () => {
                const description =
                  (await descriptionEditorRef.current?.flushMarkdown()) ?? form.description;
                await form.handleSave(description);
              })();
            }}
            enabled={!form.saving && Boolean(form.selectedWorkspaceId && form.selectedTypeId && form.summary.trim())}
          />
        </div>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 };
const mobileOverlayStyle: React.CSSProperties = { alignItems: 'stretch', justifyContent: 'stretch' };
const modalStyle: React.CSSProperties = { background: 'var(--ng-surface-panel, #fff)', borderRadius: 12, width: '90%', maxWidth: 600, maxHeight: '90vh', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' };
const mobileModalStyle: React.CSSProperties = { width: '100%', maxWidth: 'none', height: '100%', maxHeight: 'none', borderRadius: 0 };
const modalHeaderStyle: React.CSSProperties = { padding: '20px 24px', borderBottom: '1px solid #EAECF0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' };
const modalBodyStyle: React.CSSProperties = { padding: '24px', overflowY: 'auto', flex: 1 };
const modalFooterStyle: React.CSSProperties = { padding: '16px 24px', borderTop: '1px solid #EAECF0', display: 'flex', gap: 12, justifyContent: 'flex-end' };
const closeBtnStyle: React.CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', padding: 4, display: 'flex', alignItems: 'center', color: '#667085' };
const fieldStyle: React.CSSProperties = { marginBottom: 16 };
const labelStyle: React.CSSProperties = { display: 'block', fontSize: 13, fontWeight: 500, color: '#344054', marginBottom: 6 };
const inputStyle: React.CSSProperties = { width: '100%', padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, outline: 'none' };
const textareaStyle: React.CSSProperties = { width: '100%', padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, outline: 'none', fontFamily: 'inherit', resize: 'vertical' };
const selectStyle: React.CSSProperties = { width: '100%', padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, outline: 'none', background: 'var(--ng-surface-panel, #fff)' };
const dividerStyle: React.CSSProperties = { height: 1, background: '#EAECF0', margin: '20px 0' };
const cancelBtnStyle: React.CSSProperties = { padding: '8px 16px', border: '1px solid #EAECF0', borderRadius: 6, background: 'var(--ng-surface-panel, #fff)', fontSize: 14, cursor: 'pointer' };
const saveBtnStyle: React.CSSProperties = { padding: '8px 16px', border: 'none', borderRadius: 6, background: '#111827', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
