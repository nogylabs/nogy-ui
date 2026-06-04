import { ONBOARDING_CATALOG_PREVIEW } from '../../../onboarding/constants/onboarding-catalog-preview';

export default function OnboardingCatalogPreviewList() {
  return (
    <div
      style={{
        marginTop: 8,
        padding: 14,
        border: '1px solid #EAECF0',
        borderRadius: 8,
        background: '#F9FAFB',
      }}
    >
      <div style={{ fontSize: 13, fontWeight: 600, color: '#344054', marginBottom: 8 }}>
        Default onboarding missions (still created when wizard is off)
      </div>
      <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {ONBOARDING_CATALOG_PREVIEW.map((item) => (
          <li key={item.key} style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <input type="checkbox" checked readOnly disabled style={{ marginTop: 2, accentColor: '#10B981' }} />
            <span style={{ fontSize: 13, color: '#475467' }}>{item.title}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
