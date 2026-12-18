import {useEffect} from 'react';
import {getRuntimeApiBase} from '../../../shared/lib/runtime-api-base';

export default function PortalRedirect(){
  useEffect(()=>{
    location.replace(getRuntimeApiBase()+'/api/portal-redirect'+location.pathname.slice('/portals'.length));
  },[]);
  return <main><p role="status">Opening portal…</p></main>;
}
