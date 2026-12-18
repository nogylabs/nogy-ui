import SearchableSingleSelect from '../../../shared/components/SearchableSingleSelect';
import {accents} from '../api/management';

type Props={
  accent:string;
  colour:string;
  disabled?:boolean;
  setAccent:(id:string)=>void;
  setColour:(hex:string)=>void;
};

export default function PortalAccent({accent,colour,disabled,setAccent,setColour}:Props){
  return <>
      <h3>Accent</h3>
      <SearchableSingleSelect value={accent} allowClear={false} disabled={disabled}
        options={Object.entries(accents).map(([id,hex])=>({id,label:id.charAt(0).toUpperCase()+id.slice(1),secondary:id==='system'?'Use Look and Feel':id==='custom'?colour:hex}))}
        onChange={id=>{if(id)setAccent(id)}}/>
      {accent==='custom'&&<label>Portal accent<input type="color" disabled={disabled} value={colour} onChange={e=>setColour(e.target.value)}/></label>}
  </>;
}
