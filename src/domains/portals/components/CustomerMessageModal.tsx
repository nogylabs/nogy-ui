import { useState } from 'react';
import ActionButton from '../../../shared/components/ActionButton';
import SettingsModalFrame from '../../../shared/components/settings/SettingsModalFrame';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';
import { errorMessage, portalRequest } from '../api/management';
import { deskCustomersPath, type DeskCustomer } from '../api/desk-customers';

type Props = {
  customer: DeskCustomer | null;
  workspaceId: string;
  portalId: string;
  onClose: () => void;
};

export default function CustomerMessageModal({ customer, workspaceId, portalId, onClose }: Props) {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const close = () => {
    setSubject('');
    setMessage('');
    setError('');
    onClose();
  };
  useCancelOnEscape(Boolean(customer), close);
  if (!customer) return null;
  return (
    <SettingsModalFrame isOpen title="Send email" onClose={close} maxWidth={520}>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setError('');
          try {
            await portalRequest(deskCustomersPath(workspaceId, portalId) + '/customers/' + customer.id + '/message', 'POST', {
              subject,
              message,
            });
            close();
          } catch (err) {
            setError(errorMessage(err));
          } finally {
            setBusy(false);
          }
        }}
        style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
      >
        <label style={label}>Recipient
          <input value={customer.email} readOnly style={input} />
        </label>
        <label style={label}>Subject
          <input value={subject} onChange={(event) => setSubject(event.target.value)} required maxLength={160} style={input} />
        </label>
        <label style={label}>Message
          <textarea value={message} onChange={(event) => setMessage(event.target.value)} required maxLength={4000} rows={6} style={input} />
        </label>
        {error ? <p role="alert">{error}</p> : null}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <ActionButton text="Cancel" onClick={close} />
          <ActionButton text="Send" type="submit" color="black" enabled={!busy} />
        </div>
      </form>
    </SettingsModalFrame>
  );
}

const label: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 };
const input: React.CSSProperties = { padding: '8px 12px', border: '1px solid var(--ng-border, #e2e8f0)', borderRadius: 8 };
