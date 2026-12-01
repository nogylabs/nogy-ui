import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { trackGa4PageView } from '../../shared/lib/ga4';

/** Optional GA4 SPA pageviews when REACT_APP_GA_MEASUREMENT_ID is set at runtime. */
export default function GaAnalyticsListener() {
  const location = useLocation();

  useEffect(() => {
    trackGa4PageView(location.pathname, location.search);
  }, [location.pathname, location.search]);

  return null;
}
