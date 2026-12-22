import { useState } from 'react';
import ActionButton from '../../../shared/components/ActionButton';
import SearchableSingleSelect from '../../../shared/components/SearchableSingleSelect';
import SettingsModalFrame from '../../../shared/components/settings/SettingsModalFrame';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';
import { portalRequest, errorMessage } from '../api/management';
import { deskCustomersPath, lookupDeskCustomer, type DeskCustomerLookup, type DeskOrganisation } from '../api/desk-customers';
import OrganisationTypeIcon from '../../../shared/components/organisation/OrganisationTypeIcon';

type Props = {
  open: boolean;
  workspaceId: string;
  portalId: string;
  organisations: DeskOrganisation[];
  defaultOrganisationId?: string | null;
  onClose: () => void;
  onSaved: () => void;
};

export default function AddCustomerModal({
  open,
  workspaceId,
  portalId,
  organisations,
  defaultOrganisationId,
  onClose,
  onSaved,
}: Props) {
  const [email, setEmail] = useState('');
  const [lookup, setLookup] = useState<DeskCustomerLookup | null>(null);
  const [fullName, setFullName] = useState('');
  const [organisationId, setOrganisationId] = useState<string | null>(defaultOrganisationId || null);
  const [sendInvitation, setSendInvitation] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const close = () => {
    setEmail('');
    setLookup(null);
    setFullName('');
    setOrganisationId(defaultOrganisationId || null);
    setSendInvitation(true);
    setError('');
    onClose();
  };
  useCancelOnEscape(open, close);

  async function resolve(value = email) {
    const next = value.trim();
    if (!next) return;
    setBusy(true);
    setError('');
    try {
      const result = await lookupDeskCustomer(workspaceId, portalId, next);
      setLookup(result);
      if (result.mode === 'add') setFullName(result.user.fullName || '');
    } catch (err) {
      setLookup(null);
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!lookup) {
      await resolve();
      return;
    }
    setBusy(true);
    setError('');
    try {
      const path = deskCustomersPath(workspaceId, portalId);
      if (lookup.mode === 'add') {
        if (lookup.membership && organisationId && lookup.membership.id !== organisationId) {
          const confirmed = window.confirm(
            'This person already belongs to ' + lookup.membership.name + '. Moving them changes access on every desk that uses the previous organisation.',
          );
          if (!confirmed) return;
        }
        await portalRequest(path + '/customers/add', 'POST', {
          email: lookup.email,
          organisationId,
          confirmMove: true,
          revision: lookup.contact?.revision,
        });
      } else {
        await portalRequest(path + '/customers/create', 'POST', {
          email: lookup.email,
          fullName,
          organisationId,
          sendInvitation,
        });
      }
      onSaved();
      close();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SettingsModalFrame isOpen={open} title="Add Customer" onClose={close} maxWidth={520}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
      >
        <label style={label}>
          Email
          <input
            type="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setLookup(null);
            }}
            onBlur={() => void resolve()}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                void resolve();
              }
            }}
            aria-label="Customer email"
            required
            style={input}
          />
        </label>
        {lookup ? (
          <div style={tag}>
            <strong>{lookup.mode === 'add' ? lookup.user.fullName || lookup.email : lookup.email}</strong>
            <span style={{ color: '#64748b' }}>{lookup.email}</span>
            <button type="button" onClick={() => setLookup(null)} aria-label="Clear selected customer">×</button>
          </div>
        ) : null}
        {lookup?.mode === 'create' ? (
          <label style={label}>
            Full name
            <input value={fullName} onChange={(event) => setFullName(event.target.value)} required maxLength={120} style={input} />
          </label>
        ) : null}
        {lookup ? (
          <label style={label}>
            Organisation
            <SearchableSingleSelect
              options={organisations.map((org) => ({ id: org.id, label: org.name, leading: <OrganisationTypeIcon size={12} box={20} /> }))}
              value={organisationId}
              allowClear
              placeholder="No organisation"
              onChange={setOrganisationId}
            />
          </label>
        ) : null}
        {lookup?.mode === 'add' && lookup.membership ? (
          <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>Currently in {lookup.membership.name}.</p>
        ) : null}
        {lookup?.mode === 'create' ? (
          <label className="choice" style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
            <input type="checkbox" checked={sendInvitation} onChange={(event) => setSendInvitation(event.target.checked)} />
            Send email invitation
          </label>
        ) : null}
        {error ? <p role="alert">{error}</p> : null}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <ActionButton text="Cancel" onClick={close} />
          <ActionButton
            text={lookup?.mode === 'add' ? 'Add' : lookup?.mode === 'create' ? 'Create' : 'Continue'}
            type="submit"
            color="black"
            enabled={!busy}
          />
        </div>
      </form>
    </SettingsModalFrame>
  );
}

const label: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 };
const input: React.CSSProperties = { padding: '8px 12px', border: '1px solid var(--ng-border, #e2e8f0)', borderRadius: 8 };
const tag: React.CSSProperties = {
  display: 'flex', gap: 8, alignItems: 'center', padding: '6px 10px', borderRadius: 999, background: '#f8fafc', width: 'fit-content',
};
