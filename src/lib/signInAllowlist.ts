const DEFAULT_ALLOWLIST = [
  'uttamkumaran17@gmail.com',
  'reidsanchez96@gmail.com',
];

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function readAllowlistOverride(): string | undefined {
  const value = process.env.NEXT_PUBLIC_SIGNIN_ALLOWLIST;
  return typeof value === 'string' ? value.trim() : undefined;
}

export function isSignInAllowlistEnabled(): boolean {
  const override = readAllowlistOverride();
  if (!override) return true;
  const normalized = override.toLowerCase();
  return normalized !== 'off' && normalized !== 'disabled' && normalized !== '*';
}

export function getSignInAllowlist(): string[] {
  const override = readAllowlistOverride();
  if (!override || !isSignInAllowlistEnabled()) {
    return DEFAULT_ALLOWLIST.map(normalizeEmail);
  }

  return override
    .split(',')
    .map(normalizeEmail)
    .filter(Boolean);
}

export function isEmailAllowedToSignIn(email: string | null | undefined): boolean {
  if (!isSignInAllowlistEnabled()) return true;
  if (!email) return false;
  return getSignInAllowlist().includes(normalizeEmail(email));
}

export const SIGN_IN_INVITE_ONLY_MESSAGE =
  'Sign-in is invite-only while we test. You can still watch public power hours as a guest.';
