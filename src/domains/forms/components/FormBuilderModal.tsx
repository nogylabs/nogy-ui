import { useEffect, useRef, useState } from 'react';
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { ChevronLeft, ChevronRight, ClipboardList, LayoutList, LockOpen, Mail, Rocket } from 'lucide-react';
import UserSelector from '../../../shared/components/UserSelector';
import MatrixCheckbox from '../../../shared/components/MatrixCheckbox';
import ActionButton from '../../../shared/components/ActionButton';
import {
  settingsModalLabelStyle,
  settingsModalTextareaStyle,
} from '../../../shared/components/settings/SettingsModalFrame';
import { fetchActivityPickerUsers, type ActivityPickerUser } from '../../../shared/lib/activityUserOptions';
import { getCurrentUser } from '../../../shared/lib/auth';
import {
  createForm,
  deleteFormLogo,
  fetchFormLogoObjectUrl,
  formsApiBase,
  loadScreenFields,
  previewForm,
  publishForm,
  saveForm,
  uploadFormLogo,
  type FormDraft,
  type FormFieldDraft,
} from '../api/forms.api';
import ConfirmationBodyEditor from './ConfirmationBodyEditor';
import FormFieldPicker from './FormFieldPicker';
import FormFieldSettings from './FormFieldSettings';
import FormWizardDetailsStep, { type FormActivityTypeOption } from './FormWizardDetailsStep';
import FormWizardShell from './FormWizardShell';
import FormWizardSummaryStep from './FormWizardSummaryStep';
import type { FormWizardStep } from './FormWizardLeftRail';
import {
  DEFAULT_CONFIRMATION_BODY,
  DEFAULT_ERROR,
  DEFAULT_SUCCESS,
  DEFAULT_UNAVAILABLE,
} from '../content/form-message-defaults';

const STEPS: FormWizardStep[] = [
  { id: 'details', label: 'Form details', hint: 'Name, color, logo, and the activity type this form creates.', icon: ClipboardList },
  { id: 'fields', label: 'Fields', hint: 'Choose the screen fields people fill in.', icon: LayoutList },
  { id: 'access', label: 'Access', hint: 'Who can open the link, and who owns new activities.', icon: LockOpen },
  { id: 'messages', label: 'Messages', hint: 'What people see after they submit.', icon: Mail },
  { id: 'summary', label: 'Summary', hint: 'Check the form, then save a draft or publish.', icon: Rocket },
];

type ScreenField = { id: string; key: string; name: string; type: string; options?: Array<{ id: string; label: string }> };

