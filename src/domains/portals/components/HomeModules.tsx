import {ArrowDown,ArrowUp} from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import {defaultSections,sectionLabels,requiredModules} from './portal-layout';
import {settingsTableStyle,settingsHeaderCellStyle,settingsHeaderRowStyle,settingsCellStyle,settingsRowStyle} from '../../../shared/components/settings/settingsTableStyles';

export default function HomeModules({sections,type,onChange,disabled}:{sections:string[];type:string;onChange:(ids:string[])=>void;disabled?:boolean}){
  const move=(at:number,delta:number)=>{
    const next=[...sections];
    next.splice(at+delta,0,...next.splice(at,1));
    onChange(next);
  };
  const ids=[...sections,...defaultSections(type).filter(id=>!sections.includes(id))];
  return <div style={{overflowX:'auto'}}><table className="home-modules" style={settingsTableStyle}>
    <thead><tr style={settingsHeaderRowStyle}>{['Module','Visibility','Position'].map(label=><th key={label} style={settingsHeaderCellStyle}>{label}</th>)}</tr></thead>
    <tbody>{ids.map(id=>{
      const index=sections.indexOf(id);
      const required=type==='SERVICE_DESK'&&requiredModules.includes(id);
      return <tr key={id} style={settingsRowStyle}>
        <td style={settingsCellStyle}>{sectionLabels[id]}</td>
        <td data-label="Visibility" style={settingsCellStyle}>{required?'Always shown':<label className="inline">
          <input type="checkbox" role="switch" disabled={disabled} checked={index>=0} aria-label={'Show '+sectionLabels[id]}
           onChange={()=>onChange(index<0?[...sections,id]:sections.filter(k=>k!==id))}/>{index<0?'Hidden':'Shown'}</label>}</td>
        <td data-label="Position" style={settingsCellStyle}>{index>=0&&<div style={{display:'flex',gap:6}}>
          <ActionButton icon={ArrowUp} text="Up" enabled={!disabled&&index>0} onClick={()=>move(index,-1)}/>
          <ActionButton icon={ArrowDown} text="Down" enabled={!disabled&&index<sections.length-1} onClick={()=>move(index,1)}/>
        </div>}</td>
      </tr>
    })}</tbody>
  </table></div>;
}
