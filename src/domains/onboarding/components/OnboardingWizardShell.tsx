import { useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { X } from 'lucide-react';
import '../content/onboarding-wizard-responsive.css';
import { isLearnStep } from '../content/onboarding-learn-tracks';
import {
  wizardOverlayStyle,
  wizardRightPanelStyle,
  wizardShellStyle,
  WIZARD_GREEN,
} from '../content/onboarding-wizard-theme';
import { useOnboardingWizardState } from '../hooks/useOnboardingWizardState';
import { workspaceBoardPath } from '../../../shared/lib/kanbanBoardViewerQuery';
import OnboardingWizardFooter from './OnboardingWizardFooter';
import OnboardingWizardLeftPanel from './OnboardingWizardLeftPanel';
import OnboardingWizardMobileHeader from './OnboardingWizardMobileHeader';
import type { OnboardingWizardMode } from './onboardingWizardTypes';
import OnboardingBackgroundStep from './steps/OnboardingBackgroundStep';
import OnboardingIntentsStep from './steps/OnboardingIntentsStep';
import OnboardingLearnStep from './steps/OnboardingLearnStep';
import OnboardingProfileStep from './steps/OnboardingProfileStep';
import OnboardingTasksStep from './steps/OnboardingTasksStep';

export type OnboardingWizardShellProps = {
  mode: OnboardingWizardMode;
  open: boolean;
  onClose: () => void;
  preview?: boolean;
};

export default function OnboardingWizardShell({ mode, open, onClose, preview = false }: OnboardingWizardShellProps) {
  const navigate = useNavigate();
  const closable = mode === 'repeat';

  const onFinish = (payload: { workspaceId: string; defaultKanbanBoardId: string | null }) => {
    onClose();
    if (preview) return;
    if (payload.workspaceId && payload.defaultKanbanBoardId) {
      navigate(workspaceBoardPath(payload.workspaceId, payload.defaultKanbanBoardId, true));
      return;
    }
    if (payload.workspaceId) {
      navigate(`/workspaces/${payload.workspaceId}/activities`);
    }
  };

  const state = useOnboardingWizardState({ mode, open, preview, onFinish });
  const {
    hydrated,
    loading,
    stepBusy,
    error,
    step,
    isFirst,
    isLast,
    canProceed,
    profile,
    setProfile,
    prefs,
    setPrefs,
    meta,
    tasks,
    provisionLoading,
    progressPct,
    back,
    handleContinue,
  } = state;

  useEffect(() => {
    if (!open || !closable) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, closable, onClose]);

  if (!open) return null;

  const isLearnStepActive = isLearnStep(step);
  const showSkip = closable && !isLast;

  return (
    <div className="ng-onboarding-wizard__overlay" style={wizardOverlayStyle} role="dialog" aria-modal="true">
      <div className="ng-onboarding-wizard__shell" style={wizardShellStyle}>
        {closable ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="ng-onboarding-wizard__close-btn"
            style={{
              position: 'absolute',
              top: 16,
              right: 16,
              zIndex: 3,
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              color: '#9CA3AF',
              padding: 4,
            }}
          >
            <X size={20} />
          </button>
        ) : null}

        <OnboardingWizardLeftPanel step={step} pmTool={prefs.pmTool} />

        <div className="ng-onboarding-wizard__right-panel" style={wizardRightPanelStyle}>

          <div className="ng-onboarding-wizard__progress" style={{ height: 4, width: '100%', background: '#F3F4F6', flexShrink: 0 }}>
            <div
              style={{
                height: '100%',
                width: `${progressPct}%`,
                background: WIZARD_GREEN,
                transition: 'width 0.5s ease-out',
              }}
            />
          </div>

          <OnboardingWizardMobileHeader step={step} />

          <div className="ng-onboarding-wizard__content" style={{ flex: 1, overflowY: 'auto', padding: '40px 48px' }}>
            {loading || !hydrated ? (
              <p style={{ color: '#6B7280', fontSize: 14 }}>Loading onboarding…</p>
            ) : null}
            {error ? (
              <p style={{ color: '#B42318', fontSize: 14, marginBottom: 16 }} role="alert">
                {error}
              </p>
            ) : null}
            {!loading && hydrated && step === 'profile' ? (
              <OnboardingProfileStep profile={profile} onChange={setProfile} />
            ) : null}
            {!loading && hydrated && step === 'pm-tool' ? (
              <OnboardingBackgroundStep
                name={profile.name}
                selected={prefs.pmTool}
                onChange={(id) => setPrefs({ ...prefs, pmTool: id })}
              />
            ) : null}
            {!loading && hydrated && isLearnStepActive ? (
              <OnboardingLearnStep step={step} pmTool={prefs.pmTool} />
            ) : null}
            {!loading && hydrated && step === 'understand' ? (
              <OnboardingIntentsStep prefs={prefs} meta={meta} onChange={setPrefs} />
            ) : null}
            {!loading && hydrated && step === 'tasks' ? (
              <OnboardingTasksStep tasks={tasks} name={profile.name} loading={provisionLoading} />
            ) : null}
          </div>

          <OnboardingWizardFooter
            isFirst={isFirst}
            isLast={isLast}
            canProceed={canProceed && !stepBusy && !provisionLoading}
            showSkip={showSkip}
            onBack={back}
            onSkip={onClose}
            onContinue={() => void handleContinue()}
            className="ng-onboarding-wizard__footer"
          />
        </div>
      </div>
    </div>
  );
}
