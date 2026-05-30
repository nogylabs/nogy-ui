import { useCallback, useEffect, useMemo, useState } from 'react';
import { getCurrentUser, refreshCurrentUserFromServer } from '../../../shared/lib/auth';
import {
  fetchOnboardingMeta,
  fetchOnboardingStatus,
  fetchOnboardingWizard,
  patchCurrentUserProfile,
  postCompleteOnboardingFirstRun,
  postCompleteOnboardingWizard,
  postProvisionOnboardingTasks,
  putOnboardingProfile,
  putOnboardingWizardProgress,
  type OnboardingMetaResponse,
  type ProvisionResponse,
} from '../api/onboarding.api';
import { welcomeV1Registry } from '../registry/welcome-v1';
import type {
  OnboardingFinishPayload,
  OnboardingProfile,
  OnboardingTaskItem,
  OnboardingUserPrefs,
  OnboardingWizardMode,
  OnboardingWizardStep,
} from '../components/onboardingWizardTypes';

const REGISTRY_ID = welcomeV1Registry.registryId;
const STEPS = welcomeV1Registry.steps;

function defaultProfileName(): string {
  const user = getCurrentUser();
  return user?.fullName?.trim() || '';
}

function stepIndex(step: OnboardingWizardStep): number {
  const idx = STEPS.indexOf(step);
  return idx >= 0 ? idx : 0;
}

function initialStepForMode(mode: OnboardingWizardMode): OnboardingWizardStep {
  return mode === 'repeat' ? welcomeV1Registry.repeatInitialStep : STEPS[0];
}

function provisionToTasks(response: ProvisionResponse): OnboardingTaskItem[] {
  return response.items.map((item, i) => ({
    id: item.activityId || item.onboardingCatalogKey || String(i),
    label: item.title,
    desc: item.state === 'skipped_open' ? 'Already in progress' : item.state === 'skipped_done_policy' ? 'Completed previously' : '',
  }));
}

type Args = {
  mode: OnboardingWizardMode;
  open: boolean;
  preview?: boolean;
  onFinish: (payload: OnboardingFinishPayload) => void;
};

