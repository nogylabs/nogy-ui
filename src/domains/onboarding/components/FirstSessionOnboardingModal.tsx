import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, Loader, MinusCircle, X } from 'lucide-react';
import {
  fetchOnboardingMeta,
  fetchOnboardingStatus,
  postCompleteOnboardingFirstRun,
  postProvisionOnboardingTasks,
  putOnboardingProfile,
  type OnboardingDepartmentMeta,
  type OnboardingIntentMeta,
  type ProvisionItemDto,
} from '../api/onboarding.api';
import { getCurrentUser, refreshCurrentUserFromServer } from '../../../shared/lib/auth';

type Step = 'form' | 'preview';

export type FirstSessionOnboardingModalProps = {
  mode: 'firstRun' | 'repeat';
  open: boolean;
  onClose: () => void;
};

export default function FirstSessionOnboardingModal({ mode, open, onClose }: FirstSessionOnboardingModalProps) {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('form');
  const [intents, setIntents] = useState<OnboardingIntentMeta[]>([]);
  const [departments, setDepartments] = useState<OnboardingDepartmentMeta[]>([]);
  const [selectedIntents, setSelectedIntents] = useState<Set<string>>(new Set());
  const [selectedDepartments, setSelectedDepartments] = useState<Set<string>>(new Set());
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [provisionLoading, setProvisionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<ProvisionItemDto[]>([]);
  const [onboardingWorkspaceId, setOnboardingWorkspaceId] = useState<string | null>(null);
  const [onboardingKanbanBoardId, setOnboardingKanbanBoardId] = useState<string | null>(null);

  const closable = mode === 'repeat';

  const reset = useCallback(() => {
    setStep('form');
    setError(null);
    setItems([]);
    setOnboardingWorkspaceId(null);
    setOnboardingKanbanBoardId(null);
    setProvisionLoading(false);
  }, []);

  useEffect(() => {
    if (!open) {
      reset();
      return;
    }
    let cancelled = false;
    (async () => {
      setLoadingMeta(true);
      setError(null);
      try {
        const [meta, status] = await Promise.all([fetchOnboardingMeta(), fetchOnboardingStatus()]);
        if (cancelled) return;
        setIntents(meta.intents);
        setDepartments(meta.departments);
        if (status.profile) {
          setSelectedIntents(new Set(status.profile.intentKeys));
          setSelectedDepartments(new Set(status.profile.departmentKeys));
        } else {
          setSelectedIntents(new Set());
          setSelectedDepartments(new Set());
        }
      } catch (e: any) {
        if (!cancelled) setError(e?.message || 'Failed to load onboarding');
      } finally {
        if (!cancelled) setLoadingMeta(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, reset]);

  useEffect(() => {
    if (!open || !closable) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, closable, onClose]);

  const toggleIntent = (key: string) => {
    setSelectedIntents((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleDepartment = (key: string) => {
    setSelectedDepartments((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const user = getCurrentUser();
  const canSeeManagePlatform = user?.globalRole === 'ADMIN' || user?.globalRole === 'SYSTEM_ADMIN';

  const handleContinue = async () => {
    setError(null);
    if (selectedIntents.size === 0) {
      setError('Select at least one goal.');
      return;
    }
    setProvisionLoading(true);
    try {
      await putOnboardingProfile({
        intentKeys: Array.from(selectedIntents),
        departmentKeys: Array.from(selectedDepartments),
      });
      const prov = await postProvisionOnboardingTasks();
      setItems(prov.items);
      setOnboardingWorkspaceId(prov.workspaceId);
      setOnboardingKanbanBoardId(prov.defaultKanbanBoardId ?? null);
      setStep('preview');
    } catch (e: any) {
      setError(e?.message || 'Could not prepare onboarding tasks');
    } finally {
      setProvisionLoading(false);
    }
  };

  const handleStart = async () => {
    setError(null);
    try {
      if (mode === 'firstRun') {
        await postCompleteOnboardingFirstRun();
      }
      await refreshCurrentUserFromServer();
      const ws = onboardingWorkspaceId;
      const boardId = onboardingKanbanBoardId;
      if (ws && boardId) {
        navigate(`/workspaces/${ws}/boards/${boardId}?assigneeIds=currentUser`);
      } else if (ws) {
        navigate(`/workspaces/${ws}/activities?assigneeIds=currentUser`);
      }
      onClose();
    } catch (e: any) {
      setError(e?.message || 'Could not finish');
    }
  };

  if (!open) return null;

  return (
    <div style={overlayStyle}>
      <style>{`
        @keyframes onb-spin { to { transform: rotate(360deg); } }
        .onb-spin { animation: onb-spin 1s linear infinite; }
      `}</style>
      <div style={modalStyle} role="dialog" aria-modal="true" aria-labelledby="onb-title">
        <div style={headerStyle}>
          <h2 id="onb-title" style={titleStyle}>
            {mode === 'firstRun' ? 'Welcome — set up your onboarding' : 'Onboarding tasks'}
          </h2>
          {closable ? (
            <button type="button" onClick={onClose} style={closeBtnStyle} aria-label="Close">
              <X size={20} />
            </button>
          ) : (
            <span style={{ width: 36 }} />
          )}
        </div>

        <div style={bodyStyle}>
          {error ? (
            <div style={errorStyle}>{error}</div>
          ) : null}

          {loadingMeta ? (
            <div style={centerRowStyle}>
              <Loader size={24} className="onb-spin" style={{ color: '#3B82F6' }} />
              <span style={{ marginLeft: 10, color: '#667085', fontSize: 14 }}>Loading…</span>
            </div>
          ) : step === 'form' ? (
            <>
              <p style={leadStyle}>Pick what you will do in NoGira. You can reopen this anytime from your profile menu.</p>
              <div style={sectionLabel}>What will you do?</div>
              <div style={cardGrid}>
                {intents
                  .filter((i) => (i.key === 'MANAGE_PLATFORM' ? canSeeManagePlatform : true))
                  .map((i) => (
                    <label key={i.key} style={cardStyle(selectedIntents.has(i.key))}>
                      <input
                        type="checkbox"
                        checked={selectedIntents.has(i.key)}
                        onChange={() => toggleIntent(i.key)}
                        style={{ marginRight: 10 }}
                      />
                      <span style={{ fontSize: 14, color: '#101828' }}>{i.label}</span>
                    </label>
                  ))}
              </div>
              <div style={{ ...sectionLabel, marginTop: 20 }}>Which teams do you work with? (optional)</div>
              <div style={tagWrap}>
                {departments.map((d) => (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => toggleDepartment(d.key)}
                    style={tagStyle(selectedDepartments.has(d.key))}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              <div style={footerActions}>
                {closable ? (
                  <button type="button" onClick={onClose} style={ghostBtn}>
                    Cancel
                  </button>
                ) : null}
                <button type="button" onClick={handleContinue} disabled={provisionLoading} style={primaryBtn}>
                  {provisionLoading ? (
                    <>
                      <Loader size={16} className="onb-spin" style={{ marginRight: 8 }} />
                      Preparing…
                    </>
                  ) : (
                    'Continue'
                  )}
                </button>
              </div>
            </>
          ) : (
            <>
              <p style={leadStyle}>Here are the activities prepared for your onboarding.</p>
              {provisionLoading ? (
                <div style={centerRowStyle}>
                  <Loader size={28} className="onb-spin" style={{ color: '#3B82F6' }} />
                  <span style={{ marginLeft: 12, color: '#667085', fontSize: 14 }}>Preparing tasks…</span>
                </div>
              ) : (
                <ul style={listStyle}>
                  {items.map((it) => (
                    <li key={it.onboardingCatalogKey + it.state + (it.activityId || '')} style={listItemStyle}>
                      {it.state === 'created' ? (
                        <CheckCircle size={18} style={{ color: '#12B76A', flexShrink: 0 }} />
                      ) : (
                        <MinusCircle size={18} style={{ color: '#98A2B3', flexShrink: 0 }} />
                      )}
                      <span style={{ fontSize: 14, color: '#101828' }}>{it.title}</span>
                      {it.state === 'skipped_open' ? (
                        <span style={pillStyle}>Already on your list</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
              <div style={footerActions}>
                <button type="button" onClick={() => setStep('form')} style={ghostBtn} disabled={provisionLoading}>
                  Back
                </button>
                <button type="button" onClick={handleStart} style={primaryBtn} disabled={provisionLoading}>
                  Start
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const overlayStyle: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(15, 23, 42, 0.45)',
  zIndex: 2000,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 24,
};

const modalStyle: CSSProperties = {
  width: '100%',
  maxWidth: 520,
  maxHeight: '90vh',
  overflow: 'auto',
  background: '#fff',
  borderRadius: 12,
  boxShadow: '0 20px 24px -4px rgba(16, 24, 40, 0.08), 0 8px 8px -4px rgba(16, 24, 40, 0.03)',
  border: '1px solid #EAECF0',
};

const headerStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '16px 20px',
  borderBottom: '1px solid #EAECF0',
};

const titleStyle: CSSProperties = { margin: 0, fontSize: 18, fontWeight: 600, color: '#101828' };

const closeBtnStyle: CSSProperties = {
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  padding: 4,
  borderRadius: 8,
  color: '#667085',
};

const bodyStyle: CSSProperties = { padding: '20px 20px 24px' };

const leadStyle: CSSProperties = { margin: '0 0 16px', fontSize: 14, color: '#475467', lineHeight: 1.5 };

const sectionLabel: CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: '#344054',
  textTransform: 'uppercase',
  letterSpacing: '0.02em',
  marginBottom: 10,
};

const cardGrid: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };

const cardStyle = (on: boolean): CSSProperties => ({
  display: 'flex',
  alignItems: 'center',
  padding: '12px 14px',
  borderRadius: 8,
  border: on ? '1px solid #3B82F6' : '1px solid #EAECF0',
  background: on ? '#F5F8FF' : '#fff',
  cursor: 'pointer',
});

const tagWrap: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 8 };

const tagStyle = (on: boolean): CSSProperties => ({
  fontSize: 13,
  padding: '6px 12px',
  borderRadius: 20,
  border: on ? '1px solid #3B82F6' : '1px solid #D0D5DD',
  background: on ? '#EFF4FF' : '#fff',
  color: '#344054',
  cursor: 'pointer',
});

const footerActions: CSSProperties = {
  display: 'flex',
  justifyContent: 'flex-end',
  gap: 12,
  marginTop: 24,
  flexWrap: 'wrap',
};

const primaryBtn: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '10px 18px',
  borderRadius: 8,
  border: 'none',
  background: '#101828',
  color: '#fff',
  fontSize: 14,
  fontWeight: 600,
  cursor: 'pointer',
};

const ghostBtn: CSSProperties = {
  padding: '10px 16px',
  borderRadius: 8,
  border: '1px solid #D0D5DD',
  background: '#fff',
  color: '#344054',
  fontSize: 14,
  cursor: 'pointer',
};

const errorStyle: CSSProperties = {
  background: '#FEF3F2',
  border: '1px solid #FECDCA',
  color: '#B42318',
  padding: '10px 12px',
  borderRadius: 8,
  fontSize: 13,
  marginBottom: 12,
};

const centerRowStyle: CSSProperties = { display: 'flex', alignItems: 'center', padding: '16px 0' };

const listStyle: CSSProperties = {
  listStyle: 'none',
  margin: 0,
  padding: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
};

const listItemStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '10px 12px',
  borderRadius: 8,
  border: '1px solid #EAECF0',
  background: '#F9FAFB',
};

const pillStyle: CSSProperties = {
  marginLeft: 'auto',
  fontSize: 11,
  fontWeight: 600,
  color: '#475467',
  background: '#E4E7EC',
  padding: '2px 8px',
  borderRadius: 6,
};
