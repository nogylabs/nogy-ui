import { useState } from 'react';
import ActionButton from '../../../shared/components/ActionButton';
import ResponsiveSheet from '../../../shared/components/ResponsiveSheet';
import FilterOptionMultiSelector, {type FilterOptionItem} from '../../../shared/components/FilterOptionMultiSelector';
import SettingsToggleRow from '../../../shared/components/settings/SettingsToggleRow';

export const conditions = [
  ['requestTypeIds','Request type'], ['priorityKeys','Priority'], ['organizationPortalIds','Organisation'],
] as const;
export const goals = [
  ['responseMinutes','Time to first response'], ['resolutionMinutes','Time to resolution'],
] as const;
export type Goal = typeof goals[number][0];
export type Condition = typeof conditions[number][0];
export type Options = Record<Condition,FilterOptionItem[]>;
export type Rule = Record<Condition,string[]> & Record<Goal,number|null> & {
  id?:string; name:string; business:boolean; enabled:boolean;
};
export const isDefault = (r:Rule) => conditions.every(([key])=>!r[key].length);
export function minutesLabel(n:number) {
  return [n>=60 && Math.floor(n/60)+'h',n%60 && n%60+'m'].filter(Boolean).join(' ');
}
type Props = {
  initial:Rule; adding:boolean; fallback:boolean; options:Options; workingHours:string;
  busy:boolean; error:string; close:()=>void; save:(r:Rule)=>void;
};

export default function SlaRuleEditor({initial,adding,fallback,options,workingHours,busy,error,close,save}:Props) {
  const [rule,setRule] = useState(initial);
  const [warning,setWarning] = useState('');
  function update(change:Partial<Rule>) {
    setWarning('');
    setRule(prev=>({...prev,...change}));
  }
  return <ResponsiveSheet open placement="form" title={adding?'Add SLA rule':'Edit SLA rule'}
    onClose={()=>{if(!busy)close()}}
    footer={<div className="sla-actions">
      <ActionButton text="Cancel" onClick={close} enabled={!busy}/>
      <ActionButton type="submit" form="sla-edit" color="black" text={busy?'Saving…':'Save rule'} enabled={!busy}/>
    </div>}>
    <form id="sla-edit" className="sla-edit" onSubmit={event=>{
      event.preventDefault();
      if (busy) return;
      if (!rule.name.trim()) return setWarning('Enter a rule name.');
      if (!fallback && isDefault(rule)) return setWarning('Choose at least one condition or edit the desk default.');
      if (!rule.responseMinutes && !rule.resolutionMinutes) return setWarning('Enter at least one target in minutes.');
      save({...rule,name:rule.name.trim()});
    }}>
      <label>Rule name<input required maxLength={120} value={rule.name} disabled={busy} onChange={e=>update({name:e.target.value})}/></label>
      {fallback ? <p>The desk default applies last to requests without a matching target.</p> :
        <><h3>Applies to</h3><p>Leave a condition empty to match any value. A request must match each condition you set.</p>
        {conditions.map(([key,label])=><div key={key} className="sla-control">{label}
          <FilterOptionMultiSelector options={options[key]} value={rule[key]} aria-label={label} disabled={busy}
            placeholder="Any" onChange={ids=>update({[key]:ids})}/>
        </div>)}</>}
      <h3>Targets</h3>
      <p>Enter minutes for one or both fields. A blank field {fallback?'has no default target.':'uses the next matching rule.'}</p>
      {goals.map(([key,label])=><label key={key}>{label}
        <div className="sla-duration"><input type="number" min="1" max="525600" step="1" disabled={busy}
          placeholder="Minutes" value={rule[key]??''} onChange={e=>update({[key]:e.target.value===''?null:Number(e.target.value)})}/>
          <span>{rule[key]?minutesLabel(rule[key]):'—'}</span></div>
      </label>)}
      <SettingsToggleRow title="Working hours" description={workingHours ? (rule.business ? workingHours : 'Off counts time 24/7. Turn on to use '+workingHours) : 'Configure the working calendar first. Off counts time 24/7.'}
        enabled={rule.business} isReadOnly={false} disabled={busy || (!workingHours && !rule.business)} onToggle={business=>update({business})}/>
      <SettingsToggleRow title="Enabled" description="Changes apply to new SLA cycles." enabled={rule.enabled}
        isReadOnly={false} disabled={busy} onToggle={enabled=>update({enabled})}/>
      {(warning || error) && <p role="alert">{warning || error}</p>}
    </form>
  </ResponsiveSheet>;
}
