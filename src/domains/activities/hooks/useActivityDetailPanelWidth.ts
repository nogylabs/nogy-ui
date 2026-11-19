import { useCallback, useEffect, useState } from 'react';
import { loadUiPreferences, saveUiPreferences } from '../../../shared/lib/uiPreferences';
import {
  clampActivityDetailPanelWidth,
  defaultActivityDetailPanelWidthPx,
  parseActivityDetailPanelWidth,
} from '../lib/activity-detail-panel-width';

/** Live + persisted width for the shared activity detail split (NGDEV-403-P1). */
export function useActivityDetailPanelWidth() {
  const [widthPx, setWidthPx] = useState(() => {
    const prefs = loadUiPreferences();
    const stored = parseActivityDetailPanelWidth(prefs.activityDetail?.panelWidthPx);
    return stored ?? defaultActivityDetailPanelWidthPx();
  });

  useEffect(() => {
    const onResize = () => {
      setWidthPx((prev) => clampActivityDetailPanelWidth(prev));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const onWidthChange = useCallback((px: number) => {
    setWidthPx(clampActivityDetailPanelWidth(px));
  }, []);

  const onWidthCommit = useCallback((px: number) => {
    const next = clampActivityDetailPanelWidth(px);
    setWidthPx(next);
    const prefs = loadUiPreferences();
    saveUiPreferences({
      ...prefs,
      activityDetail: { version: 1, panelWidthPx: next },
    });
  }, []);

  return { widthPx, onWidthChange, onWidthCommit };
}
