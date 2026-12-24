import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/site';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const lastModified = new Date();

  return [
    { url: siteUrl, lastModified, changeFrequency: 'daily', priority: 1 },
    { url: `${siteUrl}/community`, lastModified, changeFrequency: 'daily', priority: 0.8 },
    { url: `${siteUrl}/hour`, lastModified, changeFrequency: 'daily', priority: 0.8 },
    { url: `${siteUrl}/terms`, lastModified, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${siteUrl}/privacy`, lastModified, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${siteUrl}/responsible-drinking`, lastModified, changeFrequency: 'yearly', priority: 0.4 },
  ];
}
