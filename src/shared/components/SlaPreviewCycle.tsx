import { useEffect, useState } from 'react';
import SlaIndicator from './SlaIndicator';
import { sampleSlaPreviewClock, SLA_PREVIEW_TONES, type SlaPreviewTone } from '../lib/slaPreviewClocks';

export default function SlaPreviewCycle() {
  const [index, setIndex] = useState(0);
  const tone: SlaPreviewTone = SLA_PREVIEW_TONES[index];
  const [clock, setClock] = useState(() => sampleSlaPreviewClock(tone));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % SLA_PREVIEW_TONES.length);
    }, 3000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setClock(sampleSlaPreviewClock(SLA_PREVIEW_TONES[index]));
  }, [index]);

  return <SlaIndicator clock={clock} />;
}
