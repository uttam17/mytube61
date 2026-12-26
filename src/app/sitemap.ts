import type { MetadataRoute } from 'next';
import { POWER_HOUR_CATEGORIES } from '@/lib/powerHourCategories';
import { getSiteUrl } from '@/lib/site';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const lastModified = new Date();

  return [
    { url: siteUrl, lastModified, changeFrequency: 'daily', priority: 1 },
    { url: `${siteUrl}/community`, lastModified, changeFrequency: 'daily', priority: 0.8 },
    { url: `${siteUrl}/hour`, lastModified, changeFrequency: 'daily', priority: 0.8 },
    { url: `${siteUrl}/power-hours`, lastModified, changeFrequency: 'weekly', priority: 0.9 },
    ...POWER_HOUR_CATEGORIES.map((category) => ({
      url: `${siteUrl}/power-hours/${category.slug}`,
      lastModified,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    { url: `${siteUrl}/rules`, lastModified, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${siteUrl}/terms`, lastModified, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${siteUrl}/privacy`, lastModified, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${siteUrl}/responsible-drinking`, lastModified, changeFrequency: 'yearly', priority: 0.4 },
  ];
}
