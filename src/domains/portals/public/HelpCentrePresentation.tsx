import { Moon, Sun } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { resolvePortalAccent } from './portal-accent';
import { sectionLabels } from '../components/portal-layout';
import { applyPersonalSurfaceTheme } from '../../../shared/theme/shellVars';
import './portal-header.css';

type Props = {
  applicationName: string;
  welcome: string;
  accent: string;
  colour?: string;
  logoSrc?: string | null;
  documentationEnabled: boolean;
  supportEnabled: boolean;
  documentationModules: string[];
  supportModules: string[];
  viewport: 'desktop' | 'phone';
};

export default function HelpCentrePresentation({
  applicationName,
  welcome,
  accent,
  colour,
  logoSrc,
  documentationEnabled,
  supportEnabled,
  documentationModules,
  supportModules,
  viewport,
}: Props) {
  const active = resolvePortalAccent(accent, colour);
  const root = useRef<HTMLDivElement>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  useLayoutEffect(() => {
    if (root.current) applyPersonalSurfaceTheme(theme, root.current);
  }, [theme]);
  return (
    <div
      ref={root}
      className="portal-preview help-portal"
      data-viewport={viewport}
      data-theme={theme}
      style={{ ['--portal-accent' as string]: active, maxWidth: viewport === 'phone' ? 320 : '100%' }}
    >
      <small>Visitor preview · {viewport === 'phone' ? 'Phone' : 'Desktop'}</small>
      <header className="portal-preview-header" data-portal-kind="service">
        <span className="portal-preview-header__brand">
          {logoSrc ? <img src={logoSrc} alt="" /> : <span aria-hidden="true">{(applicationName || 'N').charAt(0)}</span>}
          <strong>{applicationName} Help Centre</strong>
        </span>
        <div className="portal-preview-header__right">
          <nav aria-label="Help Centre preview">
            {documentationEnabled ? <a href="#preview-docs">Documentation</a> : null}
            {supportEnabled ? <a href="#preview-support">Support</a> : null}
          </nav>
          <button type="button" className="portal-preview-header__theme" title={theme === 'dark' ? 'Use light theme' : 'Use dark theme'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </div>
      </header>
      <main>
        <section className="community-portal-preview__hero">
          <div>
            <span className="community-portal-preview__eyebrow">Help Centre</span>
            <h1>{welcome || 'How can we help?'}</h1>
          </div>
        </section>
        {documentationEnabled ? (
          <section id="preview-docs">
            <strong>Documentation</strong>
            {documentationModules.map((id) => <p key={id}>{id === 'welcome' ? (welcome || 'How can we help?') : (sectionLabels[id] || id)}</p>)}
          </section>
        ) : null}
        {supportEnabled ? (
          <section id="preview-support">
            <strong>Support</strong>
            <p>Raise a request · Groups and request types</p>
            {supportModules.includes('help') && <p>Help articles</p>}
            <p>Requests · Search and filter{supportModules.includes('report') ? ' · Status chart' : ''}</p>
          </section>
        ) : null}
      </main>
    </div>
  );
}
