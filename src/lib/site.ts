export const DEFAULT_SITE_URL = 'https://mytube-61-pro.web.app';

export const SITE_NAME = 'MyTube61';

export const SITE_DESCRIPTION =
  'Build, share, and play 61-clip YouTube power hours. Browse the public catalog, open a tracklist, and watch as a guest.';

export function getSiteUrl(): string {
  const value = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  return (value || DEFAULT_SITE_URL).replace(/\/$/, '');
}

export function absoluteUrl(path = '/'): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${getSiteUrl()}${normalized === '/' ? '' : normalized}`;
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
