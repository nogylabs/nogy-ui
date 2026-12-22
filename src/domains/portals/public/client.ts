// Core marks only a validated, installation-wide custom Help Centre host.
export const hostedHelp = typeof document !== 'undefined' && Boolean(document.querySelector('meta[name="nogy-help-root"]'));
export const helpPath = (suffix = '') => hostedHelp ? suffix || '/' : '/help' + suffix;
export const helpLocation = hostedHelp ? '/help' + location.pathname : location.pathname;
const spaceMatch = helpLocation.match(/^\/help\/(docs|support)\/(?!sign-in(?:\/|$))([a-z0-9]+(?:-[a-z0-9]+)*)(?=\/|$)/);
export const spaceKind = spaceMatch?.[1] || '';
export const centreRoute = !spaceMatch && (helpLocation === '/help' || helpLocation.startsWith('/help/'));
export const basePath = spaceMatch ? helpPath(spaceMatch[0].slice(5)) : centreRoute && !hostedHelp ? '/help' : '';
export function portalRouteFromPath(pathname = location.pathname) {
  const raw = pathname.slice(basePath.length) || '/';
  return spaceKind === 'docs' && /^\/articles\/[a-z0-9-]+$/.test(raw)
    ? '/docs/' + raw.slice('/articles/'.length)
    : raw;
}
export const portalRoute = portalRouteFromPath();
export const homeUrl = spaceKind === 'docs' ? basePath : basePath + '/';
export const articleHref = (slug: string) => (spaceKind === 'docs' ? basePath + '/articles/' : (basePath || '') + '/docs/') + slug;
export const publicApi = centreRoute && !spaceMatch ? helpPath('/api/help-centre') : (basePath || '') + '/api/public/portals';
export const centreApi = helpPath('/api/help-centre');

export class PublicError extends Error { constructor(readonly status:number,message:string){super(message);} }
let csrf = '';
export const setCsrf=(value:string)=>{csrf=value;};
export async function publicRequest<T>(path:string, method='GET', body?:unknown, signal?:AbortSignal, requestId?:string, api=publicApi):Promise<T> {
  const headers=new Headers({Accept:'application/json'});
  if(body!==undefined)headers.set('Content-Type','application/json');
  if(csrf && method!=='GET')headers.set('X-Portal-CSRF',csrf);
  if(requestId)headers.set('Idempotency-Key',requestId);
  const res=await fetch(api+path,{headers,method,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',credentials:'same-origin',signal});
  if(!res.ok){const payload=await res.json().catch(()=>({}));throw new PublicError(res.status,payload.error||payload.message||'This page is unavailable.');}
  return (res.status===204 || res.status===202 ? undefined : await res.json()) as T;
}
export const centreRequest = <T>(path:string, method='GET', body?:unknown, signal?:AbortSignal) =>
  publicRequest<T>(path, method, body, signal, undefined, centreApi);
export async function publicDownload(path:string, api=publicApi){
  const res=await fetch(api+path,{credentials:'same-origin',cache:'no-store'});
  if(!res.ok){const payload=await res.json().catch(()=>({}));throw new PublicError(res.status,payload.error||payload.message||'This file is unavailable.');}
  return res.blob();
}
