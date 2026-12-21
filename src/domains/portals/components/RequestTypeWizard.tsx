import { useState } from 'react';
import { ClipboardList, GitBranch, LayoutList } from 'lucide-react';
import WizardShell from '../../../shared/components/WizardShell';
import IconPickerModal from '../../../shared/components/IconPickerModal';
import ActionButton from '../../../shared/components/ActionButton';
import ActionToggleButton from '../../../shared/components/ActionToggleButton';
import ActivityTypeTagSelector from '../../../shared/components/ActivityTypeTagSelector';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';
import ActivityFieldConfiguration, { newField, type ScreenField, type FormFieldDraft } from '../../../shared/components/fields/ActivityFieldConfiguration';
import {
  settingsModalInputStyle,
  settingsModalLabelStyle,
  settingsModalTextareaStyle,
} from '../../../shared/components/settings/SettingsModalFrame';
import { errorMessage } from '../api/management';
import { showConfirm } from '../../../shared/components/notice';
import { curatedIcon as requestIcon } from '../../../shared/components/curatedIcons';

type Details = { id?: string; name: string; icon: string; description: string };
export type Group = Details & { id: string };
export type RequestType = Details & { id: string; color: string; enabled: boolean; revision: number; groupIds: string[]; fields: FormFieldDraft[]; activityTypeId: string; transitionIds: string[]; repair: boolean };
export type Configuration = { groups: Group[]; types: RequestType[]; activityTypes: { id: string; key: string; name: string; icon: string | null; color: string | null; fields: ScreenField[]; edges: { id: string; from: string; to: string }[] }[] };
export type Editor = { kind: 'group'; source?: Group } | { kind: 'type'; source?: RequestType; copy?: boolean; group: string };
const steps = [
  { id: 'details', label: 'Request type details', hint: 'Choose the activity this request creates.', icon: ClipboardList },
  { id: 'fields', label: 'Fields', hint: 'Choose what customers see and fill in.', icon: LayoutList },
  { id: 'transitions', label: 'Customer transitions', hint: 'Choose which status changes the requester can make.', icon: GitBranch },
];
export { requestIcon };
export function Enabled({ value, busy, onChange, name }: { value: boolean; busy: boolean; onChange: () => void; name: string }) {
  return <ActionToggleButton text={value ? 'Enabled' : 'Disabled'} title={(value ? 'Disable ' : 'Enable ') + name}
    selected={value} selectedTone="success" enabled={!busy} onClick={onChange} />;
}

