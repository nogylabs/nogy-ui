/** Parses API/registry id e.g. `welcome-v1` → `{ wizardKey: 'welcome', wizardVersion: 1 }`. */
export function parseWizardRegistryId(registryId: string): { wizardKey: string; wizardVersion: number } {
  const match = registryId.match(/^(.+)-v(\d+)$/);
  if (!match) {
    throw new Error(`Invalid wizard registry id: ${registryId}`);
  }
  return { wizardKey: match[1], wizardVersion: Number.parseInt(match[2], 10) };
}

export const WELCOME_WIZARD_REGISTRY_ID = 'welcome-v1';
