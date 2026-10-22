import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Copy, Monitor } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import WorkspaceSelector, { type WorkspaceSelectorOption } from '../../../shared/components/WorkspaceSelector';
import {
  SettingsCardShell,
  settingsInfoCellLabelStyle,
  settingsSectionHeaderStyle,
  settingsSectionSubtitleStyle,
  settingsSectionTitleStyle,
} from '../../../shared/components/settings/SettingsCardShell';
import {
  settingsModalInputStyle,
  settingsModalLabelStyle,
  settingsModalTextareaStyle,
} from '../../../shared/components/settings/SettingsModalFrame';
import { showToast } from '../../../shared/components/toast';
import { ChallengeStatusBadge } from '../lib/challenge-status-badge';
import ChallengeJoinQrCode from '../components/shared/ChallengeJoinQrCode';
import ChallengeScoringGuide from '../components/admin/ChallengeScoringGuide';
import { buildChallengeJoinUrl } from '../lib/challenge-join-url';
import { authHeaders, fetchAdminLive, getApiBase, type ChallengeLiveDto } from '../api/challenges.api';
import useMediaQuery from '../../../shared/hooks/useMediaQuery';
import { MOBILE_SHELL_MEDIA_QUERY } from '../../../shared/lib/viewportBreakpoints';

const PAGE_STYLE = { height: '100%', overflow: 'auto' as const };

