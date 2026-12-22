import { portalRequest } from './management';

export type DeskOrganisation = {
  id: string;
  name: string;
  disabledAt: string | null;
  customerCount: number;
};

export type DeskCustomer = {
  id: string;
  email: string;
  revision: number;
  disabledAt: string | null;
  fullName: string;
  pending: boolean;
  customerOnly: boolean;
  userId: string | null;
  organisation: { id: string; name: string } | null;
  activities: { open: number; closed: number };
};

export type DeskCustomerLookup =
  | { mode: 'create'; email: string; contact?: { id: string; revision: number } | null }
  | {
      mode: 'add';
      email: string;
      user: { id: string; email: string | null; fullName: string | null; globalRole: string; emailVerified: boolean };
      contact: { id: string; revision: number } | null;
      membership: { id: string; name: string } | null;
    };

export function deskCustomersPath(workspaceId: string, portalId: string) {
  return `/api/workspaces/${workspaceId}/portals/${portalId}`;
}

export function listDeskOrganisations(workspaceId: string, portalId: string) {
  return portalRequest<{
    role: 'OWNER' | 'MANAGER' | 'MEMBER';
    canManageCredentials: boolean;
    canCreateOrganisation: boolean;
    organisations: DeskOrganisation[];
  }>(deskCustomersPath(workspaceId, portalId) + '/desk-organisations');
}

export function listDeskCustomers(
  workspaceId: string,
  portalId: string,
  query: { organisationId?: string; q?: string; page?: number },
) {
  const params = new URLSearchParams();
  if (query.organisationId) params.set('organisationId', query.organisationId);
  if (query.q) params.set('q', query.q);
  if (query.page) params.set('page', String(query.page));
  const qs = params.toString();
  return portalRequest<{ page: number; next: number | null; customers: DeskCustomer[] }>(
    deskCustomersPath(workspaceId, portalId) + '/customers' + (qs ? `?${qs}` : ''),
  );
}

export function lookupDeskCustomer(workspaceId: string, portalId: string, email: string) {
  return portalRequest<DeskCustomerLookup>(
    deskCustomersPath(workspaceId, portalId) + '/customers/lookup?email=' + encodeURIComponent(email),
  );
}

export function createDeskOrganisation(
  workspaceId: string,
  portalId: string,
  body: { name: string; description?: string; ownerUserId?: string | null; productIds?: string[]; serviceIds?: string[]; workspaceIds?: string[] },
) {
  return portalRequest<{ id: string; name: string }>(
    deskCustomersPath(workspaceId, portalId) + '/desk-organisations',
    'POST',
    body,
  );
}
