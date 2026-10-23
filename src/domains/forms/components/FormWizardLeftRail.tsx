import type { LucideIcon } from 'lucide-react';
import { Check } from 'lucide-react';

export type FormWizardStep = {
  id: string;
  label: string;
  hint: string;
  icon: LucideIcon;
};

export default function FormWizardLeftRail({ steps, stepIndex }: { steps: FormWizardStep[]; stepIndex: number }) {
  const active = steps[stepIndex];
  const ActiveIcon = active?.icon;

  return (
    <aside className="ng-form-wizard__left">
      <div className="ng-form-wizard__steps" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {steps.map((step, index) => {
          const done = index < stepIndex;
          const current = index === stepIndex;
          const Icon = step.icon;
          return (
            <div key={step.id} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 8,
                  flexShrink: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: done ? '#16A34A' : current ? '#fff' : 'rgba(255,255,255,0.08)',
                  color: done ? '#fff' : current ? '#0A0A0A' : 'rgba(255,255,255,0.45)',
                }}
              >
                {done ? <Check size={14} /> : <Icon size={14} />}
              </div>
              <span
                className="ng-form-wizard__step-label"
                style={{ fontSize: 14, fontWeight: current ? 600 : 400, color: done ? '#16A34A' : current ? '#fff' : 'rgba(255,255,255,0.35)' }}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
      {active && ActiveIcon ? (
        <div className="ng-form-wizard__hint" style={{ borderRadius: 12, padding: 16, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}>
          <ActiveIcon size={22} color="#16A34A" />
          <p style={{ color: '#fff', fontSize: 14, fontWeight: 600, margin: '10px 0 4px' }}>{active.label}</p>
          <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12, lineHeight: 1.5, margin: 0 }}>{active.hint}</p>
        </div>
      ) : null}
    </aside>
  );
}