export default function ChallengeAdminEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [joinToken, setJoinToken] = useState('');
  const [status, setStatus] = useState('DRAFT');
  const [currentPhase, setCurrentPhase] = useState<string | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceSelectorOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [error, setError] = useState('');
  const [live, setLive] = useState<ChallengeLiveDto | null>(null);
  const [stepImages, setStepImages] = useState<{ stepKey: string; hasFile: boolean }[]>([]);
  const mobile = useMediaQuery(MOBILE_SHELL_MEDIA_QUERY);

  const joinUrl = useMemo(() => (joinToken ? buildChallengeJoinUrl(joinToken) : ''), [joinToken]);
  const workspaceName = workspaces.find((w) => w.id === workspaceId)?.name;

  useEffect(() => {
    if (!id) return;
    fetch(`${getApiBase()}/api/workspaces`, { headers: authHeaders(), credentials: 'include' })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setWorkspaces(
          list.map((w: { id: string; name: string; slug: string; type: string }) => ({
            id: w.id,
            name: w.name,
            slug: w.slug,
            type: w.type,
          })),
        );
      })
      .catch(() => setWorkspaces([]));

    fetch(`${getApiBase()}/api/admin/challenges/${id}`, { headers: authHeaders(), credentials: 'include' })
      .then((r) => r.json())
      .then((d) => {
        const c = d.challenge;
        if (!c) return;
        setCode(c.code);
        setName(c.name);
        setDescription(c.description ?? '');
        setWorkspaceId(c.workspaceId);
        setJoinToken(c.joinToken);
        setStatus(c.status);
        setCurrentPhase(c.currentPhase ?? null);
        setStepImages(
          (c.steps ?? []).map((step: { stepKey: string; hasImage?: boolean }) => ({
            stepKey: step.stepKey,
            hasFile: Boolean(step.hasImage),
          })),
        );
      })
      .catch(() => setError('Failed to load challenge'))
      .finally(() => setPageLoading(false));

    fetchAdminLive(id).then(setLive).catch(() => setLive(null));
  }, [id]);

  const copyJoinUrl = async () => {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
      showToast({ variant: 'green', message: 'Join link copied' });
    } catch {
      showToast({ variant: 'red', message: 'Could not copy link' });
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!id || !workspaceId) return;
    setLoading(true);
    setError('');
    const res = await fetch(`${getApiBase()}/api/admin/challenges/${id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      credentials: 'include',
      body: JSON.stringify({ code, name, description, workspaceId }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      setError(data?.error || 'Failed to save');
      return;
    }
    showToast({ variant: 'green', message: 'Challenge saved' });
    navigate('/settings/challenges');
  };

  const lifecycle = async (action: string) => {
    if (!id) return;
    await fetch(`${getApiBase()}/api/admin/challenges/${id}/${action}`, {
      method: 'POST',
      headers: authHeaders(),
      credentials: 'include',
    });
    const res = await fetch(`${getApiBase()}/api/admin/challenges/${id}`, {
      headers: authHeaders(),
      credentials: 'include',
    });
    const d = await res.json();
    if (d.challenge) {
      setStatus(d.challenge.status);
      setCurrentPhase(d.challenge.currentPhase ?? null);
      showToast({ variant: 'green', message: 'Challenge updated' });
    }
  };

  if (pageLoading) {
    return (
      <div style={PAGE_STYLE}>
        <div style={{ color: '#667085', fontSize: 14 }}>Loading challenge…</div>
      </div>
    );
  }

  return (
    <div style={{ ...PAGE_STYLE, padding: mobile ? 0 : '24px 32px' }}>
      <div style={{ maxWidth: 1180, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <Link to="/settings/challenges" style={{ fontSize: 13, color: '#667085', textDecoration: 'none' }}>
              ← Challenges
            </Link>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#111827', marginTop: 8, marginBottom: 2 }}>Manage Challenge</div>
            <div style={{ fontSize: 13, color: '#667085' }}>
              Configure challenge details, share the join link, and control session lifecycle.
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ChallengeStatusBadge status={status} currentPhase={currentPhase} />
            <ActionButton
              text="Open presenter"
              icon={Monitor}
              color="green"
              onClick={() => navigate(`/settings/challenges/${id}/present`)}
            />
          </div>
        </div>

        <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {error ? (
            <div style={{ padding: 12, background: '#FEF3F2', color: '#B42318', borderRadius: 8, fontSize: 13 }}>{error}</div>
          ) : null}

          <SettingsCardShell>
            <div style={settingsSectionHeaderStyle}>Challenge details</div>
            <div style={{ padding: 16 }}>
              <div style={settingsSectionTitleStyle}>Configuration</div>
              <div style={settingsSectionSubtitleStyle}>Name, code, workspace, and description</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
                <div>
                  <label style={settingsModalLabelStyle}>Name *</label>
                  <input style={settingsModalInputStyle} value={name} onChange={(e) => setName(e.target.value)} required disabled={loading} />
                </div>
                <div>
                  <label style={settingsModalLabelStyle}>Code *</label>
                  <input
                    style={settingsModalInputStyle}
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    required
                    disabled={loading}
                  />
                </div>
              </div>
              <div style={{ marginTop: 16 }}>
                <label style={settingsModalLabelStyle}>Workspace *</label>
                <WorkspaceSelector
                  workspaces={workspaces}
                  value={workspaceId}
                  onChange={setWorkspaceId}
                  placeholder="Search workspaces..."
                  allowedTypes="ANY"
                  disabled={loading}
                  allowClear={false}
                />
                {workspaceName ? (
                  <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>Selected: {workspaceName}</div>
                ) : null}
              </div>
              <div style={{ marginTop: 16 }}>
                <label style={settingsModalLabelStyle}>Description</label>
                <textarea
                  style={settingsModalTextareaStyle}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  disabled={loading}
                  placeholder="Optional notes for presenters"
                />
              </div>
            </div>
          </SettingsCardShell>

          <SettingsCardShell>
            <div style={settingsSectionHeaderStyle}>Join &amp; share</div>
            <div style={{ padding: 16, display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
              <div>
                <div style={settingsSectionTitleStyle}>Scan to join</div>
                <div style={settingsSectionSubtitleStyle}>QR encodes the full registration URL for this environment</div>
                {joinToken ? <ChallengeJoinQrCode joinToken={joinToken} size={180} variant="light" /> : null}
              </div>
              <div style={{ flex: 1, minWidth: 260 }}>
                <div style={settingsInfoCellLabelStyle}>Challenge code</div>
                <div style={{ fontFamily: 'JetBrains Mono, ui-monospace, monospace', fontSize: 28, fontWeight: 700, color: '#111827', marginBottom: 16 }}>
                  {joinToken || '—'}
                </div>
                <div style={settingsInfoCellLabelStyle}>Join URL</div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 12px',
                    border: '1px solid #EAECF0',
                    borderRadius: 8,
                    background: '#F9FAFB',
                    marginBottom: 8,
                  }}
                >
                  <code style={{ flex: 1, fontSize: 13, wordBreak: 'break-all' }}>{joinUrl || '—'}</code>
                  <button
                    type="button"
                    onClick={() => void copyJoinUrl()}
                    style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: 4, color: '#667085' }}
                    title="Copy join URL"
                  >
                    <Copy size={18} />
                  </button>
                </div>
                <p style={{ fontSize: 12, color: '#667085', margin: 0 }}>
                  Attendees register or sign in, then auto-join this challenge workspace.
                </p>
              </div>
            </div>
          </SettingsCardShell>

          <SettingsCardShell>
            <div style={settingsSectionHeaderStyle}>Missions and scoring</div>
            <div style={{ padding: 16 }}>
              <ChallengeScoringGuide
                challengeId={id ?? ''}
                currentPhase={currentPhase}
                live={live}
                stepImages={live?.stepImages ?? stepImages}
              />
            </div>
          </SettingsCardShell>

          <SettingsCardShell style={{ padding: 16 }}>
            <div style={settingsSectionTitleStyle}>Lifecycle</div>
            <div style={settingsSectionSubtitleStyle}>Control queue, missions, and results (presenter uses Open presenter)</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              <ActionButton text="Open queue" color="gray" onClick={() => void lifecycle('start-waiting')} />
              <ActionButton text="Run" color="gray" onClick={() => void lifecycle('run')} />
              <ActionButton text="Next phase" color="gray" onClick={() => void lifecycle('next-phase')} />
              <ActionButton text="Finish" color="gray" onClick={() => void lifecycle('finish')} />
            </div>
          </SettingsCardShell>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, paddingTop: 4 }}>
            <ActionButton text="Cancel" color="gray" onClick={() => navigate('/settings/challenges')} enabled={!loading} />
            <ActionButton text={loading ? 'Saving…' : 'Save changes'} color="black" type="submit" enabled={!loading} />
          </div>
        </form>
      </div>
    </div>
  );
}
