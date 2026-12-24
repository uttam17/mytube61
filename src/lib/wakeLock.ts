type ScreenWakeLockSentinel = {
  released: boolean;
  release: () => Promise<void>;
};

type WakeLockNavigator = Navigator & {
  wakeLock?: {
    request: (type: 'screen') => Promise<ScreenWakeLockSentinel>;
  };
};

let sentinel: ScreenWakeLockSentinel | null = null;

export async function requestScreenWakeLock(): Promise<void> {
  if (typeof navigator === 'undefined') return;
  const wakeLock = (navigator as WakeLockNavigator).wakeLock;
  if (!wakeLock?.request) return;
  if (sentinel && !sentinel.released) return;

  try {
    sentinel = await wakeLock.request('screen');
  } catch {
    sentinel = null;
  }
}

export async function releaseScreenWakeLock(): Promise<void> {
  const current = sentinel;
  sentinel = null;
  if (!current || current.released) return;
  try {
    await current.release();
  } catch {
    // Ignore release failures on unsupported or already-released locks.
  }
}
