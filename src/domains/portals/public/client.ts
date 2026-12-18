// The public shell runs on either a dedicated origin or a reserved installation path.
export const basePath = location.pathname.match(/^\/portals\/[a-z0-9-]+(?=\/|$)/)?.[0] || '';
export const portalRoute = location.pathname.slice(basePath.length) || '/';
export const homeUrl = basePath + '/';
export const publicApi = basePath + '/api/public/portals';

export class PublicError extends Error { constructor(readonly status:number,message:string){super(message);} }
let csrf = '';
export const setCsrf=(value:string)=>{csrf=value;};
export async function publicRequest<T>(path:string, method='GET', body?:unknown, signal?:AbortSignal, requestId?:string):Promise<T> {
  const headers=new Headers({Accept:'application/json'});
  if(body!==undefined)headers.set('Content-Type','application/json');
  if(csrf && method!=='GET')headers.set('X-Portal-CSRF',csrf);
  if(requestId)headers.set('Idempotency-Key',requestId);
  const res=await fetch(publicApi+path,{headers,method,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',credentials:'same-origin',signal});
  if(!res.ok){const payload=await res.json().catch(()=>({}));throw new PublicError(res.status,payload.error||payload.message||'This page is unavailable.');}
  return (res.status===204 || res.status===202 ? undefined : await res.json()) as T;
}
