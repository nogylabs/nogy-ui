import type { MacroDefinition, MacroProvider } from './macro-definition';
import { builtinMacroProvider } from './builtin-macro-provider';
import { unknownMacroDefinition } from './unknown-macro-definition';

class MacroRegistry {
  private readonly definitions = new Map<string, MacroDefinition>();

  register(definition: MacroDefinition) {
    this.definitions.set(definition.type, definition);
  }

  registerProvider(provider: MacroProvider) {
    for (const definition of provider.getMacros()) {
      this.register(definition);
    }
  }

  resolve(macroType: string): MacroDefinition {
    return this.definitions.get(macroType) ?? unknownMacroDefinition;
  }

  getSlashDefinitions(): MacroDefinition[] {
    return Array.from(this.definitions.values())
      .filter((definition) => definition.includeInSlashMenu !== false)
      .sort((a, b) => a.slashMetadata().order - b.slashMetadata().order);
  }

  clearForTests() {
    this.definitions.clear();
  }
}

export const blockRegistry = new MacroRegistry();

blockRegistry.registerProvider(builtinMacroProvider);
