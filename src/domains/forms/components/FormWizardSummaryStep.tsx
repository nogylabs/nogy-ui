import type { FormDraft } from '../api/forms.api';
import {
  DEFAULT_CONFIRMATION_BODY,
  DEFAULT_ERROR,
  DEFAULT_SUCCESS,
  DEFAULT_UNAVAILABLE,
} from '../content/form-message-defaults';

export default function FormWizardSummaryStep({
  draft,
  typeName,
  memberName,
  assigneeName,
  logoPreview,
}: {
  draft: FormDraft;
  typeName: string;
  memberName: string;
  assigneeName: string;
  logoPreview: string | null;
}) {
  const fieldNames = draft.fields.map((field) => field.label || field.sourceName || field.key).join(', ');
  const reporterValue =
    memberName ||
    (draft.access === 'PUBLIC' ? 'Missing (required)' : 'Not set — submitter is reporter');
  return (
    <div>
      <h2 style={titleStyle}>Summary</h2>
      <div style={{ ...bannerStyle, background: draft.bannerColor || '#111827' }}>
        {logoPreview ? <img src={logoPreview} alt="" style={logoStyle} /> : null}
        <div>
          <div style={{ fontSize: 18, fontWeight: 600 }}>{draft.name || 'Untitled form'}</div>
          <div style={{ fontSize: 13, opacity: 0.8 }}>{draft.code || 'Code is assigned when you save'}</div>
        </div>
      </div>
      <ConfigValue label="Description" value={draft.description || 'No description'} />
      <ConfigValue label="Activity type" value={typeName || 'Not selected'} />
      <ConfigValue label="Access" value={draft.access === 'PUBLIC' ? 'Public' : 'Internal'} />
      <ConfigValue label="Default reporter" value={reporterValue} />
      <ConfigValue label="Default assignee" value={assigneeName || 'Unassigned'} />
      <ConfigValue label="Fields" value={fieldNames || 'None'} />
      <ConfigValue label="Repeats" value={draft.allowRepeatSubmissions ? 'Allowed' : 'One success per email'} />
      {draft.access === 'PUBLIC' ? (
        <ConfigValue label="Registration" value={draft.allowRegistration ? 'Allowed' : 'Off'} />
      ) : null}
      {draft.access === 'PUBLIC' ? (
        <ConfigValue
          label="Third-party sharing"
          value={
            draft.thirdPartySharingEnabled
              ? `Optional consent — ${draft.thirdPartySharingParties || 'parties TBD'}; ${draft.thirdPartySharingPurpose || 'purpose TBD'}`
              : 'Off'
          }
        />
      ) : null}
      <ConfigValue label="Success message" value={draft.successMessage || DEFAULT_SUCCESS} />
      <ConfigValue label="Error message" value={draft.errorMessage || DEFAULT_ERROR} />
      <ConfigValue label="Unavailable message" value={draft.unavailableMessage || DEFAULT_UNAVAILABLE} />
      <ConfigValue label="Confirmation email" value={draft.confirmationBody || DEFAULT_CONFIRMATION_BODY} />
    </div>
  );
}

function ConfigValue({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ marginTop: 10 }}>
      <div style={labelStyle}>{label}</div>
      <div style={valueStyle}>{value}</div>
    </div>
  );
}

const titleStyle: React.CSSProperties = { fontSize: 20, fontWeight: 600, margin: '0 0 16px', color: '#111827' };
const bannerStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, color: '#fff', borderRadius: 12, padding: 16, marginBottom: 6 };
const logoStyle: React.CSSProperties = { width: 48, height: 48, objectFit: 'contain', borderRadius: 8, background: 'var(--ng-surface-panel, #fff)' };
const labelStyle: React.CSSProperties = { fontSize: 13, fontWeight: 600, color: '#344054', marginBottom: 0 };
const valueStyle: React.CSSProperties = { marginTop: 10, padding: '10px 12px', borderRadius: 8, background: 'rgb(249, 250, 251)', color: 'rgb(152, 162, 179)', fontSize: 13, whiteSpace: 'pre-wrap' };
