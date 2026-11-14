import type {
  InsertionCatalogEntry,
  MacroDefinition,
  MacroProvider,
} from './macro-definition';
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

  /** NG-772-P1 — single source for slash/toolbar/picker catalogs (P3 consumes). */
  getInsertionCatalog(): InsertionCatalogEntry[] {
    return this.getSlashDefinitions().map((definition) => {
      const slash = definition.slashMetadata();
      return {
        id: definition.type,
        label: definition.displayName(),
        description: definition.description(),
        category: definition.category(),
        keywords: slash.keywords,
        order: slash.order,
        macroType: definition.type,
        supportedPresentations: ['editor', 'markdown'],
        configurationMode: 'panel',
      };
    });
  }

  clearForTests() {
    this.definitions.clear();
  }
}

export const blockRegistry = new MacroRegistry();

blockRegistry.registerProvider(builtinMacroProvider);
