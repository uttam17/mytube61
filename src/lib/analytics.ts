import { app, firebaseConfig } from '@/lib/firebase';

export type AnalyticsEventName =
  | 'page_view'
  | 'power_hour_open'
  | 'power_hour_play_start'
  | 'power_hour_clip_advance'
  | 'power_hour_complete'
  | 'power_hour_share'
  | 'sign_in_success'
  | 'editor_save';

type AnalyticsParams = Record<string, string | number | boolean | undefined>;

let analyticsPromise: Promise<import('firebase/analytics').Analytics | null> | null = null;

function hasMeasurementId(): boolean {
  return Boolean(firebaseConfig.measurementId);
}

async function getAnalyticsIfAvailable(): Promise<import('firebase/analytics').Analytics | null> {
  if (typeof window === 'undefined' || !hasMeasurementId()) {
    return null;
  }

  if (!analyticsPromise) {
    analyticsPromise = (async () => {
      try {
        const { getAnalytics, isSupported } = await import('firebase/analytics');
        if (!(await isSupported())) return null;
        return getAnalytics(app);
      } catch (error) {
        console.warn('Firebase Analytics is unavailable:', error);
        return null;
      }
    })();
  }

  return analyticsPromise;
}

export async function initAnalytics(): Promise<void> {
  await getAnalyticsIfAvailable();
}

export async function logAnalyticsEvent(
  name: AnalyticsEventName,
  params?: AnalyticsParams,
): Promise<void> {
  const analytics = await getAnalyticsIfAvailable();
  if (!analytics) return;

  try {
    const { logEvent } = await import('firebase/analytics');
    if (name === 'page_view') {
      logEvent(analytics, 'page_view', params);
    } else {
      logEvent(analytics, name, params);
    }
  } catch (error) {
    console.warn(`Failed to log analytics event ${name}:`, error);
  }
}

export async function logPageView(path: string, title?: string): Promise<void> {
  await logAnalyticsEvent('page_view', {
    page_path: path,
    page_title: title || (typeof document !== 'undefined' ? document.title : undefined),
    page_location: typeof window !== 'undefined' ? window.location.href : undefined,
  });
}
