import type { CSSProperties } from 'react';

const poweredStyle: CSSProperties = {
  textAlign: 'center',
  padding: '0 16px 32px',
  margin: 0,
  fontSize: 12,
  color: '#b0b0bc',
};

const strongStyle: CSSProperties = {
  color: '#717182',
  fontWeight: 500,
};

export function readAppVersion(): string {
  const raw = (window as { _env_?: { REACT_APP_VERSION?: string } })._env_?.REACT_APP_VERSION;
  return typeof raw === 'string' ? raw.trim() : '';
}

export function appVersionLabel(raw = readAppVersion()): string {
  if (!raw) return '';
  return /^v/i.test(raw) ? raw : `v${raw}`;
}

export default function PoweredByNoGira({ padding = '0 16px 32px' }: { padding?: string }) {
  const label = appVersionLabel();
  return (
    <p className="ng-public-form__powered" style={{ ...poweredStyle, padding }}>
      Powered by <strong style={strongStyle}>NoGira{label ? ` ${label}` : ''}</strong>
    </p>
  );
}