export default function FormBuilderModal({
  workspaceId,
  initial,
  onClose,
  onSaved,
}: {
  workspaceId: string;
  initial: FormDraft;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [stepIndex, setStepIndex] = useState(0);
  const [reporterUsers, setReporterUsers] = useState<ActivityPickerUser[]>([]);
  const [assigneeUsers, setAssigneeUsers] = useState<ActivityPickerUser[]>([]);
  const [types, setTypes] = useState<FormActivityTypeOption[]>([]);
  const [available, setAvailable] = useState<ScreenField[]>([]);
  const [error, setError] = useState('');
  const [dirty, setDirty] = useState(!initial.id);
  const [busy, setBusy] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [pendingLogo, setPendingLogo] = useState<File | null>(null);
  const [clearLogo, setClearLogo] = useState(false);
  const loadedType = useRef<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  const isAdmin = getCurrentUser()?.globalRole === 'SYSTEM_ADMIN';
  const typeLocked = draft.status === 'PUBLISHED' || draft.status === 'DISABLED';

  useEffect(() => {
    const base = formsApiBase();
    void fetchActivityPickerUsers(base, workspaceId, 'CREATE_ACTIVITIES').then(setReporterUsers);
    void fetchActivityPickerUsers(base, workspaceId).then(setAssigneeUsers);
    const token = localStorage.getItem('token');
    void fetch(`${base}/api/workspaces/${workspaceId}/schemes`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => res.json())
      .then((data) => setTypes(typesFromSchemes(data)))
      .catch(() => undefined);
  }, [workspaceId]);

  useEffect(() => {
    if (!initial.hasLogo || !initial.id || pendingLogo || clearLogo) return;
    let url = '';
    void fetchFormLogoObjectUrl(`/api/admin/forms/${initial.id}/logo`).then((next) => {
      url = next ?? '';
      if (next) setLogoPreview(next);
    });
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [initial.hasLogo, initial.id, pendingLogo, clearLogo]);

  useEffect(() => {
    if (!draft.activityTypeId) {
      setAvailable([]);
      return;
    }
    let cancelled = false;
    const typeId = draft.activityTypeId;
    void loadScreenFields(workspaceId, typeId)
      .then((result) => {
        if (cancelled) return;
        const rows = (result.fields ?? []) as ScreenField[];
        setAvailable(rows);
        const previous = loadedType.current;
        loadedType.current = typeId;
        if (previous && previous !== typeId) {
          setDraft((current) => ({ ...current, fields: fieldsForType(current.fields, rows) }));
          setDirty(true);
        } else if (!previous) {
          setDraft((current) => (current.fields.length > 0 ? current : { ...current, fields: fieldsForType([], rows) }));
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load fields'));
    return () => {
      cancelled = true;
    };
  }, [workspaceId, draft.activityTypeId]);

  function patch(next: Partial<FormDraft>) {
    setDraft((current) => ({ ...current, ...next }));
    setDirty(true);
  }

  function onLogo(file: File) {
    if (file.size > 5 * 1024 * 1024) {
      setError('Logo must be 5 MB or smaller');
      return;
    }
    setError('');
    setPendingLogo(file);
    setClearLogo(false);
    setLogoPreview(URL.createObjectURL(file));
    setDirty(true);
  }

  async function persist() {
    let current = draft;
    if (!current.id) {
      const created = await createForm({ workspaceId, activityTypeId: current.activityTypeId, name: current.name.trim() });
      const createdDraft = toDraft(created.form);
      current = {
        ...createdDraft,
        ...current,
        id: createdDraft.id,
        code: createdDraft.code,
        configVersion: createdDraft.configVersion,
        status: createdDraft.status,
        fields: current.fields.length ? current.fields : createdDraft.fields,
      };
      setDraft(current);
    }
    const saved = await saveForm(current.id, { ...current, name: current.name.trim() });
    let next = toDraft(saved.form);
    setDraft(next);
    if (clearLogo && next.hasLogo) {
      await deleteFormLogo(next.id);
      next = { ...next, hasLogo: false };
      setDraft(next);
    }
    if (pendingLogo) {
      await uploadFormLogo(next.id, pendingLogo);
      next = { ...next, hasLogo: true };
      setDraft(next);
    }
    setPendingLogo(null);
    setClearLogo(false);
    setDirty(false);
    return next;
  }

  function assertThirdPartySharingConfig(): boolean {
    if (draft.access !== 'PUBLIC' || !draft.thirdPartySharingEnabled) return true;
    if (!draft.thirdPartySharingParties.trim() || !draft.thirdPartySharingPurpose.trim()) {
      setError('Third-party sharing requires parties and purpose');
      setStepIndex(2);
      return false;
    }
    return true;
  }

  async function onSave() {
    if (!draft.name.trim() || !draft.activityTypeId) {
      setError('Name and activity type are required');
      setStepIndex(0);
      return;
    }
    if (!assertThirdPartySharingConfig()) return;
    setBusy(true);
    try {
      setError('');
      await persist();
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  async function onPublish() {
    if (!draft.name.trim() || !draft.activityTypeId) {
      setError('Name and activity type are required');
      setStepIndex(0);
      return;
    }
    if (draft.access === 'PUBLIC' && !draft.defaultCreatorUserId) {
      setError('Choose a default reporter for a public form');
      setStepIndex(2);
      return;
    }
    if (!assertThirdPartySharingConfig()) return;
    setBusy(true);
    try {
      setError('');
      const saved = await persist();
      await publishForm(saved.id);
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publish failed');
    } finally {
      setBusy(false);
    }
  }

  async function onPreview() {
    setBusy(true);
    try {
      setError('');
      const saved = dirty || !draft.id ? await persist() : draft;
      const preview = await previewForm(saved.id, saved.configVersion);
      window.open(`/form/${preview.code}?preview=${encodeURIComponent(preview.token)}`, '_blank');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preview failed');
    } finally {
      setBusy(false);
    }
  }

  function onFieldDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setDraft((current) => {
      const oldIndex = current.fields.findIndex((field) => field.fieldId === active.id);
      const newIndex = current.fields.findIndex((field) => field.fieldId === over.id);
      if (oldIndex < 0 || newIndex < 0) return current;
      const fields = arrayMove(current.fields, oldIndex, newIndex).map((field, position) => ({ ...field, position }));
      return { ...current, fields };
    });
    setDirty(true);
  }

  function goNext() {
    if (stepIndex === 0 && (!draft.name.trim() || !draft.activityTypeId)) {
      setError('Name and activity type are required');
      return;
    }
    if (stepIndex === 2 && draft.access === 'PUBLIC' && !draft.defaultCreatorUserId) {
      setError('Choose a default reporter for a public form');
      return;
    }
    setError('');
    setStepIndex((current) => Math.min(current + 1, STEPS.length - 1));
  }

  function addField(field: ScreenField) {
    const next: FormFieldDraft = {
      fieldId: field.id,
      key: field.key,
      type: field.type,
      position: draft.fields.length,
      label: field.name,
      sourceName: field.name,
      helpText: '',
      required: false,
      optionIds: (field.options ?? []).map((option) => option.id),
      options: (field.options ?? []).map((option) => ({ id: option.id, label: option.label })),
    };
    patch({ fields: [...draft.fields, next] });
  }

  const typeName = types.find((type) => type.id === draft.activityTypeId)?.name ?? '';
  const reporter = reporterUsers.find((user) => user.id === draft.defaultCreatorUserId);
  const memberName = reporter?.fullName || reporter?.email || '';
  const assignee = assigneeUsers.find((user) => user.id === draft.defaultAssigneeUserId);
  const assigneeName = assignee?.fullName || assignee?.email || '';
  const reporterMissing = Boolean(draft.defaultCreatorUserId) && !reporter;
  const assigneeMissing = Boolean(draft.defaultAssigneeUserId) && !assignee;

  return (
    <FormWizardShell
      steps={STEPS}
      stepIndex={stepIndex}
      onClose={onClose}
      error={error}
      footer={
        <>
          <ActionButton text="Back" icon={ChevronLeft} color="gray" enabled={stepIndex > 0 && !busy} onClick={() => setStepIndex((current) => current - 1)} />
          {stepIndex < STEPS.length - 1 ? (
            <ActionButton text="Continue" trailingIcon={ChevronRight} color="black" enabled={!busy} onClick={goNext} />
          ) : (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <ActionButton text="Preview" color="gray" enabled={!busy} onClick={() => void onPreview()} />
              <ActionButton text="Save as draft" color="gray" enabled={!busy} onClick={() => void onSave()} />
              <ActionButton text="Publish" icon={Rocket} color="black" enabled={!busy} onClick={() => void onPublish()} />
            </div>
          )}
        </>
      }
    >
      {stepIndex === 0 ? (
        <FormWizardDetailsStep
          draft={draft}
          types={types}
          typeLocked={typeLocked}
          logoPreview={clearLogo ? null : logoPreview}
          onChange={patch}
          onLogo={onLogo}
          onClearLogo={() => {
            setClearLogo(true);
            setPendingLogo(null);
            setLogoPreview(null);
            setDirty(true);
          }}
        />
      ) : null}
      {stepIndex === 1 ? (
        <div>
          <h2 style={titleStyle}>Fields</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 24 }}>
            <FormFieldPicker available={available} selectedIds={draft.fields.map((field) => field.fieldId)} onAdd={addField} />
            <div>
              <h3 style={sectionTitle}>On this form ({draft.fields.length})</h3>
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onFieldDragEnd}>
                <SortableContext items={draft.fields.map((field) => field.fieldId)} strategy={verticalListSortingStrategy}>
                  {draft.fields.map((field, index) => (
                    <FormFieldSettings
                      key={field.fieldId}
                      field={field}
                      onChange={(next) => {
                        const fields = draft.fields.slice();
                        fields[index] = next;
                        patch({ fields });
                      }}
                      onRemove={field.key === 'SUMMARY' ? undefined : () => {
                        patch({ fields: draft.fields.filter((row) => row.fieldId !== field.fieldId).map((row, position) => ({ ...row, position })) });
                      }}
                    />
                  ))}
                </SortableContext>
              </DndContext>
            </div>
          </div>
        </div>
      ) : null}
      {stepIndex === 2 ? (
        <div>
          <h2 style={titleStyle}>Access</h2>
          <div style={{ display: 'flex', gap: 16, marginBottom: 12 }}>
            <label><input type="radio" checked={draft.access === 'INTERNAL'} onChange={() => patch({ access: 'INTERNAL' })} /> Internal</label>
            <label><input type="radio" checked={draft.access === 'PUBLIC'} onChange={() => patch({ access: 'PUBLIC' })} /> Public</label>
          </div>
          <label style={settingsModalLabelStyle}>
            {draft.access === 'PUBLIC' ? 'Default reporter *' : 'Default reporter'}
          </label>
          <p style={hintStyle}>
            {draft.access === 'PUBLIC'
              ? 'Required. New activities are reported by this person.'
              : "Optional. Used when the person submitting can't create activities in this workspace."}
          </p>
          <UserSelector
            users={reporterUsers}
            value={draft.defaultCreatorUserId}
            onChange={(value) => patch({ defaultCreatorUserId: typeof value === 'string' ? value : '' })}
            allowClear={draft.access === 'INTERNAL'}
          />
          {reporterMissing ? (
            <p style={warnStyle}>This person is no longer eligible. Choose someone else.</p>
          ) : null}
          <label style={{ ...settingsModalLabelStyle, marginTop: 16 }}>Default assignee (optional)</label>
          <p style={hintStyle}>New activities are assigned to this person. Leave empty to keep them unassigned.</p>
          <UserSelector
            users={assigneeUsers}
            value={draft.defaultAssigneeUserId}
            onChange={(value) => patch({ defaultAssigneeUserId: typeof value === 'string' ? value : '' })}
            allowClear
          />
          {assigneeMissing ? (
            <p style={warnStyle}>This person is no longer eligible. Choose someone else.</p>
          ) : null}
          <label style={checkStyle}>
            <MatrixCheckbox checked={draft.allowRepeatSubmissions} onChange={(allowRepeatSubmissions) => patch({ allowRepeatSubmissions })} aria-label="Allow repeats" />
            Allow repeats
          </label>
          {isAdmin && draft.access === 'PUBLIC' ? (
            <label style={checkStyle}>
              <MatrixCheckbox checked={draft.allowRegistration} onChange={(allowRegistration) => patch({ allowRegistration })} aria-label="Allow registration" />
              Allow registration
            </label>
          ) : null}
          {draft.access === 'PUBLIC' ? (
            <>
              <label style={checkStyle}>
                <MatrixCheckbox
                  checked={draft.thirdPartySharingEnabled}
                  onChange={(thirdPartySharingEnabled) => patch({ thirdPartySharingEnabled })}
                  aria-label="Offer third-party sharing consent"
                />
                Offer optional third-party sharing consent
              </label>
              {draft.thirdPartySharingEnabled ? (
                <>
                  <label style={{ ...settingsModalLabelStyle, marginTop: 12 }}>Third parties</label>
                  <textarea
                    value={draft.thirdPartySharingParties}
                    onChange={(event) => patch({ thirdPartySharingParties: event.target.value })}
                    placeholder="e.g. Event sponsors ACME Corp and Partner Org"
                    style={settingsModalTextareaStyle}
                  />
                  <label style={{ ...settingsModalLabelStyle, marginTop: 12 }}>Sharing purpose</label>
                  <textarea
                    value={draft.thirdPartySharingPurpose}
                    onChange={(event) => patch({ thirdPartySharingPurpose: event.target.value })}
                    placeholder="e.g. Coordination related to your submission or event participation"
                    style={settingsModalTextareaStyle}
                  />
                  <p style={{ margin: '8px 0 0', fontSize: 12, color: '#667085', lineHeight: 1.45 }}>
                    Shown before the optional consent checkbox. Sharing is recorded only when the submitter opts in.
                  </p>
                </>
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}
      {stepIndex === 3 ? (
        <div>
          <h2 style={titleStyle}>Messages</h2>
          <MessageField
            label="Success message"
            hint="Shown after a request is sent."
            value={draft.successMessage}
            placeholder={DEFAULT_SUCCESS}
            onChange={(successMessage) => patch({ successMessage })}
          />
          <MessageField
            label="Error message"
            hint="Shown when a request can't be sent. The reason is shown underneath."
            value={draft.errorMessage}
            placeholder={DEFAULT_ERROR}
            onChange={(errorMessage) => patch({ errorMessage })}
          />
          <MessageField
            label="Unavailable message"
            hint="Shown when the form is closed or disabled."
            value={draft.unavailableMessage}
            placeholder={DEFAULT_UNAVAILABLE}
            onChange={(unavailableMessage) => patch({ unavailableMessage })}
          />
          <label style={{ ...settingsModalLabelStyle, marginTop: 12 }}>Confirmation email</label>
          <ConfirmationBodyEditor
            key={draft.id || 'new-form'}
            value={draft.confirmationBody}
            onChange={(confirmationBody) => patch({ confirmationBody })}
          />
          <p style={hintStyle}>
            Bold, italic, and links. Placeholders: <code>{'{{displayName}}'}</code>, <code>{'{{activityKey}}'}</code>, and <code>{'{{fullLink}}'}</code>. The activity link is included only when the recipient can open this workspace.
          </p>
        </div>
      ) : null}
      {stepIndex === 4 ? (
        <div>
          <FormWizardSummaryStep
            draft={draft}
            typeName={typeName}
            memberName={memberName}
            assigneeName={assigneeName}
            logoPreview={clearLogo ? null : logoPreview}
          />
          <p style={{ fontSize: 12, color: '#667085' }}>Preview submit creates a real Activity.</p>
        </div>
      ) : null}
    </FormWizardShell>
  );
}

function fieldsForType(current: FormFieldDraft[], rows: ScreenField[]): FormFieldDraft[] {
  const allowed = new Set(rows.map((row) => row.id));
  const kept = current.filter((field) => allowed.has(field.fieldId));
  if (kept.some((field) => field.key === 'SUMMARY')) {
    return kept.map((field, position) => ({ ...field, position }));
  }
  const summary = rows.find((row) => row.key === 'SUMMARY');
  if (!summary) return kept.map((field, position) => ({ ...field, position }));
  return [
    {
      fieldId: summary.id,
      key: summary.key,
      type: summary.type,
      position: 0,
      label: summary.name,
      sourceName: summary.name,
      helpText: '',
      required: true,
      optionIds: [],
      options: [],
    },
    ...kept.map((field, index) => ({ ...field, position: index + 1 })),
  ];
}

function typesFromSchemes(data: any): FormActivityTypeOption[] {
  const levels = data?.activityTypeScheme?.levels ?? data?.screenScheme?.activityTypeScheme?.levels ?? [];
  const rows = levels.flatMap((level: any) =>
    (level.assignments ?? level.activityTypes ?? level.types ?? []).map((row: any) => row.type ?? row),
  );
  const seen = new Set<string>();
  return rows.filter((type: FormActivityTypeOption) => {
    if (!type?.id || seen.has(type.id)) return false;
    seen.add(type.id);
    return true;
  });
}

export function emptyDraft(): FormDraft {
  return {
    id: '',
    code: '',
    name: '',
    description: '',
    access: 'INTERNAL',
    status: 'DRAFT',
    configVersion: 0,
    activityTypeId: '',
    bannerColor: '#111827',
    hasLogo: false,
    defaultCreatorUserId: '',
    defaultAssigneeUserId: '',
    allowRepeatSubmissions: true,
    allowRegistration: false,
    thirdPartySharingEnabled: false,
    thirdPartySharingParties: '',
    thirdPartySharingPurpose: '',
    successMessage: DEFAULT_SUCCESS,
    errorMessage: DEFAULT_ERROR,
    unavailableMessage: DEFAULT_UNAVAILABLE,
    confirmationBody: DEFAULT_CONFIRMATION_BODY,
    fields: [],
  };
}

export function toDraft(form: any): FormDraft {
  return {
    id: form.id,
    code: form.code,
    name: form.name ?? '',
    description: form.description ?? '',
    access: form.access ?? 'INTERNAL',
    status: form.status,
    configVersion: form.configVersion,
    activityTypeId: form.activityTypeId,
    bannerColor: form.bannerColor ?? '#111827',
    hasLogo: Boolean(form.hasLogo),
    defaultCreatorUserId: form.defaultCreatorUserId ?? '',
    defaultAssigneeUserId: form.defaultAssigneeUserId ?? '',
    allowRepeatSubmissions: Boolean(form.allowRepeatSubmissions),
    allowRegistration: Boolean(form.allowRegistration),
    thirdPartySharingEnabled: Boolean(form.thirdPartySharingEnabled),
    thirdPartySharingParties: form.thirdPartySharingParties ?? '',
    thirdPartySharingPurpose: form.thirdPartySharingPurpose ?? '',
    successMessage: form.successMessage ?? '',
    errorMessage: form.errorMessage ?? '',
    unavailableMessage: form.unavailableMessage ?? '',
    confirmationBody: form.confirmationBody ?? '',
    fields: (form.fields ?? []).map((field: any) => ({
      fieldId: field.fieldId,
      key: field.field?.key ?? '',
      type: field.field?.type ?? '',
      position: field.position,
      label: field.label ?? field.field?.name ?? '',
      sourceName: field.field?.name ?? field.label ?? field.key ?? '',
      helpText: field.helpText ?? '',
      required: Boolean(field.required),
      optionIds: (field.options ?? []).map((option: any) => option.optionId),
      options: (field.field?.options ?? field.options ?? []).map((option: any) => ({
        id: option.optionId ?? option.id,
        label: option.option?.label ?? option.label ?? option.optionId,
      })),
    })),
  };
}

function MessageField({
  label,
  hint,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  hint: string;
  value: string;
  placeholder: string;
  onChange: (next: string) => void;
}) {
  return (
    <div style={{ marginTop: 12 }}>
      <label style={{ ...settingsModalLabelStyle, margin: 0 }}>{label}</label>
      <p style={{ ...hintStyle, marginTop: 4 }}>{hint}</p>
      <textarea
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        style={settingsModalTextareaStyle}
      />
    </div>
  );
}

const titleStyle: React.CSSProperties = { fontSize: 20, fontWeight: 600, margin: '0 0 16px', color: '#111827' };
const sectionTitle: React.CSSProperties = { fontSize: 14, fontWeight: 600, margin: '0 0 12px', color: '#111827' };
const checkStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: '#344054', marginTop: 12 };
const hintStyle: React.CSSProperties = { fontSize: 12, color: '#667085', marginTop: 8 };
const warnStyle: React.CSSProperties = { fontSize: 12, color: '#B54708', marginTop: 6 };
