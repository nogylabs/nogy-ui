import { useEffect, useState } from 'react';
import ActionButton from '../../../shared/components/ActionButton';
import SearchableSingleSelect from '../../../shared/components/SearchableSingleSelect';
import SettingsModalFrame from '../../../shared/components/settings/SettingsModalFrame';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';
import { errorMessage, portalRequest } from '../api/management';
import { deskCustomersPath, type DeskCustomer, type DeskOrganisation } from '../api/desk-customers';
import OrganisationTypeIcon from '../../../shared/components/organisation/OrganisationTypeIcon';

type CredentialAction = 'email' | 'password' | 'none';

type Props = {
  open: boolean;
  workspaceId: string;
  portalId: string;
  customer: DeskCustomer | null;
  organisations: DeskOrganisation[];
  canManageCredentials: boolean;
  onClose: () => void;
  onSaved: () => void;
};

export default function EditCustomerModal({
  open,
  workspaceId,
  portalId,
  customer,
  organisations,
  canManageCredentials,
  onClose,
  onSaved,
}: Props) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [organisationId, setOrganisationId] = useState<string | null>(null);
  const [credential, setCredential] = useState<CredentialAction>('email');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useCancelOnEscape(open, onClose);
  useEffect(() => {
    if (!customer) return;
    setFullName(customer.fullName);
    setEmail(customer.email);
    setOrganisationId(customer.organisation?.id || null);
    setCredential(customer.customerOnly ? 'email' : 'none');
    setPassword('');
    setError('');
  }, [customer]);
  if (!open || !customer) return null;
  const customerOnly = customer.customerOnly && canManageCredentials;
  return (
    <SettingsModalFrame isOpen={open} title="Edit Customer" onClose={onClose} maxWidth={520}>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setError('');
          try {
            await portalRequest(deskCustomersPath(workspaceId, portalId) + '/customers/' + customer.id, 'PATCH', {
              revision: customer.revision,
              fullName: customerOnly ? fullName : undefined,
              email: customerOnly ? email : undefined,
              organisationId,
              sendPasswordReset: customerOnly && credential === 'email',
              password: customerOnly && credential === 'password' ? password : undefined,
              confirmMove: true,
            });
            onSaved();
            onClose();
          } catch (err) {
            setError(errorMessage(err));
          } finally {
            setBusy(false);
          }
        }}
        style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
      >
        <label style={label}>Full name
          <input value={fullName} disabled={!customerOnly} onChange={(event) => setFullName(event.target.value)} style={input} />
        </label>
        <label style={label}>Email
          <input type="email" value={email} disabled={!customerOnly} onChange={(event) => setEmail(event.target.value)} style={input} />
        </label>
        <label style={label}>Organisation
          <SearchableSingleSelect
            options={organisations.map((org) => ({ id: org.id, label: org.name, leading: <OrganisationTypeIcon size={12} box={20} /> }))}
            value={organisationId}
            allowClear
            placeholder="No organisation"
            onChange={setOrganisationId}
          />
        </label>
        {customerOnly ? (
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ fontSize: 13, marginBottom: 8 }}>Password</legend>
            <label className="choice" style={choice}><input type="radio" checked={credential === 'email'} onChange={() => setCredential('email')} /> <span>Send password reset email</span></label>
            <label className="choice" style={choice}><input type="radio" checked={credential === 'password'} onChange={() => setCredential('password')} /> <span>Set password now</span></label>
            <label className="choice" style={choice}><input type="radio" checked={credential === 'none'} onChange={() => setCredential('none')} /> <span>Leave password unchanged</span></label>
            {credential === 'password' ? (
              <input type="password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="New password" style={{ ...input, marginTop: 8 }} />
            ) : null}
          </fieldset>
        ) : (
          <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>Name, email and password stay in Settings → Users for this account.</p>
        )}
        {customerOnly && customer.pending ? (
          <ActionButton
            text="Resend invitation"
            enabled={!busy}
            onClick={async () => {
              setBusy(true);
              try {
                await portalRequest(deskCustomersPath(workspaceId, portalId) + '/customers/' + customer.id, 'PATCH', {
                  revision: customer.revision,
                  resendInvitation: true,
                });
                onSaved();
              } catch (err) {
                setError(errorMessage(err));
              } finally {
                setBusy(false);
              }
            }}
          />
        ) : null}
        {error ? <p role="alert">{error}</p> : null}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <ActionButton text="Cancel" onClick={onClose} />
          <ActionButton text="Save" type="submit" color="black" enabled={!busy && canManageCredentials} />
        </div>
      </form>
    </SettingsModalFrame>
  );
}

const label: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 };
const input: React.CSSProperties = { padding: '8px 12px', border: '1px solid var(--ng-border, #e2e8f0)', borderRadius: 8 };
const choice: React.CSSProperties = { display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, marginBottom: 6, whiteSpace: 'nowrap' };
