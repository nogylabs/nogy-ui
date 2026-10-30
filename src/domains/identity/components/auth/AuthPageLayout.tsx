import type { ReactElement, ReactNode } from 'react';
import { CheckCircle2, KeyRound, LayoutDashboard, Network, type LucideIcon } from 'lucide-react';
import { usePublicBrand } from '../../../../shared/components/LogoDisplay';
import NogiraBrandMark from '../../../../shared/components/NogiraBrandMark';
import PoweredByNoGira from '../../../../shared/components/PoweredByNoGira';
import { authError, authSuccessBadge } from './AuthStyles';
import './auth-shell.css';

type BrandText = string | ((applicationName: string) => string);

interface AuthPageLayoutProps {
  title: BrandText;
  eyebrow?: string;
  description?: BrandText;
  error?: string;
  children?: ReactNode;
  footerLinks?: ReactNode;
  successContent?: ReactNode;
  as?: 'form' | 'div';
  onSubmit?: (e: React.FormEvent) => void;
}

function resolveText(text: BrandText | undefined, applicationName: string): string | undefined {
  return typeof text === 'function' ? text(applicationName) : text;
}

export default function AuthPageLayout({
  title,
  eyebrow,
  description,
  error,
  children,
  footerLinks,
  successContent,
  as = 'div',
  onSubmit,
}: AuthPageLayoutProps) {
  const { logo, applicationName, loading } = usePublicBrand();
  const resolvedTitle = resolveText(title, applicationName);
  const resolvedDescription = resolveText(description, applicationName);
  const isSuccess = Boolean(successContent);
  const Container = !isSuccess && as === 'form' ? 'form' : 'div';

  return (
    <div className="ng-auth">
      <div className="ng-auth__frame">
        <header className="ng-auth__header">
          <span className="ng-auth__brand">
            {logo?.data ? (
              <img src={logo.data} alt="" className="ng-auth__brand-logo" />
            ) : (
              <NogiraBrandMark size={36} borderRadius={8} />
            )}
            <span className="ng-auth__brand-name">{loading ? '' : applicationName}</span>
          </span>
        </header>

        <main className="ng-auth__main">
          <div className="ng-auth__card">
            <div className="ng-auth__content">
              <Container
                className="ng-auth__panel"
                style={isSuccess ? { textAlign: 'center' } : undefined}
                onSubmit={Container === 'form' ? onSubmit : undefined}
              >
                <div className="ng-auth__intro">
                  {isSuccess && (
                    <div style={authSuccessBadge} aria-hidden="true">
                      <CheckCircle2 size={28} />
                    </div>
                  )}
                  {eyebrow && <p className="ng-auth__eyebrow">{eyebrow}</p>}
                  <h1 className="ng-auth__title">{resolvedTitle}</h1>
                  {resolvedDescription && <p className="ng-auth__description">{resolvedDescription}</p>}
                </div>

                {error && <div style={authError}>{error}</div>}

                {isSuccess ? successContent : children}

                {!isSuccess && footerLinks && <div className="ng-auth__links">{footerLinks}</div>}
              </Container>
            </div>

            <AuthAside />
          </div>
        </main>
      </div>

      <PoweredByNoGira padding="8px 16px 24px" />
    </div>
  );
}

interface AuthFieldProps {
  label: string;
  icon: LucideIcon;
  required?: boolean;
  multiline?: boolean;
  children: ReactElement;
}

export function AuthField({ label, icon: Icon, required, multiline, children }: AuthFieldProps) {
  return (
    <label className="ng-auth-field">
      <span className="ng-auth-field__label">
        {label}
        {required && <span className="ng-auth-field__required" aria-hidden="true">*</span>}
      </span>
      <span
        className={`ng-auth-field__control${multiline ? ' ng-auth-field__control--multiline' : ''}`}
        style={{ display: 'block' }}
      >
        <Icon size={16} className="ng-auth-field__icon" aria-hidden="true" />
        {children}
      </span>
    </label>
  );
}

const ASIDE_ITEMS: { icon: LucideIcon; title: string; detail: string }[] = [
  { icon: LayoutDashboard, title: 'Plan the work', detail: 'Workspaces, boards and roadmaps' },
  { icon: Network, title: 'Connect the context', detail: 'Wiki pages linked to activities' },
  { icon: KeyRound, title: 'Control access', detail: 'Secure, role-based team workspaces' },
];

function AuthAside() {
  return (
    <aside className="ng-auth__aside" aria-hidden="true">
      <span className="ng-auth__aside-ring ng-auth__aside-ring--lg" />
      <span className="ng-auth__aside-ring ng-auth__aside-ring--sm" />

      <div style={{ position: 'relative' }}>
        <p className="ng-auth__aside-eyebrow">One place for the work</p>
        <h2 className="ng-auth__aside-title">Plan, track, and ship work in one place</h2>
        <p className="ng-auth__aside-text">
          Keep boards, activities and team documentation in the same shared context.
        </p>
      </div>

      <div className="ng-auth__aside-items">
        {ASIDE_ITEMS.map(({ icon: Icon, title, detail }) => (
          <div key={title} className="ng-auth__aside-item">
            <span className="ng-auth__aside-icon">
              <Icon size={18} strokeWidth={1.7} />
            </span>
            <div>
              <p className="ng-auth__aside-item-title">{title}</p>
              <p className="ng-auth__aside-item-detail">{detail}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="ng-auth__aside-footer">
        <p>Built for teams that ship.</p>
        <small>Useful structure, without the ceremony.</small>
      </div>
    </aside>
  );
}
