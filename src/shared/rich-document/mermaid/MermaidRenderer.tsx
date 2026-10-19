import { useEffect, useState } from 'react';
import './mermaid.css';
import { loadMermaid, nextMermaidRenderId } from './mermaid-utils';
import { validateMermaidSourceSize } from './mermaid-validation';

type Props = {
  source: string;
  className?: string;
};

/**
 * Client-side Mermaid SVG render (NG-607). Lazy-loads `mermaid` on first mount.
 * On failure, shows source + error — never hides user content.
 */
export default function MermaidRenderer({ source, className }: Props) {
  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const trimmed = source.trim();

    if (!trimmed) {
      setSvg(null);
      setError('Diagram source is empty.');
      return;
    }

    const sizeCheck = validateMermaidSourceSize(trimmed);
    if (!sizeCheck.ok) {
      setSvg(null);
      setError(sizeCheck.message);
      return;
    }

    setError(null);
    setSvg(null);

    void (async () => {
      try {
        const mermaid = await loadMermaid();
        const renderId = nextMermaidRenderId();
        const { svg: rendered } = await mermaid.render(renderId, trimmed);
        if (cancelled) return;
        setSvg(rendered);
        setError(null);
      } catch (e) {
        if (cancelled) return;
        setSvg(null);
        setError(e instanceof Error ? e.message : 'Diagram could not be rendered.');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [source]);

  const rootClass = ['wiki-mermaid-diagram', className].filter(Boolean).join(' ');

  if (error) {
    return (
      <div className={`${rootClass} wiki-mermaid-diagram--error`}>
        <p className="wiki-mermaid-error" role="alert">
          {error}
        </p>
        <pre className="wiki-mermaid-source-fallback">
          <code>{source}</code>
        </pre>
      </div>
    );
  }

  if (!svg) {
    return (
      <div className={rootClass} aria-busy="true">
        <p className="wiki-mermaid-loading">Rendering diagram…</p>
      </div>
    );
  }

  return (
    <div
      className={rootClass}
      dangerouslySetInnerHTML={{ __html: svg }}
      aria-label="Mermaid diagram"
    />
  );
}
