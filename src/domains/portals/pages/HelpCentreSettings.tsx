import { useEffect, useState } from 'react';
import ActionButton from '../../../shared/components/ActionButton';
import { showNotice } from '../../../shared/components/notice/notice-api';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';
import HelpCentreAppearanceCard from '../components/HelpCentreAppearanceCard';
import HelpCentreAvailabilityCard from '../components/HelpCentreAvailabilityCard';
import HomeModules from '../components/HomeModules';
import { Link } from 'react-router-dom';
import { SettingsCardShell } from '../../../shared/components/settings/SettingsCardShell';
import { errorMessage, portalRequest, type HelpCentrePayload, type HelpCentreSettings as HelpCentreDocument } from '../api/management';
import './settings.css';

const path = '/api/admin/portals/help-centre';

const cardHeaderStyle: React.CSSProperties = { padding: '16px 16px 0' };
const cardTitleStyle: React.CSSProperties = { fontSize: 16, fontWeight: 700, color: 'var(--ng-fg, #111827)', marginBottom: 4 };
const cardSubtitleStyle: React.CSSProperties = { fontSize: 13, color: 'var(--ng-fg-muted, #667085)', lineHeight: 1.5 };
const cardBodyStyle: React.CSSProperties = { padding: 16 };

async function logoObjectUrl(custom: boolean): Promise<string | null> {
  const token = localStorage.getItem('token');
  const url = custom
    ? getRuntimeApiBase() + path + '/logo'
    : getRuntimeApiBase() + '/api/system/settings/logo/public';
  const response = await fetch(url, {
    credentials: 'include',
    cache: 'no-store',
    headers: custom && token ? { Authorization: 'Bearer ' + token } : undefined,
  });
  if (!response.ok) return null;
  if (custom) return URL.createObjectURL(await response.blob());
  const data = await response.json().catch(() => ({}));
  const logo = data?.logo;
  if (!logo?.data) return null;
  return String(logo.data).startsWith('data:')
    ? logo.data
    : `data:${logo.mimeType || 'image/png'};base64,${logo.data}`;
}

