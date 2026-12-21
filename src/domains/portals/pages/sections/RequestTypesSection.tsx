import { useEffect, useState } from 'react';
import { Copy, Pencil, Plus } from 'lucide-react';
import ActionButton from '../../../../shared/components/ActionButton';
import ActionIconButton from '../../../../shared/components/ActionIconButton';
import FilterOptionMultiSelector from '../../../../shared/components/FilterOptionMultiSelector';
import SettingsToggleRow from '../../../../shared/components/settings/SettingsToggleRow';
import { getLucideIconByName } from '../../../../shared/lib/lucideIcon';
import { errorMessage, portalRequest } from '../../api/management';
import RequestGroupSheet from '../../components/RequestGroupSheet';
import RequestTypeWizard, { requestIcon, type Configuration, type Editor, type RequestType } from '../../components/RequestTypeWizard';

type Props = { path: string; revision: number; canManage: boolean; busy: boolean; save: (data: unknown) => Promise<unknown> };

function GroupTypeIcon({ icon }: { icon: string }) {
  const Icon = requestIcon(icon);
  return (
    <span
      aria-hidden
      style={{
        width: 28,
        height: 28,
        borderRadius: 8,
        background: '#f2f4f7',
        color: '#344054',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <Icon size={14} />
    </span>
  );
}

export default function RequestTypesSection({ path, revision, canManage, busy, save }: Props) {
  const [config, setConfig] = useState<Configuration>();
  const [error, setError] = useState('');
  const [group, setGroup] = useState('');
  const [groupQuery, setGroupQuery] = useState('');
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState<Editor>();
  const [loaded, setLoaded] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    portalRequest<Configuration>(path + '/desk/request-types', 'GET', undefined, undefined, controller.signal)
      .then((result) => { if (!controller.signal.aborted) { setConfig(result); setLoaded(revision); setError(''); } })
      .catch((e) => { if (!controller.signal.aborted) setError(errorMessage(e)); });
    return () => controller.abort();
  }, [path, revision]);
  if (!config) return <p role="status">{error || 'Loading request types…'}</p>;
  const matches = (item: { name: string; description: string }, q: string) => (item.name + ' ' + item.description).toLowerCase().includes(q.trim().toLowerCase());
  const groups = config.groups.filter((item) => matches(item, groupQuery));
  const types = config.types.filter((item) => (!group || item.groupIds.includes(group)) && matches(item, query));
  const disabled = busy || loaded !== revision;
  function update(type: RequestType, data: object) {
    if (disabled) return;
    void save({ id: type.id, revision: type.revision, ...data }).catch((e) => setError(errorMessage(e)));
  }
  return (
    <div className="portal-config-section" data-testid="request-types">
      {error ? <p role="alert">{error}</p> : null}
      <div className="customers-access-layout" style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 33%) minmax(0, 1fr)', gap: 20 }}>
        <aside>
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <input type="search" value={groupQuery} onChange={(event) => setGroupQuery(event.target.value)} placeholder="Search groups" aria-label="Search groups" style={input} />
            {canManage ? <ActionIconButton icon={Plus} disabled={disabled} title="Create group" ariaLabel="Create group" onClick={() => setEditor({ kind: 'group' })} /> : null}
          </div>
          <button type="button" onClick={() => setGroup('')} style={card(!group)}>All</button>
          {groups.map((item) => (
            <div key={item.id} style={{ display: 'flex', gap: 6, alignItems: 'stretch', marginTop: 8 }}>
              <button type="button" onClick={() => setGroup(item.id)} style={{ ...card(group === item.id), flex: 1, display: 'flex', alignItems: 'center', gap: 8, textAlign: 'left' }}>
                <GroupTypeIcon icon={item.icon} />
                <span>
                  <strong>{item.name}</strong>
                  {item.description ? <div style={{ color: '#64748b', fontSize: 12 }}>{item.description}</div> : null}
                </span>
              </button>
              {canManage ? <ActionIconButton icon={Pencil} title="Edit group" ariaLabel={'Edit group ' + item.name} disabled={disabled} onClick={() => setEditor({ kind: 'group', source: item })} /> : null}
            </div>
          ))}
          {!groups.length ? <p>{groupQuery ? 'No matching groups.' : 'Create groups to organise request types.'}</p> : null}
        </aside>
        <section>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search request types" aria-label="Search request types" style={{ ...input, maxWidth: 280 }} />
            {canManage ? <ActionButton color="black" icon={Plus} text="Create request type" enabled={!disabled} onClick={() => setEditor({ kind: 'type', group })} /> : null}
          </div>
          <div style={{ overflowX: 'auto', border: '1px solid var(--ng-border, #e2e8f0)', borderRadius: 12 }}>
            <table className="customers-access-table" style={{ width: '100%', minWidth: 640, borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Request type', 'Activity type', 'Groups', canManage ? 'Actions' : 'Status'].map((label) => (
                    <th key={label} style={th}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {types.map((type) => {
                  const Icon = requestIcon(type.icon);
                  const activity = config.activityTypes.find((item) => item.id === type.activityTypeId);
                  const ActivityIcon = getLucideIconByName(activity?.icon);
                  return (
                    <tr key={type.id} style={{ borderTop: '1px solid var(--ng-border, #e2e8f0)' }}>
                      <td style={td}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <Icon size={16} style={{ color: type.color || '#111827' }} />
                          <strong>{type.name}</strong>
                        </div>
                        {type.description ? <div style={{ color: '#64748b', fontSize: 12 }}>{type.description}</div> : null}
                        {type.repair ? <div style={{ fontSize: 12 }}>Needs review</div> : null}
                      </td>
                      <td style={td}>
                        {activity ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            {ActivityIcon ? <ActivityIcon size={16} style={{ color: activity.color || 'currentColor' }} /> : null}
                            <span style={{ fontWeight: 500 }}>{activity.name}</span>
                          </div>
                        ) : 'Unavailable'}
                      </td>
                      <td style={td}>
                        <FilterOptionMultiSelector aria-label={'Groups for ' + type.name} value={type.groupIds} disabled={!canManage || disabled}
                          options={config.groups.map((item) => ({ id: item.id, label: item.name }))} placeholder="No groups"
                          onChange={(groupIds) => update(type, { action: 'requestGroups', groupIds })} />
                      </td>
                      <td style={td}>
                        {canManage ? (
                          <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                            <ActionIconButton title={'Copy ' + type.name} icon={Copy} disabled={disabled} onClick={() => setEditor({ kind: 'type', source: type, copy: true, group })} />
                            <ActionIconButton title={'Edit ' + type.name} icon={Pencil} disabled={disabled} onClick={() => setEditor({ kind: 'type', source: type, group })} />
                            <SettingsToggleRow
                              compact
                              title={type.name}
                              description=""
                              enabled={type.enabled}
                              isReadOnly={false}
                              disabled={disabled || (!type.enabled && type.repair)}
                              disabledTitle="Needs review before this request type can be enabled"
                              onToggle={() => update(type, { action: 'requestEnabled', enabled: !type.enabled })}
                            />
                          </div>
                        ) : type.enabled ? 'Enabled' : 'Disabled'}
                      </td>
                    </tr>
                  );
                })}
                {!types.length ? (
                  <tr><td colSpan={4} style={td}>{query ? 'No matching request types.' : group ? 'No request types in this group.' : 'No request types yet.'}</td></tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <style>{`@media (max-width: 800px) { .customers-access-layout { grid-template-columns: 1fr !important; } } .customers-access-table th, .customers-access-table td { white-space: nowrap; } .customers-access-table td:first-child { white-space: normal; }`}</style>
      {editor?.kind === 'group' ? <RequestGroupSheet source={editor.source} types={config.types} onClose={() => setEditor(undefined)} save={save} /> : null}
      {editor?.kind === 'type' ? <RequestTypeWizard editor={editor} config={config} onClose={() => setEditor(undefined)} save={save} /> : null}
    </div>
  );
}

const input: React.CSSProperties = { padding: '8px 12px', border: '1px solid var(--ng-border, #e2e8f0)', borderRadius: 8, width: '100%' };
const th: React.CSSProperties = { textAlign: 'left', padding: '12px 14px', fontSize: 12, color: '#64748b', whiteSpace: 'nowrap' };
const td: React.CSSProperties = { padding: '12px 14px', verticalAlign: 'top' };
function card(active: boolean): React.CSSProperties {
  return {
    width: '100%',
    textAlign: 'left',
    padding: 12,
    borderRadius: 10,
    border: active ? '1px solid #111827' : '1px solid var(--ng-border, #e2e8f0)',
    background: active ? '#f8fafc' : '#fff',
    cursor: 'pointer',
  };
}
