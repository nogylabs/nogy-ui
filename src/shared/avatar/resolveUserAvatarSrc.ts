import { dicebearIdenticonUrl } from './dicebearIdenticonUrl';

export type ResolveUserAvatarInput = {
  userId: string;
  avatarFileId?: string | null;
};

/**
 * Central precedence: uploaded bytes (via `objectUrl` from `useMeAvatarObjectUrl`) → identicon.
 */
export function resolveUserAvatarSrc(input: ResolveUserAvatarInput, uploadedObjectUrl?: string | null): string {
  if (input.avatarFileId && uploadedObjectUrl) return uploadedObjectUrl;
  return dicebearIdenticonUrl(input.userId);
}
