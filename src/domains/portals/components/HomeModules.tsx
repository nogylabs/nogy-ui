import { ArrowDown, ArrowUp, ToggleLeft, ToggleRight } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import { defaultSections, sectionLabels, requiredModules } from './portal-layout';
import {
  settingsCellStyle,
  settingsHeaderCellStyle,
  settingsHeaderRowStyle,
  settingsRowStyle,
  settingsTableContainerStyle,
  settingsTableStyle,
} from '../../../shared/components/settings/settingsTableStyles';

export default function HomeModules({ sections, type, onChange, disabled }: { sections: string[]; type: string; onChange: (ids: string[]) => void; disabled?: boolean }) {
  const move = (at: number, delta: number) => {
    const next = [...sections];
    next.splice(at + delta, 0, ...next.splice(at, 1));
    onChange(next);
  };
  const ids = [...sections, ...defaultSections(type).filter((id) => !sections.includes(id))];
  return (
    <div style={{ ...settingsTableContainerStyle, marginTop: 0 }}>
      <table style={settingsTableStyle}>
        <thead>
          <tr style={settingsHeaderRowStyle}>
            {['Module', 'Visibility', type==='SERVICE_DESK'?'Location':'Position'].map((label) => (
              <th key={label} style={settingsHeaderCellStyle}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ids.map((id) => {
            const index = sections.indexOf(id);
            const required = type === 'SERVICE_DESK' && requiredModules.includes(id);
            const shown = index >= 0;
            return (
              <tr key={id} style={settingsRowStyle}>
                <td style={settingsCellStyle}>{sectionLabels[id]}</td>
                <td style={settingsCellStyle}>
                  {required ? 'Always shown' : (
                    <ActionIconButton
                      icon={shown ? ToggleRight : ToggleLeft}
                      onClick={() => onChange(shown ? sections.filter((key) => key !== id) : [...sections, id])}
                      title={shown ? 'Hide ' + sectionLabels[id] : 'Show ' + sectionLabels[id]}
                      ariaLabel={'Show ' + sectionLabels[id]}
                      color={shown ? '#10B981' : '#98A2B3'}
                      size={28}
                      disabled={disabled}
                    />
                  )}
                </td>
                <td style={settingsCellStyle}>
                  {type==='SERVICE_DESK' ? (['table','mine','report'].includes(id)?'Requests':id==='search'?'Both pages':'Raise a request') : shown ? (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <ActionButton icon={ArrowUp} text="Up" enabled={!disabled && index > 0} onClick={() => move(index, -1)} />
                      <ActionButton icon={ArrowDown} text="Down" enabled={!disabled && index < sections.length - 1} onClick={() => move(index, 1)} />
                    </div>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
