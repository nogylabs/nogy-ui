import { useEffect, useMemo, useState } from 'react';
import FieldValueControl from '../../../shared/components/FieldValueControl';
import SlaPreviewCycle from '../../../shared/components/SlaPreviewCycle';
import UrlFieldValue from '../../../shared/components/UrlFieldValue';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import {
  presentationCaption,
  SAMPLE_PREVIEW_USERS,
  SAMPLE_SELECT_OPTIONS,
  usesSampleSelectOptions,
} from '../fieldPresentationRegistry';

type PreviewOption = {
  id: string;
  label: string;
  color?: string | null;
};

type Props = {
  name: string;
  type: string;
  uiHint: string;
  settings?: { allowDecimal?: boolean; maxLength?: number } | null;
  options?: PreviewOption[];
};

function emptyValueForType(type: string): unknown {
  if (type === 'MULTI_SELECT' || type === 'USER_MULTI') return [];
  if (type === 'TOGGLE') return false;
  return '';
}

export default function FieldPresentationPreview({ name, type, uiHint, settings, options }: Props) {
  const [context, setContext] = useState<'create' | 'details'>('create');
  const [detailsEditing, setDetailsEditing] = useState(false);
  const [value, setValue] = useState<unknown>(() => emptyValueForType(type));

  const previewOptions = useMemo(() => {
    if (!usesSampleSelectOptions(type)) return [];
    if (options && options.length > 0) return options;
    return SAMPLE_SELECT_OPTIONS;
  }, [options, type]);

  const usingSamples = usesSampleSelectOptions(type) && !(options && options.length > 0);
  const fieldName = name.trim() || 'Untitled field';
  const detailsSurface = context === 'details';

  useEffect(() => {
    setValue(emptyValueForType(type));
    setDetailsEditing(false);
    setContext(type === 'SLA' ? 'details' : 'create');
  }, [type]);

  const commit = (next: unknown) => {
    setValue(next);
    if (context === 'details') setDetailsEditing(false);
  };

  return (
    <div
      style={{
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: '#111827' }}>Preview</div>
        <span
          style={{
            fontSize: 11,
            fontWeight: 600,
            color: '#026AA2',
            background: '#F0F9FF',
            borderRadius: 999,
            padding: '2px 8px',
          }}
        >
          Sample
        </span>
      </div>

      <SegmentedTabs
        aria-label="Preview context"
        showIcons={false}
        showCounts={false}
        value={context}
        onChange={(next) => {
          setContext(next);
          setDetailsEditing(false);
        }}
        items={[
          { value: 'create', label: 'Create Activity' },
          { value: 'details', label: 'Activity details' },
        ]}
      />

      <div
        style={{
          border: '1px solid #EAECF0',
          borderRadius: 10,
          padding: 16,
          background: detailsSurface ? '#F9FAFB' : '#fff',
        }}
      >
        <div style={{ fontSize: 13, fontWeight: 500, color: '#344054', marginBottom: 6 }}>{fieldName}</div>
        {type === 'SLA' ? (
          <SlaPreviewCycle />
        ) : context === 'create' || detailsEditing ? (
          <FieldValueControl
            fieldType={type}
            uiHint={uiHint}
            fieldName={fieldName}
            options={previewOptions}
            value={value}
            users={SAMPLE_PREVIEW_USERS}
            settings={settings}
            mode="edit"
            onChange={setValue}
            onCommit={commit}
          />
        ) : type === 'URL' ? (
          <UrlFieldValue
            value={typeof value === 'string' ? value : ''}
            onEdit={() => setDetailsEditing(true)}
          />
        ) : (
          <button
            type="button"
            onClick={() => setDetailsEditing(true)}
            style={{
              width: '100%',
              textAlign: 'left',
              padding: '8px 10px',
              border: '1px solid #EAECF0',
              borderRadius: 6,
              background: value ? '#F9FAFB' : '#fff',
              cursor: 'pointer',
              minHeight: 38,
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 6,
              fontSize: 13,
              color: value ? '#344054' : '#98A2B3',
            }}
          >
            <FieldValueControl
              fieldType={type}
              uiHint={uiHint}
              fieldName={fieldName}
              options={previewOptions}
              value={value}
              users={SAMPLE_PREVIEW_USERS}
              settings={settings}
              mode="view"
            />
          </button>
        )}
      </div>

      <div style={{ fontSize: 12, color: '#667085', lineHeight: 1.45 }}>
        {presentationCaption(type, uiHint)}
        {usingSamples ? ' Sample options are for preview only and are not saved.' : ''}
      </div>
    </div>
  );
}
