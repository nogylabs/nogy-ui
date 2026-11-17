import { BookOpen, Check, Lightbulb, Sparkles, Target, Zap } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { isLearnStep } from '../content/onboarding-learn-tracks';
import {
  ONBOARDING_LEFT_META,
  ONBOARDING_VISUAL_STEPS,
  type LeftMetaIconKey,
} from '../content/onboarding-example.copy';
import { resolveLearnLeftMeta } from '../engine/resolve-learn-pages';
import { WIZARD_BLACK, WIZARD_GREEN, wizardLeftPanelStyle } from '../content/onboarding-wizard-theme';
import type { OnboardingWizardStep } from './onboardingWizardTypes';

const META_ICONS: Record<LeftMetaIconKey, LucideIcon> = {
  sparkles: Sparkles,
  target: Target,
  'book-open': BookOpen,
  zap: Zap,
  lightbulb: Lightbulb,
};

type Props = {
  step: OnboardingWizardStep;
  pmTool: string | null;
};

export default function OnboardingWizardLeftPanel({ step, pmTool }: Props) {
  const visualIndex = ONBOARDING_VISUAL_STEPS.findIndex((vs) => vs.steps.includes(step));
  const meta = isLearnStep(step)
    ? resolveLearnLeftMeta(pmTool, step) ?? ONBOARDING_LEFT_META.profile
    : (ONBOARDING_LEFT_META[step] ?? ONBOARDING_LEFT_META.profile);
  const MetaIcon = META_ICONS[meta.iconKey];

  return (
    <div className="ng-onboarding-wizard__left-panel" style={wizardLeftPanelStyle}>
      <div>
        <div
          className="ng-onboarding-wizard__left-logo-row"
          style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 48 }}
        >
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: 'var(--ng-surface-panel, #fff)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Zap size={18} style={{ color: WIZARD_BLACK }} />
          </div>
          <span style={{ color: '#fff', fontSize: 14, fontWeight: 600, letterSpacing: '0.02em' }}>NoGira</span>
        </div>

        <div className="ng-onboarding-wizard__steps-list" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {ONBOARDING_VISUAL_STEPS.map((vs, i) => {
            const done = i < visualIndex;
            const active = i === visualIndex;
            return (
              <div key={vs.label} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    flexShrink: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: done
                      ? WIZARD_GREEN
                      : active
                        ? 'var(--ng-shell-selected-fg, #fff)'
                        : 'rgba(255,255,255,0.08)',
                    border: done || active ? 'none' : '1.5px solid rgba(255,255,255,0.15)',
                    color: done
                      ? 'var(--ng-shell-selected-fg, #fff)'
                      : active
                        ? 'var(--ng-shell-sidebar, #0A0A0A)'
                        : undefined,
                  }}
                >
                  {done ? (
                    <Check size={12} style={{ color: 'var(--ng-shell-selected-fg, #fff)' }} />
                  ) : (
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: active ? 'var(--ng-shell-sidebar, #0A0A0A)' : 'rgba(255,255,255,0.3)',
                      }}
                    >
                      {i + 1}
                    </span>
                  )}
                </div>
                <span
                  className="ng-onboarding-wizard__step-label"
                  style={{
                    fontSize: 14,
                    fontWeight: active ? 500 : 400,
                    color: done
                      ? WIZARD_GREEN
                      : active
                        ? 'var(--ng-shell-fg, #fff)'
                        : 'rgba(255,255,255,0.3)',
                  }}
                >
                  {vs.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <div
          className="ng-onboarding-wizard__meta-card"
          style={{
            borderRadius: 12,
            padding: 20,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            background: 'rgba(255,255,255,0.05)',
            border: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <div style={{ color: 'var(--ng-shell-selected, var(--ng-primary, #16A34A))' }}>
            <MetaIcon size={28} />
          </div>
          <div>
            <p style={{ color: '#fff', fontSize: 14, fontWeight: 500 }}>{meta.heading}</p>
            <p
              className="ng-onboarding-wizard__meta-sub"
              style={{ color: 'rgba(255,255,255,0.45)', fontSize: 12, marginTop: 4, lineHeight: 1.6 }}
            >
              {meta.sub}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
