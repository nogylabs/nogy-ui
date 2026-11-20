import { showToast } from '../components/toast';
import { invalidateWorkspaceCapabilitiesCache } from './useWorkspaceCapabilities';

export function isPermissionDenied(res: Response): boolean {
  return res.status === 403;
}

export function showPermissionDeniedToast(): void {
  showToast({ variant: 'red', message: "You don't have permission to change this." });
  invalidateWorkspaceCapabilitiesCache();
}

export async function handleWriteResponse(res: Response): Promise<boolean> {
  if (isPermissionDenied(res)) {
    showPermissionDeniedToast();
    return false;
  }
  return res.ok;
}