export default function RequestTypeWizard({ editor, config, onClose, save }: {
  editor: Extract<Editor, { kind: 'type' }>; config: Configuration; onClose: () => void; save: (data: unknown) => Promise<unknown>
}) {
  const type = editor.source;
  const copying = editor.copy;
  const [name, setName] = useState((type?.name ?? '') + (copying ? ' (copy)' : ''));
  const [description, setDescription] = useState(type?.description ?? '');
  const [icon, setIcon] = useState(type?.icon ?? 'LifeBuoy');
  const [color, setColor] = useState(type?.color ?? '#111827');
  const [picking, setPicking] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [typeId, setTypeId] = useState(type?.activityTypeId ?? '');
  const [fields, setFields] = useState(type?.fields ?? []);
  const [selected, setSelected] = useState(type?.transitionIds ?? []);
  const active = config.activityTypes.find((item) => item.id === typeId);
  const id = copying ? undefined : type?.id;
  const dismiss = () => { if (picking) setPicking(false); else if (!busy) onClose(); };
  useCancelOnEscape(picking, dismiss);
  async function choose(next: string | null) {
    const target = config.activityTypes.find((item) => item.id === next);
    if (!target || next === typeId) return;
    const removed = fields.filter((field) => !target.fields.some((item) => item.id === field.fieldId));
    if (removed.length && !await showConfirm({ title: 'Change activity type?', message: 'These fields will be removed: ' + removed.map((field) => field.label).join(', '), confirmLabel: 'Change type' })) return;
    const fresh = target.fields.filter((field) => field.required || fields.some((row) => row.fieldId === field.id)).map((field, index) => {
      const kept = fields.find((row) => row.fieldId === field.id);
      return kept ? { ...kept, required: kept.required || !!field.required } : newField(field, index);
    });
    setTypeId(target.id); setFields(fresh); setError('');
    setSelected(type ? target.edges.filter((edge) => target.id !== type.activityTypeId || type.transitionIds.includes(edge.id)).map((edge) => edge.id) : []);
  }
  async function persist() {
    if (busy || !active) return;
    setBusy(true); setError('');
    try {
      await save({
        id, name: name.trim(), description: description.trim(), icon, color, action: 'requestType', activityTypeId: typeId,
        revision: id ? type?.revision : undefined, groupIds: type?.groupIds ?? (editor.group ? [editor.group] : []),
        fields, workflowIds: active.edges.map((edge) => edge.id),
        transitionIds: active.edges.filter((edge) => selected.includes(edge.id)).map((edge) => edge.id),
      });
      onClose();
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }
  const Icon = requestIcon(icon);
  const cancel = <ActionButton text="Cancel" enabled={!busy} onClick={dismiss} />;
  const submit = <ActionButton text={id ? 'Update' : 'Create'} color="black" enabled={!busy && !!name.trim()} onClick={() => void persist()} />;
  return <WizardShell steps={steps} stepIndex={step} onClose={dismiss} error={error} footer={<>
    {cancel}
    <div className="inline">
      {step > 0 && <ActionButton text="Back" enabled={!busy} onClick={() => { setError(''); setStep(step - 1); }} />}
      {step < 2 ? <ActionButton text="Next" color="black" enabled={!!name.trim() && !!active} onClick={() => {
        if (!active) return;
        if (step === 0 && !fields.length) setFields(active.fields.filter((field) => field.required).map(newField));
        if (step === 1 && fields.some((field) => field.required && ['MULTI_SELECT', 'SINGLE_SELECT'].includes(field.type) && !field.optionIds.length)) {
          setError('Enable an option for each required selection.'); return;
        }
        setError(''); setStep(step + 1);
      }} /> : submit}
    </div>
  </>}>
    <h2>{steps[step].label}</h2>
    {step === 0 && <>
      <label style={settingsModalLabelStyle}>Name</label>
      <input autoFocus maxLength={120} value={name} onChange={(event) => setName(event.target.value)} style={settingsModalInputStyle} />
      <div style={{ display: 'grid', gridTemplateColumns: '160px 1fr', gap: 16, marginTop: 16 }}>
        <div>
          <label style={settingsModalLabelStyle}>Colour</label>
          <input type="color" value={color} onChange={(event) => setColor(event.target.value)} aria-label="Colour" style={{ ...settingsModalInputStyle, height: 40, padding: 4 }} />
        </div>
        <div>
          <label style={settingsModalLabelStyle}>Icon</label>
          <button type="button" onClick={() => setPicking(true)} aria-label="Choose icon" title="Choose icon"
            style={{ width: 40, height: 40, borderRadius: 8, border: '1px solid #EAECF0', background: '#F9FAFB', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color }}>
            <Icon size={20} />
          </button>
        </div>
      </div>
      <label style={{ ...settingsModalLabelStyle, marginTop: 16 }}>Description</label>
      <textarea rows={3} maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} style={{ ...settingsModalTextareaStyle, minHeight: 72 }} />
      <label style={{ ...settingsModalLabelStyle, marginTop: 16 }}>Activity type</label>
      <ActivityTypeTagSelector
        types={config.activityTypes.map((item) => ({ key: item.key || item.id, name: item.name, icon: item.icon, color: item.color }))}
        value={active ? (active.key || active.id) : null}
        onChange={(key) => {
          const match = config.activityTypes.find((item) => (item.key || item.id) === key);
          void choose(match?.id ?? null);
        }}
        placeholder="Select type"
        allowClear={false}
      />
      {!config.activityTypes.length && <p>No activity types with a screen are available in this workspace.</p>}
      {type?.repair && <p role="alert">This configuration needs review. Check the activity type and reselect its fields before saving.</p>}
      {picking && <IconPickerModal selectedIcon={icon} onSelect={(value) => { setIcon(value); setPicking(false); }} onClose={() => setPicking(false)} />}
    </>}
    {step === 1 && active && <ActivityFieldConfiguration available={active.fields} fields={fields} onChange={setFields} caption="On this request" />}
    {step === 2 && active && <>
      <p>Only the requester can use enabled transitions from the current status.</p>
      {!active.edges.length && <p>No transitions are available for this workflow.</p>}
      {active.edges.map((edge) => {
        const label = edge.from + ' → ' + edge.to;
        const enabled = selected.includes(edge.id);
        return <div className="request-editor-edge" key={edge.id}><span>{label}</span>
          <Enabled value={enabled} name={label} busy={busy} onChange={() => setSelected(enabled ? selected.filter((item) => item !== edge.id) : [...selected, edge.id])} />
        </div>;
      })}
    </>}
  </WizardShell>;
}
