import { useEffect } from 'react';
import { Shield, X } from 'lucide-react';
import '../content/public-form.css';

export default function PrivacyPolicyModal({
  bannerColor,
  onClose,
}: {
  bannerColor: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="ng-public-form__modal" role="dialog" aria-modal="true" aria-labelledby="privacy-title">
      <div className="ng-public-form__backdrop" onClick={onClose} />
      <div className="ng-public-form__dialog" style={{ '--ng-form-banner': bannerColor } as React.CSSProperties}>
        <div className="ng-public-form__sheet-handle" aria-hidden="true"><span /></div>
        <div className="ng-public-form__dialog-head">
          <div className="ng-public-form__dialog-brand">
            <div className="ng-public-form__shield"><Shield size={16} /></div>
            <div>
              <h2 id="privacy-title" className="ng-public-form__dialog-title">Privacy Policy</h2>
              <p className="ng-public-form__dialog-meta">Last updated: November 2026</p>
            </div>
          </div>
          <button type="button" className="ng-public-form__dialog-close" aria-label="Close privacy policy" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="ng-public-form__dialog-body">
          <h3>1. Data Controller</h3>
          <p>NoGy (hereinafter &quot;we&quot;, &quot;us&quot;, or &quot;our&quot;) is the data controller responsible for the personal data collected through this form. We are committed to protecting your personal information in accordance with the General Data Protection Regulation (GDPR) and applicable European data protection law.</p>
          <h3>2. Data We Collect</h3>
          <p>When you submit this form, we collect the following personal data:</p>
          <ul>
            <li>Your email address</li>
            <li>The content you submit (summary and description of your request)</li>
            <li>Metadata such as submission timestamp and IP address</li>
          </ul>
          <h3>3. Legal Basis for Processing</h3>
          <p>We process your personal data based on your consent (Art. 6(1)(a) GDPR), provided through the consent checkbox on this form. Where applicable, you may separately consent to sharing relevant personal information with designated third parties for purposes directly related to your submission. You may withdraw your consent at any time.</p>
          <h3>4. Purpose of Processing</h3>
          <p>Your data is used to process submissions, respond to requests, communicate relevant information, facilitate participation in activities or initiatives, and improve our services. Where separately authorised, limited information may be shared with relevant third parties for purposes directly associated with your submission.</p>
          <h3>5. Data Retention</h3>
          <p>We retain your personal data for as long as necessary to fulfil the purpose for which it was collected, or for a maximum of <strong>24 months</strong> from the date of submission, unless a longer retention period is required by law.</p>
          <h3>6. Data Sharing</h3>
          <p>We do not sell or rent personal data. With your separate consent, limited information may be shared with designated sponsors, partners, or collaborators solely for purposes related to your submission or participation. Data will not be shared for unrelated marketing campaigns without an appropriate legal basis. Trusted service providers may process data under appropriate data protection agreements.</p>
          <h3>7. Your Rights</h3>
          <p>Under the GDPR, you have the right to:</p>
          <ul>
            <li><strong>Access</strong> the personal data we hold about you</li>
            <li><strong>Rectify</strong> inaccurate or incomplete data</li>
            <li><strong>Erase</strong> your data (&quot;right to be forgotten&quot;)</li>
            <li><strong>Restrict</strong> or <strong>object</strong> to processing</li>
            <li><strong>Data portability</strong> — receive your data in a structured, machine-readable format</li>
            <li><strong>Withdraw consent</strong> at any time without affecting prior processing</li>
          </ul>
          <h3>8. Contact &amp; Complaints</h3>
          <p>To exercise your rights or raise a concern, contact our Data Protection Officer at <strong>privacy@nogylabs.com</strong>. You also have the right to lodge a complaint with your local supervisory authority (e.g. CNIL in France, ICO in the UK, or the relevant DPA in your country).</p>
        </div>
        <div className="ng-public-form__dialog-foot">
          <button type="button" className="ng-public-form__dialog-action" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
