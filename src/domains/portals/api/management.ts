import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

export type PortalType = 'DOCUMENTATION' | 'SERVICE_DESK';
export interface PortalDomain {
  id: string; hostnameAscii: string; primary: boolean; detachedAt: string | null;
  state: string; routingState: string; tlsState: string; checkedAt: string | null;
  proofValidUntil: string | null; allowedActions: string[];
  checks: { kind: string; lastError: string | null; dueAt: string }[];
}
export interface Portal {
  documentationDescription:string; supportDescription:string;
  publicKey?:string|null;
  id: string; type: PortalType; name: string; slug: string; mode: string; desiredEnabled: boolean;
  servingReady: boolean; localPreviewAvailable: boolean; localGatewayPort: number; localPortalHostSuffix?: string; installationEnabled: boolean; dnsTarget: string | null; revision: number;
  branding: { hasLogo?:boolean;colour?:string;accent?: string; sections?: string[]; welcome?: string }; allowedActions: string[]; domains: PortalDomain[];
  portalAccess?: 'PUBLIC' | 'OPEN' | 'RESTRICTED'; organisationScope?: string; organisations?: { id: string; name: string }[]; organisationCount?: number; workspaceId?: string;
}
export interface Policy {
  enabled: boolean; ingressMode: string; dnsTarget: string | null; permittedSuffixes: string[];
  reservedHosts: string[]; approvedHostnames: string[]; maxPortals: number; maxDomains: number; proofTtlSeconds: number; revision: number;
}
export interface HelpCentreSettings {
  version: 1; logoMode: 'inherit' | 'custom'; accent: string; colour: string; welcome: string; documentationDescription:string; supportDescription:string;
  documentationModules: string[]; supportModules: string[]; documentationEnabled: boolean; supportEnabled: boolean;
}
export interface HelpCentrePayload {
  customDomain: string | null;
  allowedCustomDomain: string | null;
  customDomainEnabled: boolean;
  localPreview: boolean;
  helpCentreUrl: string;
  canEdit: boolean; revision: number; enabled: boolean; ingressMode: string; dnsTarget: string | null;
  permittedSuffixes: string[]; reservedHosts: string[]; approvedHostnames: string[];
  maxPortals: number; maxDomains: number; proofTtlSeconds: number; settings: HelpCentreSettings;
  preview: {
    welcome: string; documentationDescription:string; supportDescription:string; accent: string; colour?: string; documentationModules: string[]; supportModules: string[];
    documentationEnabled: boolean; supportEnabled: boolean; hasLogo: boolean; inheritedLogo: boolean; applicationName: string;
  };
}
export class PortalRequestError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
export async function portalRequest<T>(path: string, method = 'GET', data?: unknown, revision?: number, signal?: AbortSignal, idempotencyKey?: string): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' });
  const token = localStorage.getItem('token');
  if (token) headers.set('Authorization', 'Bearer ' + token);
  if(idempotencyKey) headers.set('Idempotency-Key',idempotencyKey);
  if (revision !== undefined) headers.set('If-Match', String(revision));
  if (data !== undefined) headers.set('Content-Type', 'application/json');
  const response = await fetch(getRuntimeApiBase() + path, { method, headers, signal, credentials: 'include',
    cache: 'no-store', body: data === undefined ? undefined : JSON.stringify(data) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new PortalRequestError(response.status, result.error || result.message || 'Portal request failed.');
  return result;
}
export const accents: Record<string,string> = { system:'var(--ng-primary,#111827)', light:'#111827', standard:'#16834a', slate: '#344054', blue: '#175CD3', teal: '#087E77', violet: '#6941C6', custom:'#175CD3' };
export const typeLabel = (type: PortalType) => type === 'DOCUMENTATION' ? 'Documentation' : 'Service desk';
export const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong.';

/** Use the same address and availability in the workspace wizard and portal administration. */
export function portalAddress(portal:Portal){
  const primary=portal.domains.find(d=>d.primary&&!d.detachedAt);
  const suffix=portal.localPortalHostSuffix||'';
  const prefix=portal.type==='DOCUMENTATION'?'doc':'support';
  const local=portal.localPreviewAvailable && primary?.state!=='DISABLED' &&
    [prefix,prefix+'-lab'].some(label=>primary?.hostnameAscii===label+suffix+'.localhost');
  const live=portal.desiredEnabled&&portal.installationEnabled&&(local||portal.servingReady);
  const root=portal.localPreviewAvailable?location.protocol+'//'+location.hostname+':'+portal.localGatewayPort:location.origin;
  const help=portal.slug?root+(portal.type==='DOCUMENTATION'?'/help/docs/':'/help/support/')+portal.slug:undefined;
  const origin=help|| (primary&&(local?
    'http://'+primary.hostnameAscii+':'+portal.localGatewayPort:'https://'+primary.hostnameAscii));
  return {primary,live,origin};
}
