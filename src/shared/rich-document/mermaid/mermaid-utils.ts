import type mermaid from 'mermaid';

let loadPromise: Promise<typeof mermaid> | null = null;

/** Lazy-load and configure mermaid once (NG-607). */
export function loadMermaid(): Promise<typeof mermaid> {
  if (!loadPromise) {
    loadPromise = import('mermaid').then((mod) => {
      mod.default.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        suppressErrorRendering: true,
        flowchart: { htmlLabels: false },
        sequence: { useMaxWidth: true },
      });
      return mod.default;
    });
  }
  return loadPromise;
}

let renderCounter = 0;

export function nextMermaidRenderId(): string {
  renderCounter += 1;
  return `nogira-mermaid-${renderCounter}-${Date.now().toString(36)}`;
}