export function useOnboardingWizardState({ mode, open, preview = false, onFinish }: Args) {
  const [hydrated, setHydrated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [stepBusy, setStepBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<OnboardingWizardStep>(() => initialStepForMode(mode));
  const [profile, setProfile] = useState<OnboardingProfile>(() => ({
    name: defaultProfileName(),
    title: '',
    avatarFileId: getCurrentUser()?.avatarFileId ?? null,
  }));
  const [prefs, setPrefs] = useState<OnboardingUserPrefs>({
    pmTool: null,
    intentKeys: [],
    departmentKeys: [],
  });
  const [meta, setMeta] = useState<OnboardingMetaResponse | null>(null);
  const [tasks, setTasks] = useState<OnboardingTaskItem[]>([]);
  const [provisionResult, setProvisionResult] = useState<OnboardingFinishPayload | null>(null);
  const [provisionLoading, setProvisionLoading] = useState(false);

  const stepIdx = stepIndex(step);
  const isFirst = stepIdx === 0;
  const isLast = step === 'tasks';

  const canProceed = useMemo(
    () =>
      welcomeV1Registry.canProceed(step, {
        name: profile.name,
        pmTool: prefs.pmTool,
        intentKeys: prefs.intentKeys,
      }),
    [step, profile.name, prefs.pmTool, prefs.intentKeys]
  );

  const persistWizardStep = useCallback(
    async (nextStep: OnboardingWizardStep) => {
      if (preview) return;
      await putOnboardingWizardProgress(REGISTRY_ID, {
        currentStepKey: nextStep,
        status: 'in_progress',
      });
    },
    [preview]
  );

  const runProvision = useCallback(async () => {
    if (preview) {
      setTasks([{ id: 'preview', label: 'Preview task', desc: 'Local preview mode' }]);
      setProvisionResult({ workspaceId: '', defaultKanbanBoardId: null });
      return;
    }
    setProvisionLoading(true);
    setError(null);
    try {
      const result = await postProvisionOnboardingTasks();
      setTasks(provisionToTasks(result));
      setProvisionResult({
        workspaceId: result.workspaceId,
        defaultKanbanBoardId: result.defaultKanbanBoardId,
      });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Provisioning failed');
      throw e;
    } finally {
      setProvisionLoading(false);
    }
  }, [preview]);

  useEffect(() => {
    if (!open) {
      setHydrated(false);
      return;
    }

    let cancelled = false;

    const hydrate = async () => {
      setLoading(true);
      setError(null);
      try {
        const user = getCurrentUser();
        setProfile({
          name: user?.fullName?.trim() || defaultProfileName(),
          title: '',
          avatarFileId: user?.avatarFileId ?? null,
        });

        const metaRes = await fetchOnboardingMeta();
        if (cancelled) return;
        setMeta(metaRes);

        if (preview) {
          setStep(initialStepForMode(mode));
          setPrefs({ pmTool: null, intentKeys: [], departmentKeys: [] });
          setHydrated(true);
          return;
        }

        const [statusRes, wizardRes] = await Promise.all([
          fetchOnboardingStatus(),
          fetchOnboardingWizard(REGISTRY_ID),
        ]);
        if (cancelled) return;

        const savedStep = wizardRes.wizard?.currentStepKey as OnboardingWizardStep | null | undefined;
        const profileDto = statusRes.profile;
        const startStep =
          mode === 'repeat'
            ? initialStepForMode(mode)
            : savedStep && STEPS.includes(savedStep)
              ? savedStep
              : initialStepForMode(mode);

        setStep(startStep);
        setPrefs({
          pmTool: profileDto?.priorPmTool ?? null,
          intentKeys: profileDto?.intentKeys ?? [],
          departmentKeys: profileDto?.departmentKeys ?? [],
        });

        if (startStep === 'tasks') {
          setProvisionLoading(true);
          try {
            const result = await postProvisionOnboardingTasks();
            setTasks(provisionToTasks(result));
            setProvisionResult({
              workspaceId: result.workspaceId,
              defaultKanbanBoardId: result.defaultKanbanBoardId,
            });
          } catch (e: unknown) {
            setError(e instanceof Error ? e.message : 'Provisioning failed');
          } finally {
            setProvisionLoading(false);
          }
        }

        setHydrated(true);
      } catch (e: unknown) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Failed to load onboarding');
          setStep(initialStepForMode(mode));
          setHydrated(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [open, mode, preview]);

  const back = useCallback(() => {
    setStep((current) => {
      const idx = stepIndex(current);
      return STEPS[Math.max(idx - 1, 0)];
    });
  }, []);

  const advanceTo = useCallback(
    async (nextStep: OnboardingWizardStep) => {
      setStep(nextStep);
      await persistWizardStep(nextStep);
      if (nextStep === 'tasks') {
        await runProvision();
      }
    },
    [persistWizardStep, runProvision]
  );

  const handleContinue = useCallback(async () => {
    if (!canProceed || stepBusy) return;
    setStepBusy(true);
    setError(null);
    try {
      if (step === 'profile') {
        if (!preview && profile.name.trim()) {
          await patchCurrentUserProfile({ fullName: profile.name.trim() });
          await refreshCurrentUserFromServer();
        }
        await advanceTo(STEPS[stepIdx + 1]);
        return;
      }

      if (step === 'pm-tool' && prefs.pmTool) {
        if (!preview) {
          await putOnboardingProfile({ priorPmTool: prefs.pmTool });
        }
        await advanceTo(STEPS[stepIdx + 1]);
        return;
      }

      if (step === 'understand') {
        if (!preview) {
          await putOnboardingProfile({
            intentKeys: prefs.intentKeys,
            departmentKeys: prefs.departmentKeys,
            priorPmTool: prefs.pmTool ?? undefined,
          });
        }
        await advanceTo('tasks');
        return;
      }

      if (step === 'tasks') {
        if (!preview) {
          await postCompleteOnboardingWizard(REGISTRY_ID);
          await postCompleteOnboardingFirstRun();
          await refreshCurrentUserFromServer();
        }
        if (provisionResult) {
          onFinish(provisionResult);
        } else {
          onFinish({ workspaceId: '', defaultKanbanBoardId: null });
        }
        return;
      }

      await advanceTo(STEPS[stepIdx + 1]);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setStepBusy(false);
    }
  }, [
    advanceTo,
    canProceed,
    onFinish,
    prefs.departmentKeys,
    prefs.intentKeys,
    prefs.pmTool,
    preview,
    profile.name,
    provisionResult,
    step,
    stepBusy,
    stepIdx,
  ]);

  const progressPct = ((stepIdx + 1) / STEPS.length) * 100;

  return {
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
  };
}
