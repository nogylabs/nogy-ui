/** Max length for activity flow display names in the editor toolbar. */
export const FLOW_DISPLAY_NAME_MAX_LENGTH = 100;

/**
 * Inline validation while typing in FlowToolbar.
 * Must allow clone suffix from `buildSettingsCopyName`: `(copy YYYY-MM-DD HHmm)`.
 */
export const FLOW_DISPLAY_NAME_PATTERN = /^[a-zA-Z0-9\s\-_():.]*$/;

export function isValidFlowDisplayNameInput(value: string): boolean {
  return FLOW_DISPLAY_NAME_PATTERN.test(value) && value.length <= FLOW_DISPLAY_NAME_MAX_LENGTH;
}
