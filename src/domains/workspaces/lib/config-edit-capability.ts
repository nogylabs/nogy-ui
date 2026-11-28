export type ConfigEditCapability = {
  canEdit?: boolean;
  isShared?: boolean;
  isProtected?: boolean;
  reasonCode?: 'PROTECTED_RESOURCE' | 'SHARED_RESOURCE' | null;
  updatedAt?: string;
};

export type ConfigEditKind =
  | 'screen'
  | 'fieldScheme'
  | 'activityTypeScheme'
  | 'activityFlowSchema'
  | 'screenScheme';

const PROTECTED_TOOLTIP =
  'This configuration is a system-managed default maintained by NoGira upgrades and cannot be edited manually.';

const SHARED_TOOLTIPS: Record<ConfigEditKind, string> = {
  screen: 'This screen is shared across multiple workspaces.',
  fieldScheme: 'This field scheme is shared across multiple workspaces.',
  activityTypeScheme: 'This activity type scheme is shared across multiple workspaces.',
  activityFlowSchema: 'This activity flow schema is shared across multiple workspaces.',
  screenScheme: 'This screen scheme is shared across multiple workspaces.',
};

const EDIT_TOOLTIPS: Record<ConfigEditKind, string> = {
  screen: 'Edit screen',
  fieldScheme: 'Edit field scheme',
  activityTypeScheme: 'Edit activity type scheme',
  activityFlowSchema: 'Edit activity flow schema',
  screenScheme: 'Edit screen scheme',
};

export function shouldShowConfigEditPencil(cap: ConfigEditCapability | null | undefined): boolean {
  if (!cap) return false;
  if (cap.canEdit) return true;
  if (cap.isProtected || cap.reasonCode === 'PROTECTED_RESOURCE') return true;
  if (cap.isShared || cap.reasonCode === 'SHARED_RESOURCE') return true;
  return false;
}

export function isConfigEditPencilDisabled(cap: ConfigEditCapability): boolean {
  return !cap.canEdit;
}

export function configEditPencilTooltip(cap: ConfigEditCapability, kind: ConfigEditKind): string {
  if (cap.isProtected || cap.reasonCode === 'PROTECTED_RESOURCE') {
    return PROTECTED_TOOLTIP;
  }
  if (!cap.canEdit && (cap.isShared || cap.reasonCode === 'SHARED_RESOURCE')) {
    return SHARED_TOOLTIPS[kind];
  }
  return EDIT_TOOLTIPS[kind];
}
