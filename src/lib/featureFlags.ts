'use client';

import { useEffect, useState } from 'react';
import {
  fetchAndActivate,
  getBoolean,
  getRemoteConfig,
  getString,
  type RemoteConfig,
} from 'firebase/remote-config';
import { app } from '@/lib/firebase';

export const FEATURE_FLAG_DEFAULTS = {
  enable_ai_builder: false,
  enable_live_rooms: false,
  enable_lyrics_overlay: false,
  enable_public_signup: false,
  enable_community_seeding: true,
} as const;

export type FeatureFlagKey = keyof typeof FEATURE_FLAG_DEFAULTS;
export type FeatureFlagValue = (typeof FEATURE_FLAG_DEFAULTS)[FeatureFlagKey];

let initPromise: Promise<void> | null = null;
let remoteConfigRef: RemoteConfig | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

function readFlag<K extends FeatureFlagKey>(key: K): FeatureFlagValue {
  const fallback = FEATURE_FLAG_DEFAULTS[key];
  if (!remoteConfigRef) return fallback;

  try {
    return getBoolean(remoteConfigRef, key) as FeatureFlagValue;
  } catch {
    return fallback;
  }
}

export async function initFeatureFlags(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const remoteConfig = getRemoteConfig(app);
      remoteConfig.defaultConfig = { ...FEATURE_FLAG_DEFAULTS };
      remoteConfig.settings.minimumFetchIntervalMillis = 60 * 60 * 1000;
      remoteConfigRef = remoteConfig;
      await fetchAndActivate(remoteConfig);
    } catch (error) {
      console.warn('Remote Config unavailable, using local defaults:', error);
      remoteConfigRef = null;
    } finally {
      notifyListeners();
    }
  })();

  return initPromise;
}

export function getFeatureFlag<K extends FeatureFlagKey>(key: K): FeatureFlagValue {
  return readFlag(key);
}

export function getFeatureFlagString(key: string, fallback = ''): string {
  if (!remoteConfigRef) return fallback;
  try {
    return getString(remoteConfigRef, key) || fallback;
  } catch {
    return fallback;
  }
}

export function useFeatureFlag<K extends FeatureFlagKey>(key: K): FeatureFlagValue {
  const [value, setValue] = useState<FeatureFlagValue>(FEATURE_FLAG_DEFAULTS[key]);

  useEffect(() => {
    const update = () => setValue(getFeatureFlag(key));
    listeners.add(update);
    void initFeatureFlags().then(update);
    return () => {
      listeners.delete(update);
    };
  }, [key]);

  return value;
}
