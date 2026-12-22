import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Play, Plus, Timer, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import ActionButton from '../../../../shared/components/ActionButton';
import ActionIconButton from '../../../../shared/components/ActionIconButton';
import ActivityTypeTagSelector from '../../../../shared/components/ActivityTypeTagSelector';
import PriorityOptionSelector from '../../../../shared/components/PriorityOptionSelector';
import { SettingsCardShell } from '../../../../shared/components/settings/SettingsCardShell';
import SettingsToggleRow from '../../../../shared/components/settings/SettingsToggleRow';
import { showConfirm } from '../../../../shared/components/notice';
import { SLA_STATES } from '../../../../shared/components/SlaIndicator';
import { errorMessage, portalRequest } from '../../api/management';
import SlaRuleEditor, { conditions, goals, isDefault, minutesLabel, type Goal, type Options, type Rule } from '../../components/SlaRuleEditor';

type Props = {path:string;revision:number;canManage:boolean;busy:boolean;onSaved:(rev:number)=>void};
type Settings = {
  rules:Rule[]; options:Options; workingHours:{days:number[];start:string;end:string;zone:string}|null;
};
type Match = Partial<Record<'response'|'resolution',{minutes:number;ruleName:string;business:boolean}>>;
const card = {padding:'clamp(14px, 2vw, 24px)',marginTop:16};
const blank:Rule = {name:'',requestTypeIds:[],priorityKeys:[],organizationPortalIds:[],
  enabled:true,business:false,responseMinutes:null,resolutionMinutes:null};

type Tone = keyof typeof SLA_STATES;
const LEGEND_ROWS: {tone:Tone;help:string}[] = [
  {tone:'running',help:'Clock is open and within the target.'},
  {tone:'met',help:'Completed within the target.'},
  {tone:'paused',help:'Paused when the customer status is Waiting for you. The resolution clock resumes when the request leaves waiting or the customer replies.'},
  {tone:'stopped',help:'Stopped when Cancelled, when first response ends unanswered, or the clock is otherwise no longer timing.'},
  {tone:'risk',help:'At risk while the clock is running and about 80% of the target has been used.'},
  {tone:'breached',help:'Breached once the due time has passed, including when completed late.'},
];

function TestRequest({path,options,disabled}:{path:string; options:Options; disabled:boolean}) {
  const [sample,setSample] = useState({requestTypeIds:'',priorityKeys:'',organizationPortalIds:'__NONE__'});
  const [result,setResult] = useState<Match>();
  const [testing,setTesting] = useState(false);
  const [error,setError] = useState('');
  async function test() {
    setTesting(true); setError(''); setResult(undefined);
    try {
      const data=await portalRequest<{matched:Match}>(path,'POST',{action:'testSlaRules',
        requestTypeId:sample.requestTypeIds,priorityKey:sample.priorityKeys,organizationPortalId:sample.organizationPortalIds});
      setResult(data.matched);
    } catch(e) {setError(errorMessage(e))} finally {setTesting(false)}
  }
  const locked = testing || disabled;
  return <section>
    <h3>Test a request</h3>
    <p>See which saved rule sets each target without creating a request.</p>
    <div className="sla-inputs sla-test-inputs">
      <div className="sla-control">Request type
        <ActivityTypeTagSelector
          types={options.requestTypeIds.map(o=>({key:o.id,name:o.label,icon:o.icon,color:o.color}))}
          value={sample.requestTypeIds||null}
          disabled={locked}
          allowClear={false}
          placeholder="Choose request type"
          onChange={key=>{setSample({...sample,requestTypeIds:key||''});setResult(undefined);setError('')}}
        />
      </div>
      <div className="sla-control">Organisation
        <ActivityTypeTagSelector
          types={options.organizationPortalIds.map(o=>({key:o.id,name:o.label,icon:o.icon||'Building2',color:o.color}))}
          value={sample.organizationPortalIds||null}
          disabled={locked}
          allowClear={false}
          placeholder="Choose organisation"
          onChange={key=>{setSample({...sample,organizationPortalIds:key||'__NONE__'});setResult(undefined);setError('')}}
        />
      </div>
      <div className="sla-control">Priority
        <PriorityOptionSelector
          options={options.priorityKeys.map(o=>({id:o.id,label:o.label,color:o.color}))}
          value={sample.priorityKeys||null}
          disabled={locked}
          allowClear
          placeholder="No priority"
          onChange={id=>{setSample({...sample,priorityKeys:id||''});setResult(undefined);setError('')}}
        />
      </div>
    </div>
    <div className="sla-test-actions">
      <ActionButton text={testing?'Testing…':'Test request'} icon={Play} color="black"
        enabled={!testing && !disabled && !!sample.requestTypeIds} onClick={test}/>
    </div>
    {error && <p role="alert">{error}</p>}
    {result && <div role="status" className="sla-results">{goals.map(([key,label])=>{
      const hit=result[key==='responseMinutes'?'response':'resolution'];
      return <div key={key}><strong>{label}</strong><br/>{hit
        ? [hit.ruleName,minutesLabel(hit.minutes),hit.business?'Working hours':'24/7'].join(' · ') : 'No target'}</div>;
    })}</div>}
  </section>;
}

