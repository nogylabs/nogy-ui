import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { fetchFormLogoObjectUrl, formsApiBase } from '../api/forms.api';
import FormFieldInputs, { type PublicField } from '../components/FormFieldInputs';
import PrivacyPolicyModal from '../components/PrivacyPolicyModal';
import PoweredByNoGira from '../../../shared/components/PoweredByNoGira';
import '../content/public-form.css';

type FormPayload = {
  code: string;
  name?: string;
  description?: string | null;
  bannerColor?: string | null;
  hasLogo?: boolean;
  access?: string;
  configVersion?: number;
  requiresAuth?: boolean;
  privacyRequired?: boolean;
  allowRegistration?: boolean;
  thirdPartySharing?: { parties: string; purpose: string } | null;
  successMessage?: string | null;
  viewerEmail?: string | null;
  unavailable?: boolean;
  message?: string;
  fields?: PublicField[];
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function PublicFormPage() {
  const { code = '' } = useParams();
  const [params] = useSearchParams();
  const preview = params.get('preview') ?? '';
  const [form, setForm] = useState<FormPayload | null>(null);
  const [missing, setMissing] = useState(false);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [email, setEmail] = useState('');
  const [privacy, setPrivacy] = useState(false);
  const [thirdPartySharing, setThirdPartySharing] = useState(false);
  const [registerAccount, setRegisterAccount] = useState(false);
  const [showPolicy, setShowPolicy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [emailError, setEmailError] = useState('');
  const [privacyError, setPrivacyError] = useState('');
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [doneEmail, setDoneEmail] = useState('');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const query = preview ? `?preview=${encodeURIComponent(preview)}` : '';
    void fetch(`${formsApiBase()}/api/forms/${encodeURIComponent(code)}${query}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }).then(async (res) => {
      if (res.status === 404) {
        setMissing(true);
        return;
      }
      const body = await res.json() as FormPayload;
      setForm(body);
      if (body.viewerEmail) setEmail(body.viewerEmail);
    }).catch(() => setMissing(true));
  }, [code, preview]);

  useEffect(() => {
    if (!form?.hasLogo) {
      setLogoUrl(null);
      return;
    }
    const query = preview ? `?preview=${encodeURIComponent(preview)}` : '';
    let url = '';
    void fetchFormLogoObjectUrl(`/api/forms/${encodeURIComponent(code)}/logo${query}`).then((next) => {
      url = next ?? '';
      setLogoUrl(next);
    });
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [form?.hasLogo, code, preview]);

  function validate(next?: { privacy?: boolean; email?: string; values?: Record<string, unknown> }) {
    const currentValues = next?.values ?? values;
    const currentEmail = next?.email ?? email;
    const currentPrivacy = next?.privacy ?? privacy;
    const nextFieldErrors: Record<string, string> = {};
    for (const field of form?.fields ?? []) {
      if (!field.required) continue;
      if (isEmpty(field, currentValues[field.fieldId])) nextFieldErrors[field.fieldId] = `${field.label} is required.`;
    }
    let nextEmailError = '';
    if (!currentEmail.trim()) nextEmailError = 'Email is required.';
    else if (!EMAIL_PATTERN.test(currentEmail.trim())) nextEmailError = 'Please enter a valid email address.';
    let nextPrivacyError = '';
    if (form?.privacyRequired && !currentPrivacy) nextPrivacyError = 'You must accept the privacy policy to submit.';
    return { fieldErrors: nextFieldErrors, emailError: nextEmailError, privacyError: nextPrivacyError };
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!form || busy) return;
    const result = validate();
    setFieldErrors(result.fieldErrors);
    setEmailError(result.emailError);
    setPrivacyError(result.privacyError);
    if (Object.keys(result.fieldErrors).length || result.emailError || result.privacyError) {
      window.requestAnimationFrame(() => {
        document.querySelector<HTMLElement>('[data-invalid="true"] input, [data-invalid="true"] textarea, [data-invalid="true"] select')?.focus();
      });
      return;
    }
    setServerError('');
    setBusy(true);
    const summaryField = form.fields?.find((field) => field.key === 'SUMMARY');
    const summary = String(summaryField ? values[summaryField.fieldId] ?? '' : '');
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${formsApiBase()}/api/forms/${encodeURIComponent(code)}/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({
          configVersion: form.configVersion,
          previewToken: preview || undefined,
          summary,
          externalEmail: email.trim(),
          privacyAccepted: privacy,
          thirdPartySharingAccepted: thirdPartySharing,
          registerAccount,
          values,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setServerError((body as { error?: string }).error || 'Could not submit');
        return;
      }
      setDoneEmail(email.trim());
      setDone(form.successMessage || 'We received your request.');
    } finally {
      setBusy(false);
    }
  }

  function resetForm() {
    setDone('');
    setDoneEmail('');
    setValues({});
    setPrivacy(false);
    setThirdPartySharing(false);
    setRegisterAccount(false);
    setFieldErrors({});
    setEmailError('');
    setPrivacyError('');
    setServerError('');
    setEmail(form?.viewerEmail || '');
  }

  const banner = form?.bannerColor || '#111827';

  if (missing) {
    return (
      <main className="ng-public-form">
        <div className="ng-public-form__center">
          <div className="ng-public-form__status-card"><h1 className="ng-public-form__success-title">Form not found</h1></div>
        </div>
      </main>
    );
  }
  if (!form) {
    return (
      <main className="ng-public-form">
        <div className="ng-public-form__center"><p className="ng-public-form__help">Loading…</p></div>
      </main>
    );
  }
  if (form.unavailable) {
    return (
      <main className="ng-public-form">
        <div className="ng-public-form__center">
          <div className="ng-public-form__status-card"><h1 className="ng-public-form__success-title">{form.message}</h1></div>
        </div>
      </main>
    );
  }
  if (form.requiresAuth) {
    return (
      <main className="ng-public-form">
        <div className="ng-public-form__center">
          <div className="ng-public-form__status-card">
            <h1 className="ng-public-form__success-title">{form.name}</h1>
            <p className="ng-public-form__success-text">Sign in to use this form.</p>
            <Link to="/login" className="ng-public-form__again">Sign in</Link>
          </div>
        </div>
      </main>
    );
  }
  if (done) {
    return (
      <main className="ng-public-form" style={bannerVar(banner)}>
        <div className="ng-public-form__strip" />
        <div className="ng-public-form__center">
          <div className="ng-public-form__status-card">
            <div className="ng-public-form__success-icon"><CheckCircle2 size={28} /></div>
            <h2 className="ng-public-form__success-title">Request submitted</h2>
            <SuccessCopy message={done} email={doneEmail} />
            <button type="button" className="ng-public-form__again" onClick={resetForm}>Submit another request</button>
          </div>
        </div>
      </main>
    );
  }

  const emailInvalid = Boolean(emailError);
  return (
    <main className="ng-public-form" style={bannerVar(banner)}>
      {showPolicy ? <PrivacyPolicyModal bannerColor={banner} onClose={() => setShowPolicy(false)} /> : null}
      <header className="ng-public-form__band">
        <div className="ng-public-form__band-inner">
          {logoUrl ? <img src={logoUrl} alt="" className="ng-public-form__logo" /> : null}
          {logoUrl ? <div className="ng-public-form__divider" /> : null}
          <div>
            <h1 className="ng-public-form__title">{form.name}</h1>
            {form.description ? <p className="ng-public-form__description">{form.description}</p> : null}
          </div>
        </div>
      </header>
      <div className="ng-public-form__body">
        <div className="ng-public-form__card">
          <form onSubmit={(event) => void onSubmit(event)} noValidate>
            <div className="ng-public-form__fields">
              {(form.fields ?? []).map((field) => (
                <FormFieldInputs
                  key={field.fieldId}
                  field={field}
                  value={values[field.fieldId]}
                  error={fieldErrors[field.fieldId]}
                  onChange={(value) => {
                    const nextValues = { ...values, [field.fieldId]: value };
                    setValues(nextValues);
                    if (fieldErrors[field.fieldId]) setFieldErrors(validate({ values: nextValues }).fieldErrors);
                  }}
                />
              ))}
              <div className="ng-public-form__field" data-invalid={emailInvalid ? 'true' : undefined}>
                <label className="ng-public-form__label" htmlFor="form-email">
                  Your Email <span className="ng-public-form__req">*</span>
                </label>
                <p className="ng-public-form__help">We&apos;ll send updates and confirmations to this address.</p>
                <input
                  id="form-email"
                  type="email"
                  readOnly={Boolean(form.viewerEmail)}
                  value={email}
                  placeholder="you@example.com"
                  className={`ng-public-form__control${emailInvalid ? ' ng-public-form__control--invalid' : ''}`}
                  onChange={(event) => {
                    const nextEmail = event.target.value;
                    setEmail(nextEmail);
                    if (emailError) setEmailError(validate({ email: nextEmail }).emailError);
                  }}
                />
                {emailError ? <p className="ng-public-form__error"><AlertCircle size={14} /> {emailError}</p> : null}
              </div>
              {form.privacyRequired ? (
                <div className={`ng-public-form__box${privacyError ? ' ng-public-form__box--invalid' : ''}`} data-invalid={privacyError ? 'true' : undefined}>
                  <label className="ng-public-form__consent">
                    <input
                      className="ng-public-form__sr"
                      type="checkbox"
                      checked={privacy}
                      onChange={(event) => {
                        const nextPrivacy = event.target.checked;
                        setPrivacy(nextPrivacy);
                        setPrivacyError(validate({ privacy: nextPrivacy }).privacyError);
                      }}
                    />
                    <span className={`ng-public-form__check${privacy ? ' ng-public-form__check--on' : ''}${privacyError ? ' ng-public-form__check--invalid' : ''}`}>
                      {privacy ? <CheckMark /> : null}
                    </span>
                    <span>
                      I have read and agree to the{' '}
                      <button type="button" className="ng-public-form__policy-link" onClick={(event) => { event.preventDefault(); event.stopPropagation(); setShowPolicy(true); }}>
                        Privacy Policy
                      </button>
                      . I consent to NoGira processing my personal data to handle this request, in accordance with GDPR. <span className="ng-public-form__req">*</span>
                    </span>
                  </label>
                  {privacyError ? <p className="ng-public-form__error"><AlertCircle size={14} /> {privacyError}</p> : null}
                </div>
              ) : null}
              {form.thirdPartySharing ? (
                <div className="ng-public-form__box">
                  <p className="ng-public-form__sharing-disclosure">
                    Optional: share limited personal information with <strong>{form.thirdPartySharing.parties}</strong> for{' '}
                    <strong>{form.thirdPartySharing.purpose}</strong>. This is separate from the Privacy Policy consent above and is not required to submit.
                  </p>
                  <label className="ng-public-form__consent">
                    <input
                      className="ng-public-form__sr"
                      type="checkbox"
                      checked={thirdPartySharing}
                      onChange={(event) => setThirdPartySharing(event.target.checked)}
                    />
                    <span className={`ng-public-form__check${thirdPartySharing ? ' ng-public-form__check--on' : ''}`}>
                      {thirdPartySharing ? <CheckMark /> : null}
                    </span>
                    <span>
                      I consent to NoGira sharing limited personal information with the third parties named above for the stated purpose.
                    </span>
                  </label>
                </div>
              ) : null}
              {form.allowRegistration ? (
                <div className="ng-public-form__box">
                  <label className="ng-public-form__consent">
                    <input
                      className="ng-public-form__sr"
                      type="checkbox"
                      checked={registerAccount}
                      onChange={(event) => setRegisterAccount(event.target.checked)}
                    />
                    <span className={`ng-public-form__check${registerAccount ? ' ng-public-form__check--on' : ''}`}>
                      {registerAccount ? <CheckMark /> : null}
                    </span>
                    <span>Create an account</span>
                  </label>
                </div>
              ) : null}
              {serverError ? <p className="ng-public-form__server-error" role="alert">{serverError}</p> : null}
            </div>
            <div className="ng-public-form__footer">
              <p className="ng-public-form__footer-note">Fields marked <span className="ng-public-form__req">*</span> are required.</p>
              <button type="submit" className="ng-public-form__submit" disabled={busy}>Submit request</button>
            </div>
          </form>
        </div>
      </div>
      <PoweredByNoGira />
    </main>
  );
}

function bannerVar(color: string): React.CSSProperties {
  return { '--ng-form-banner': color } as React.CSSProperties;
}

function SuccessCopy({ message, email }: { message: string; email: string }) {
  const index = email ? message.indexOf(email) : -1;
  if (index >= 0) {
    return (
      <p className="ng-public-form__success-text">
        {message.slice(0, index)}
        <span className="ng-public-form__success-email">{email}</span>
        {message.slice(index + email.length)}
      </p>
    );
  }
  return (
    <p className="ng-public-form__success-text">
      {message}{email ? <> <span className="ng-public-form__success-email">{email}</span></> : null}
    </p>
  );
}

function CheckMark() {
  return (
    <svg width="10" height="8" viewBox="0 0 10 8" fill="none" aria-hidden="true">
      <path d="M1 4L3.5 6.5L9 1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function isEmpty(field: PublicField, value: unknown) {
  if (field.type === 'TOGGLE') return !value;
  if (field.type === 'MULTI_SELECT') return !Array.isArray(value) || value.length === 0;
  return String(value ?? '').trim() === '';
}
