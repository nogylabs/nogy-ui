import { Moon, Sun } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import type { PortalTheme } from './portal-theme';
import './portal-header.css';

export default function PortalHeader({
  kind = 'service',
  title,
  home,
  logo,
  navigation,
  actions,
  theme,
  toggleTheme,
}: {
  kind?: 'service' | 'documentation';
  title: string;
  home: string;
  logo?: string | null;
  navigation?: ReactNode;
  actions?: ReactNode;
  theme: PortalTheme;
  toggleTheme: () => void;
}) {
  const [logoFailed, setLogoFailed] = useState(false);
  const themeLabel = theme === 'dark' ? 'Use light theme' : 'Use dark theme';
  return (
    <header className="portal-preview-header" data-portal-kind={kind}>
      <a className="portal-preview-header__brand" href={home}>
        {logo && !logoFailed
          ? <img src={logo} alt="" onError={() => setLogoFailed(true)} />
          : <span aria-hidden="true">{title.trim().charAt(0).toUpperCase() || 'N'}</span>}
        <strong>{title}</strong>
      </a>
      <div className="portal-preview-header__right">
        {navigation ? <nav aria-label={kind === 'service' ? 'Help Centre' : 'Documentation'}>{navigation}</nav> : null}
        {actions}
        <ActionIconButton
          className="portal-preview-header__theme"
          icon={theme === 'dark' ? Sun : Moon}
          size={17}
          title={themeLabel}
          color="var(--ng-fg)"
          onClick={toggleTheme}
        />
      </div>
    </header>
  );
}