export default function SlaRulesSection({path,revision,canManage,busy,onSaved}:Props) {
  const [data,setData]=useState<Settings>();
  const [error,setError]=useState('');
  const [saving,setSaving]=useState(false);
  const [saved,setSaved]=useState(false);
  const [field,setField]=useState<Goal|''>('');
  const [search,setSearch]=useState('');
  const [edit,setEdit]=useState<{index:number;rule:Rule}>();
  const disabled=busy || saving;
  useEffect(()=>{
    const abort=new AbortController();
    portalRequest<Settings>(path,'POST',{action:'listSlaRules'},undefined,abort.signal)
      .then(value=>{if(!abort.signal.aborted)setData(value)})
      .catch(e=>{if(!abort.signal.aborted)setError(errorMessage(e))});
    return ()=>abort.abort();
  },[path]);

  if(!data) return error?<p role="alert">{error}</p>:<p role="status">Loading SLA rules…</p>;
  const {options,rules,workingHours:hours}=data;
  const workingHours=hours?hours.days.map(day=>['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][day]).join(', ')+
    ' · '+hours.start+'–'+hours.end+' · '+hours.zone:'';
  const fallbackIndex=rules.findIndex(isDefault);
  const limit=fallbackIndex<0?rules.length:fallbackIndex;
  async function save(next:Rule[]) {
    if(!canManage || disabled) return;
    setError(''); setSaving(true); setSaved(false);
    try {
      const result=await portalRequest<{portal:{revision:number};rules:Rule[]}>(path,'POST',
        {action:'saveSlaRules',rules:next},revision);
      setData(prev=>prev && {...prev,rules:result.rules});
      onSaved(result.portal.revision); setEdit(undefined); setSaved(true);
    } catch(e) {setError(errorMessage(e))} finally {setSaving(false)}
  }
  function move(index:number,direction:number) {
    const next=rules.slice();
    next.splice(index+direction,0,...next.splice(index,1));
    void save(next);
  }
  function open(index:number,rule:Rule) {
    setError(''); setSaved(false); setEdit({index,rule});
  }
  const fields=[{key:'' as const,label:'All fields'},
    ...goals.map(([key,label])=>({key,label}))];
  return <>
    <SettingsCardShell style={card}>
      <div className="customers-access-layout sla-layout sla-indicators-test">
        <aside>
          <h3>SLA indicators</h3>
          <ul className="sla-legend">
            {LEGEND_ROWS.map(row=>{
              const {icon:Icon,label}=SLA_STATES[row.tone];
              return <li className="sla-legend-row" key={row.tone}>
                <span className="sla-pill" data-tone={row.tone}><Icon size={15}/>{label}</span>
                <span className="sla-legend-help">{row.help}</span>
              </li>;
            })}
          </ul>
        </aside>
        <TestRequest key={revision} path={path} options={options} disabled={disabled}/>
      </div>
    </SettingsCardShell>
    <SettingsCardShell style={card}>
      <div className="customers-access-layout sla-layout">
        <aside>
          <h3>SLA fields</h3>
          <input type="search" placeholder="Search SLA fields" aria-label="Search SLA fields" value={search} onChange={e=>setSearch(e.target.value)}/>
          {fields.filter(f=>!f.key || f.label.toLowerCase().includes(search.trim().toLowerCase())).map(({key,label})=>
            <button type="button" key={key} className="sla-field" aria-pressed={field===key} onClick={()=>setField(key)}>
              <Timer size={17}/>{label}<span title="Enabled rules">{rules.filter(r=>r.enabled && (!key || r[key])).length}</span>
            </button>)}
          <p>Counts show enabled rules.</p>
          <Link to="/settings/working-calendar">Working calendar</Link>
          <p>{workingHours || 'Set up working hours to use this calendar.'}</p>
        </aside>
        <section>
          <div className="sla-heading"><h3>Rules &amp; conditions</h3>
            {canManage && <ActionButton icon={Plus} color="black" text={fallbackIndex<0?'Set desk default':'Add rule'}
              enabled={!disabled} onClick={()=>open(-1,fallbackIndex<0?{...blank,name:'Desk default',responseMinutes:240,resolutionMinutes:1440}:
                {...blank,...(field?{[field]:field==='responseMinutes'?240:1440}:{})})}/>}
          </div>
          <p>Each field uses the first matching target, from top to bottom. {field?'Select All fields to reorder rules.':'The desk default stays last.'}</p>
          {error && !edit && <p role="alert">{error}</p>}
          {saved && <p role="status">Rules saved for new SLA cycles.</p>}
          <div className="sla-table-wrap"><table className="customers-access-table sla-table">
            <thead><tr><th>Rule</th><th>Applies to</th><th>Targets</th><th>Enabled</th>{canManage && <th>Actions</th>}</tr></thead>
            <tbody>{rules.map((rule,index)=>{
              if (field && !rule[field]) return null;
              const fallback=isDefault(rule);
              return <tr key={rule.id || index}>
                <td data-label="Rule"><strong>{fallback?'':(index+1)+'. '}{rule.name}</strong>
                  <div>{rule.business?'Working hours':'24/7'}</div></td>
                <td data-label="Applies to">{fallback?'All other requests':conditions.map(([key,label])=>rule[key].length?
                  <div key={key}><small>{label}</small>{rule[key].map(id=>options[key].find(o=>o.id===id)?.label||'Unavailable').join(', ')}</div>:null)}</td>
                <td data-label="Targets">{goals.map(([key])=>rule[key]!=null && <div key={key}>
                  <small>{key==='responseMinutes'?'First response':'Resolution'}</small>{minutesLabel(rule[key])}</div>)}</td>
                <td data-label="Enabled"><SettingsToggleRow compact title={rule.name} description="" isReadOnly={!canManage}
                  enabled={rule.enabled} disabled={disabled} onToggle={enabled=>save(rules.map(r=>r===rule?{...r,enabled}:r))}/></td>
                {canManage && <td data-label="Actions"><div className="sla-actions">
                  {!field && !fallback && <>
                    <ActionIconButton icon={ArrowUp} title={'Move up '+rule.name} disabled={disabled||index===0} onClick={()=>move(index,-1)}/>
                    <ActionIconButton icon={ArrowDown} title={'Move down '+rule.name} disabled={disabled||index+1>=limit} onClick={()=>move(index,1)}/>
                  </>}
                  <ActionIconButton icon={Pencil} title={'Edit '+rule.name} disabled={disabled} onClick={()=>open(index,rule)}/>
                  {!fallback && <ActionIconButton icon={Trash2} title={'Delete '+rule.name} disabled={disabled}
                    onClick={async()=>{if(await showConfirm({variant:'warning',title:'Delete rule?',message:rule.name+' will stop applying to new cycles.',confirmLabel:'Delete'}))
                      await save(rules.filter(r=>r!==rule))}}/>}
                </div></td>}
              </tr>;
            })}</tbody>
          </table></div>
          {!rules.some(r=>!field||r[field]) && <p>No targets configured for this selection.</p>}
        </section>
      </div>
    </SettingsCardShell>
    {edit && <SlaRuleEditor initial={edit.rule} adding={edit.index<0}
      fallback={edit.index<0?fallbackIndex<0:isDefault(edit.rule)} options={options} workingHours={workingHours}
      error={error} busy={disabled} close={()=>{setEdit(undefined);setError('')}} save={rule=>{
        const next=rules.slice();
        if(edit.index<0) next.splice(limit,0,rule); else next[edit.index]=rule;
        void save(next);
      }}/>}
  </>;
}
