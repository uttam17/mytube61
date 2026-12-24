'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { initAnalytics, logPageView } from '@/lib/analytics';
import { initFeatureFlags } from '@/lib/featureFlags';

export function AnalyticsProvider() {
  const pathname = usePathname();

  useEffect(() => {
    void initAnalytics();
    void initFeatureFlags();
  }, []);

  useEffect(() => {
    const search = typeof window !== 'undefined' ? window.location.search : '';
    void logPageView(`${pathname}${search}`);
  }, [pathname]);

  return null;
}
