import {useState} from 'react';
import ActionButton from '../../../../shared/components/ActionButton';
import HomeModules from '../../components/HomeModules';
import {supportSections,defaultSections} from '../../components/portal-layout';
import type {Portal} from '../../api/management';

export default function CustomerHomeSection({portal,disabled,save}:{portal:Portal;disabled:boolean;save:(data:unknown)=>Promise<unknown>}){
  const [sections,setSections]=useState(()=>supportSections(portal.branding.sections||defaultSections(portal.type)));
  return <div className="portal-config-section">
    <p className="portal-help">Choose the order customers see when they sign in. The request table shows 20 requests per page, with the latest updates first.</p>
    <HomeModules type={portal.type} sections={sections} onChange={setSections} disabled={disabled}/>
    <div className="actions">
      <ActionButton text="Save layout" color="black" enabled={!disabled} onClick={()=>void save({branding:{accent:'system',welcome:'',...portal.branding,hasLogo:undefined,sections}})}/>
      <ActionButton text="Reset to defaults" enabled={!disabled} onClick={()=>setSections(defaultSections(portal.type))}/>
    </div>
  </div>;
}
