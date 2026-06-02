import { ArrowRight } from 'lucide-react';
import { ONBOARDING_TASKS_COPY } from '../../content/onboarding-example.copy';
import { WIZARD_GREEN, WIZARD_GREEN_LIGHT } from '../../content/onboarding-wizard-theme';
import type { OnboardingTaskItem } from '../onboardingWizardTypes';
import {
  wizardStepEyebrowStyle,
  wizardStepStackStyle,
  wizardStepSubtitleStyle,
  wizardStepTitleStyle,
} from '../WizardPrimitives';

type Props = {
  tasks: OnboardingTaskItem[];
  name: string;
  loading?: boolean;
};

export default function OnboardingTasksStep({ tasks, name, loading = false }: Props) {
  const firstName = name.split(' ')[0] || 'there';

  return (
    <div style={wizardStepStackStyle}>
      <div>
        <span style={wizardStepEyebrowStyle}>{ONBOARDING_TASKS_COPY.stepLabel}</span>
        <h2 style={wizardStepTitleStyle}>
          {ONBOARDING_TASKS_COPY.titlePrefix} {firstName}
          {ONBOARDING_TASKS_COPY.titleSuffix}
        </h2>
        <p style={wizardStepSubtitleStyle}>{ONBOARDING_TASKS_COPY.subtitle}</p>
      </div>

      {loading ? (
        <p style={{ fontSize: 14, color: '#6B7280' }}>Preparing your onboarding checklist…</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {tasks.map((task, i) => (
            <div
              key={task.id}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 14,
                padding: '14px 16px',
                borderRadius: 12,
                border: '1px solid #E5E7EB',
                background: '#FAFAFA',
              }}
            >
              <div
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: '50%',
                  background: WIZARD_GREEN_LIGHT,
                  color: WIZARD_GREEN,
                  border: `1.5px solid ${WIZARD_GREEN}`,
                  fontWeight: 600,
                  fontSize: 12,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  marginTop: 2,
                }}
              >
                {i + 1}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontSize: 14, color: '#1F2937' }}>{task.label}</p>
                {task.desc ? (
                  <p style={{ fontSize: 12, color: '#9CA3AF', marginTop: 2 }}>{task.desc}</p>
                ) : null}
              </div>
              <ArrowRight size={15} style={{ color: '#D1D5DB', flexShrink: 0, marginTop: 4 }} />
            </div>
          ))}
        </div>
      )}

      <p style={{ fontSize: 12, color: '#9CA3AF' }}>{ONBOARDING_TASKS_COPY.footnote}</p>
    </div>
  );
}
