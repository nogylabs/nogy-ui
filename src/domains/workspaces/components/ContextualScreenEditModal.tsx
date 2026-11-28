import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';
import ScreenEditorForm from '../../activity-screens/components/ScreenEditorForm';
import type { ConfigEditCapability } from '../lib/config-edit-capability';

type Props = {
  isOpen: boolean;
  workspaceId: string;
  screenId: string;
  fieldSchemeId?: string;
  capability: ConfigEditCapability;
  onClose: () => void;
  onSaved: () => void;
};

export default function ContextualScreenEditModal({
  isOpen,
  workspaceId,
  screenId,
  fieldSchemeId,
  capability,
  onClose,
  onSaved,
}: Props) {
  useCancelOnEscape(isOpen, onClose);

  if (!isOpen) return null;

  const readOnly = !capability.canEdit;
  const showSharedBanner = Boolean(capability.isShared && capability.canEdit);
  const showProtectedBanner = Boolean(
    capability.isProtected || capability.reasonCode === 'PROTECTED_RESOURCE',
  );

  const banner =
    showProtectedBanner || showSharedBanner ? (
      <>
        {showProtectedBanner && (
          <div style={protectedBannerStyle}>
            This configuration is a system-managed default maintained by NoGira upgrades and cannot be
            edited manually.
          </div>
        )}
        {showSharedBanner && (
          <div style={sharedBannerStyle}>
            This screen is shared across multiple workspaces. Changes apply wherever this screen is
            used.
          </div>
        )}
      </>
    ) : undefined;

  return (
    <ScreenEditorForm
      mode="modal"
      apiMode="workspace"
      workspaceId={workspaceId}
      screenId={screenId}
      fieldSchemeId={fieldSchemeId}
      readOnly={readOnly}
      hidePageChrome
      banner={banner}
      onCancel={onClose}
      onSaved={() => {
        onSaved();
        onClose();
      }}
    />
  );
}

const bannerBase: React.CSSProperties = {
  padding: '10px 12px',
  borderRadius: 8,
  fontSize: 13,
  marginBottom: 8,
  lineHeight: 1.45,
};

const sharedBannerStyle: React.CSSProperties = {
  ...bannerBase,
  background: '#FFFAEB',
  border: '1px solid #FEDF89',
  color: '#B54708',
};

const protectedBannerStyle: React.CSSProperties = {
  ...bannerBase,
  background: '#F9FAFB',
  border: '1px solid #EAECF0',
  color: '#475467',
};