export default function HelpCentreSettings() {
  const [payload, setPayload] = useState<HelpCentrePayload | null>(null);
  const [draft, setDraft] = useState<HelpCentreDocument | null>(null);
  const [viewport, setViewport] = useState<'desktop' | 'phone'>('desktop');
  const [logoSrc, setLogoSrc] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [load, setLoad] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    portalRequest<HelpCentrePayload>(path, 'GET', undefined, undefined, ctrl.signal)
      .then((data) => {
        setPayload(data);
        setDraft(data.settings);
        setMessage('');
      })
      .catch((error) => { if (!ctrl.signal.aborted) setMessage(errorMessage(error)); });
    return () => ctrl.abort();
  }, [load]);

  useEffect(() => {
    let active = true;
    let created: string | null = null;
    const custom = Boolean(draft?.logoMode === 'custom' && payload?.preview.hasLogo);
    void logoObjectUrl(custom).then((src) => {
      if (!active) {
        if (src?.startsWith('blob:')) URL.revokeObjectURL(src);
        return;
      }
      created = src?.startsWith('blob:') ? src : null;
      setLogoSrc(src);
    });
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [draft?.logoMode, payload?.preview.hasLogo, payload?.revision]);

  const canEdit = Boolean(payload?.canEdit);

  async function save(extra?: Record<string, unknown>) {
    if (!payload || !draft || busy || !canEdit) return;
    setBusy(true);
    try {
      const saved = await portalRequest<HelpCentrePayload>(path, 'PATCH', { settings: extra?.settings ?? draft, ...extra }, payload.revision);
      setMessage('');
      setPayload(saved);
      setDraft(saved.settings);
      showNotice({ variant: 'info', message: 'Help Centre settings saved.' });
    } catch (error) {
      setMessage(errorMessage(error));
      showNotice({ variant: 'warning', message: errorMessage(error) });
      throw error;
    } finally {
      setBusy(false);
    }
  }

  async function uploadLogo(file: File) {
    if (!payload || !canEdit) return;
    if (file.size > 2 * 1024 * 1024) {
      showNotice({ variant: 'warning', message: 'File size must be less than 2MB' });
      return;
    }
    setBusy(true);
    try {
      const image = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
        reader.onerror = () => reject(new Error('Unable to read the file.'));
        reader.readAsDataURL(file);
      });
      const saved = await portalRequest<HelpCentrePayload>(path + '/logo', 'POST', { image }, payload.revision);
      setPayload(saved);
      setDraft(saved.settings);
      showNotice({ variant: 'info', message: 'Help Centre logo saved.' });
    } catch (error) {
      showNotice({ variant: 'warning', message: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  async function removeLogo() {
    if (!payload || !canEdit) return;
    setBusy(true);
    try {
      const saved = await portalRequest<HelpCentrePayload>(path + '/logo', 'POST', { image: null }, payload.revision);
      setPayload(saved);
      setDraft(saved.settings);
      showNotice({ variant: 'info', message: 'Help Centre logo removed. The preview now inherits the instance logo.' });
    } catch (error) {
      showNotice({ variant: 'warning', message: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  if (!payload || !draft) {
    return (
      <div>
        <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 24 }}>Help Centre</h2>
        {message ? <p role="status">{message}</p> : <p>Loading Help Centre…</p>}
      </div>
    );
  }

  return (
    <div>
      <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>Help Centre</h2>
      <p style={{ fontSize: 13, color: '#667085', marginBottom: 24, maxWidth: 720, lineHeight: 1.5 }}>
        Set the installation brand, welcome text and homepage sections. Workspace managers still own each documentation space and service desk.
      </p>
      {message ? (
        <p role="status" style={{ marginBottom: 16 }}>
          {message}{' '}
          <ActionButton text="Reload settings" enabled={!busy} onClick={() => setLoad((value) => value + 1)} />
        </p>
      ) : null}
      <HelpCentreAvailabilityCard payload={payload} busy={busy} onSave={(patch) => save(patch)} />
      <SettingsCardShell style={{ marginBottom: 18 }}>
        <div style={cardHeaderStyle}>
          <div style={cardTitleStyle}>Authentication &amp; registration</div>
          <div style={cardSubtitleStyle}>User and customer self-registration stay on System settings. Email delivery is required before either switch can be turned on.</div>
        </div>
        <div style={cardBodyStyle}>
          <Link to="/settings/system">Open Registration &amp; lifecycle</Link>
        </div>
      </SettingsCardShell>
      <HelpCentreAppearanceCard
        payload={payload}
        draft={draft}
        logoSrc={logoSrc}
        busy={busy}
        viewport={viewport}
        setViewport={setViewport}
        onSaveSettings={(settings) => save({ settings: { ...draft, ...settings } })}
        onUpload={uploadLogo}
        onRemove={removeLogo}
      />
      <SettingsCardShell style={{ marginBottom: 18 }}>
        <div style={cardHeaderStyle}>
          <div style={cardTitleStyle}>Documentation</div>
          <div style={cardSubtitleStyle}>Choose which Documentation homepage sections visitors see.</div>
        </div>
        <div style={cardBodyStyle}>
          <HomeModules
            sections={draft.documentationModules}
            type="DOCUMENTATION"
            onChange={(documentationModules) => void save({ settings: { ...draft, documentationModules } })}
            disabled={!canEdit || busy}
          />
        </div>
      </SettingsCardShell>
      <SettingsCardShell style={{ marginBottom: 18 }}>
        <div style={cardHeaderStyle}>
          <div style={cardTitleStyle}>Support</div>
          <div style={cardSubtitleStyle}>Choose which Support homepage sections visitors see. Required request actions stay visible.</div>
        </div>
        <div style={cardBodyStyle}>
          <HomeModules
            sections={draft.supportModules}
            type="SERVICE_DESK"
            onChange={(supportModules) => void save({ settings: { ...draft, supportModules } })}
            disabled={!canEdit || busy}
          />
        </div>
      </SettingsCardShell>
      {!canEdit && <p>Only a system administrator can edit Help Centre settings.</p>}
    </div>
  );
}
