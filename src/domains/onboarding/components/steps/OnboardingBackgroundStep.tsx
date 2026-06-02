import { Ban, FileSpreadsheet, LayoutDashboard, MoreHorizontal } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { ONBOARDING_BACKGROUND_COPY, ONBOARDING_PM_TOOLS } from '../../content/onboarding-example.copy';
import { WIZARD_GREEN, WIZARD_GREEN_LIGHT } from '../../content/onboarding-wizard-theme';
import { WizardGreenCheck, wizardStepEyebrowStyle, wizardStepStackStyle, wizardStepSubtitleStyle, wizardStepTitleStyle } from '../WizardPrimitives';

const PM_ICONS: Record<string, LucideIcon> = {
  jira: LayoutDashboard,
  excel: FileSpreadsheet,
  others: MoreHorizontal,
  none: Ban,
};

type Props = {
  name: string;
  selected: string | null;
  onChange: (id: string) => void;
};

export default function OnboardingBackgroundStep({ name, selected, onChange }: Props) {
  const first = name.split(' ')[0];
  const title = first
    ? `${first}, ${ONBOARDING_BACKGROUND_COPY.titlePrefix} ${ONBOARDING_BACKGROUND_COPY.titleSuffix}`
    : ONBOARDING_BACKGROUND_COPY.titleFallback;

  return (
    <div style={wizardStepStackStyle}>
      <div>
        <span style={wizardStepEyebrowStyle}>{ONBOARDING_BACKGROUND_COPY.stepLabel}</span>
        <h2 style={wizardStepTitleStyle}>{title}</h2>
        <p style={wizardStepSubtitleStyle}>{ONBOARDING_BACKGROUND_COPY.subtitle}</p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 12,
        }}
      >
        {ONBOARDING_PM_TOOLS.map(({ id, label, desc }) => {
          const active = selected === id;
          const Icon = PM_ICONS[id] ?? MoreHorizontal;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              className="ng-onboarding-wizard__pm-card"
              style={{
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: 10,
                padding: 16,
                borderRadius: 12,
                border: `1.5px solid ${active ? WIZARD_GREEN : '#E5E7EB'}`,
                background: active ? WIZARD_GREEN_LIGHT : '#FAFAFA',
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              {active ? (
                <span style={{ position: 'absolute', top: 12, right: 12 }}>
                  <WizardGreenCheck size={10} />
                </span>
              ) : null}
              <Icon size={20} style={{ color: active ? WIZARD_GREEN : '#9CA3AF' }} />
              <div>
                <p style={{ fontSize: 14, color: '#1F2937' }}>{label}</p>
                <p className="ng-onboarding-wizard__pm-desc" style={{ fontSize: 12, color: '#9CA3AF', marginTop: 2 }}>
                  {desc}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
