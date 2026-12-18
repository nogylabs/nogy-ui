import HomeModules from '../../components/HomeModules';
import PortalAccent from '../../components/PortalAccent';
import { useState } from 'react';
import ActionButton from '../../../../shared/components/ActionButton';
import { accents, type Portal } from '../../api/management';
import { sectionLabels, defaultSections } from '../../components/portal-layout';

type BrandingPayload = { accent: string; colour?:string; welcome: string; sections: string[]; version?: number };

type Props = {
  portal: Portal;
  logo:(image:string|null)=>Promise<unknown>;
  disabled?: boolean;
  save: (branding: BrandingPayload) => Promise<void>;
};

export default function AppearanceSection({ portal, disabled, save,logo }: Props) {
  const branding = portal.branding || {};
  const [welcome, setWelcome] = useState(branding.welcome || '');
  const [accent, setAccent] = useState(branding.accent || 'system');
  const [colour,setColour]=useState(branding.colour||'#175cd3');
  const active=accent==='custom'?colour:accents[accent];
  const [sections, setSections] = useState(
    branding.sections?.length ? branding.sections : defaultSections(portal.type),
  );
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function onSave() {
    if (busy || disabled) return;
    setBusy(true);
    setMsg('');
    try {
      await save({ accent, colour, welcome, sections, version: 1 });
      
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not save appearance.');
    } finally {
      setBusy(false);
    }
  }

  const docs = portal.type === 'DOCUMENTATION';
  const preview = (
    <div className="portal-preview" style={{ borderTopColor: active }}>
      <small>Visitor preview</small>
      <h2 style={{ color: active }}>{portal.name}</h2>
      {sections.map((k) => (
        <p key={k}>{k === 'welcome' ? welcome || 'How can we help?' : sectionLabels[k] || k}</p>
      ))}
      {!docs && <strong>Submit a request</strong>}
    </div>
  );

  return (
    <div className="portal-config-section">
      <p className="portal-help">
        Portal colours and welcome copy. Installation Look and Feel is unchanged. 
      </p>
      <div className="columns">
        <div>
          <label>
            Welcome message
            <textarea maxLength={240} rows={4} value={welcome} disabled={busy || disabled} onChange={(e) => setWelcome(e.target.value)} />
          </label>
          <PortalAccent {...{accent,colour,setAccent,setColour}} disabled={busy||disabled}/>
          <h3>Portal logo</h3>
          <p>Only this portal uses the logo. Choose a PNG or JPEG up to 64 KiB.</p>
          <input aria-label="Portal logo" disabled={busy||disabled} type="file" accept="image/png,image/jpeg" onChange={e=>{
            const file=e.target.files?.[0];e.target.value=''; if(!file)return;
            if(file.size>65536){setMsg('Choose a logo up to 64 KiB.');return}
            setMsg('');const reader=new FileReader();
            reader.onload=()=>void logo(String(reader.result).split(',')[1]);
            reader.onerror=()=>setMsg('Unable to read the file.');
            reader.readAsDataURL(file);
          }}/>
          {branding.hasLogo&&<ActionButton text="Remove logo" enabled={!disabled} onClick={()=>void logo(null)}/>}
          {docs&&<HomeModules sections={sections} type={portal.type} onChange={setSections} disabled={busy||disabled}/>}
          <div className="actions" style={{ marginTop: 16 }}>
            <ActionButton text="Save appearance" color="black" enabled={!busy && !disabled} onClick={() => void onSave()} />
          </div>
          {msg && <p role="status">{msg}</p>}
        </div>
        {preview}
      </div>
    </div>
  );
}
