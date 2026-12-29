export type HintChoice = { value: string; label: string };

const SUPPORTED_HINTS: Record<string, HintChoice[]> = {
  SLA: [{ value: 'INPUT', label: 'Calculated service level' }],
  TEXT: [{ value: 'INPUT', label: 'Text Input' }],
  TEXTAREA: [{ value: 'TEXTAREA', label: 'Plain Textarea' }],
  MARKDOWN: [{ value: 'MARKDOWN', label: 'Markdown Editor' }],
  NUMBER: [{ value: 'INPUT', label: 'Number Input' }],
  TOGGLE: [{ value: 'CHECKBOX', label: 'Checkbox' }],
  DATE: [{ value: 'DATE_PICKER', label: 'Date Picker' }],
  DATETIME: [{ value: 'DATETIME_PICKER', label: 'Date Time Picker' }],
  SINGLE_SELECT: [
    { value: 'DROPDOWN', label: 'Dropdown' },
    { value: 'COLOR_DROPDOWN', label: 'Colored dropdown' },
  ],
  MULTI_SELECT: [
    { value: 'DROPDOWN', label: 'Multi Dropdown' },
    { value: 'TAGS', label: 'Tag Selector' },
  ],
  USER_SINGLE: [{ value: 'USER_PICKER', label: 'User Picker' }],
  USER_MULTI: [{ value: 'USER_PICKER', label: 'Multi User Picker' }],
  URL: [{ value: 'INPUT', label: 'URL Input' }],
};

const HINT_LABELS: Record<string, string> = {
  INPUT: 'Text Input',
  EMAIL: 'Email Input',
  PHONE: 'Phone Input',
  TEXTAREA: 'Plain Textarea',
  CODE: 'Code Editor',
  MARKDOWN: 'Markdown Editor',
  RICH_TEXT: 'Rich Text Editor',
  SLIDER: 'Slider',
  STEPPER: 'Stepper (+/-)',
  CHECKBOX: 'Checkbox',
  TOGGLE: 'Toggle Switch',
  YES_NO_BUTTONS: 'Yes/No Buttons',
  DATE_PICKER: 'Date Picker',
  CALENDAR: 'Calendar View',
  DATETIME_PICKER: 'Date Time Picker',
  DROPDOWN: 'Dropdown',
  RADIO: 'Radio Buttons',
  BUTTON_GROUP: 'Button Group',
  COLOR_DROPDOWN: 'Colored dropdown',
  CHECKBOXES: 'Checkboxes',
  TAGS: 'Tag Selector',
  USER_PICKER: 'User Picker',
  LINK_PREVIEW: 'Link with Preview',
};

export const SAMPLE_SELECT_OPTIONS = [
  { id: 'sample-option-one', label: 'Option one', color: '#026AA2' },
  { id: 'sample-option-two', label: 'Option two', color: '#067647' },
];

export const SAMPLE_PREVIEW_USERS = [
  { id: 'sample-user-one', email: 'alex@example.test', fullName: 'Alex Sample' },
  { id: 'sample-user-two', email: 'sam@example.test', fullName: 'Sam Sample' },
];

export function supportedHintsForType(type: string): HintChoice[] {
  return SUPPORTED_HINTS[type] || [{ value: 'INPUT', label: 'Input' }];
}

export function isSupportedHint(type: string, hint: string): boolean {
  return supportedHintsForType(type).some((item) => item.value === hint);
}

export function hintChoicesForField(type: string, currentHint: string, isEdit: boolean): HintChoice[] {
  const supported = supportedHintsForType(type);
  if (isEdit && currentHint && !isSupportedHint(type, currentHint)) {
    return [{ value: currentHint, label: `Legacy: ${HINT_LABELS[currentHint] || currentHint}` }, ...supported];
  }
  return supported;
}

export function presentationCaption(type: string, hint: string): string {
  if (!isSupportedHint(type, hint) && hint) {
    return `This saved hint is kept as a legacy choice. Users currently see the supported fallback for ${type.replace(/_/g, ' ').toLowerCase()}.`;
  }
  switch (type) {
    case 'SINGLE_SELECT':
      return hint === 'COLOR_DROPDOWN'
        ? 'Users pick one coloured option from a dropdown.'
        : 'Users search and pick one option from a dropdown.';
    case 'MULTI_SELECT':
      return hint === 'TAGS'
        ? 'Users pick one or more options. Selected values appear as chips.'
        : 'Users pick one or more options from a dropdown.';
    case 'USER_SINGLE':
      return 'Users pick one person.';
    case 'USER_MULTI':
      return 'Users pick one or more people.';
    case 'TOGGLE':
      return 'Users turn this field on or off.';
    case 'SLA':
      return 'This calculated value is read-only. The preview cycles On track, Met, Paused, Stopped, At risk and Breached.';
    case 'URL':
      return 'Users enter a web address. Activity details show a link that opens in a new tab.';
    case 'MARKDOWN':
      return 'Users enter markdown text.';
    default:
      return 'Users edit this field with the matching input.';
  }
}

export function usesSampleSelectOptions(type: string): boolean {
  return type === 'SINGLE_SELECT' || type === 'MULTI_SELECT';
}
