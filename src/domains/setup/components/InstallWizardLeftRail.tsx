import { INSTALL_LEFT_STEPS, type InstallWizardStage } from '../content/install-wizard-copy';

export default function InstallWizardLeftRail({ stage }: { stage: InstallWizardStage }) {
  const activeIndex = INSTALL_LEFT_STEPS.findIndex((s) => s.key === stage);
  let stepNumber = 0;

  return (
    <div className="ng-install-wizard__left">
      <div>
        <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 24 }}>NoGira</div>
        <div style={{ display: 'grid', gap: 10 }}>
          {INSTALL_LEFT_STEPS.map((item, index) => {
            if (item.numbered) stepNumber += 1;
            const active = index === activeIndex || (stage === 'database' && item.key === 'welcome');
            const done = index < activeIndex;
            const label = item.numbered ? `Step ${stepNumber}` : item.label;
            return (
              <div key={item.key} style={{ display: 'flex', gap: 10, alignItems: 'center', opacity: active || done ? 1 : 0.45 }}>
                <div
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 999,
                    background: done || active ? '#16A34A' : '#374151',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  {item.numbered ? stepNumber : '•'}
                </div>
                <div>
                  <div style={{ fontSize: 11, color: '#9CA3AF' }}>{label}</div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{item.label}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div style={{ fontSize: 12, color: '#9CA3AF', lineHeight: 1.4 }}>
        Community Edition first installation
      </div>
    </div>
  );
}
