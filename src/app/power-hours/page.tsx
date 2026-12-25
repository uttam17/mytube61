import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { SeededHourCard } from '@/components/SeededHourCard';
import { SEEDED_HOURS } from '@/data/seededHours';
import { POWER_HOUR_CATEGORIES } from '@/lib/powerHourCategories';
import { SITE_NAME, absoluteUrl, serializeJsonLd } from '@/lib/site';

const title = 'Power Hours by Decade and Genre';
const description =
  'Browse curated MyTube61 power hours by decade and genre: 90s, 2000s, 2010s, 80s, hip-hop, pop, rock, country, EDM, and party classics.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/power-hours' },
  openGraph: {
    title: `${title} · ${SITE_NAME}`,
    description,
    url: '/power-hours',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'MyTube61 power hours' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${title} · ${SITE_NAME}`,
    description,
    images: ['/og-image.png'],
  },
};

export default function PowerHoursIndexPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: title,
    description,
    url: absoluteUrl('/power-hours'),
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: SEEDED_HOURS.length,
      itemListElement: SEEDED_HOURS.map((hour, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: absoluteUrl(`/hour?id=${hour.id}`),
        name: hour.name,
      })),
    },
  };

  return (
    <div className="min-h-screen bg-background text-text-main font-sans flex flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <SiteHeader current="power-hours" />
      <main className="flex-1 max-w-7xl mx-auto w-full min-w-0 px-4 md:px-8 py-10">
        <p className="text-[10px] font-mono text-primary uppercase tracking-[0.3em] mb-3">Curated catalog</p>
        <h1 className="text-4xl md:text-6xl font-black italic tracking-tighter leading-none mb-4">
          POWER HOURS BY <span className="text-primary">VIBE.</span>
        </h1>
        <p className="text-text-muted font-mono text-sm max-w-3xl leading-relaxed mb-8">
          Thirty-plus verified YouTube power hours spanning decades, genres, and party themes.
          Open a tracklist, play as a guest, or jump into a category page. New to the format? Read the{' '}
          <Link href="/rules" className="text-primary hover:underline">power hour rules</Link>.
        </p>

        <div className="flex flex-wrap gap-2 mb-10">
          {POWER_HOUR_CATEGORIES.map((category) => (
            <Link
              key={category.slug}
              href={`/power-hours/${category.slug}`}
              className="min-h-11 px-3 inline-flex items-center rounded-full border border-surface-light text-[10px] font-mono uppercase tracking-widest hover:border-primary hover:text-primary"
            >
              {category.shortName}
            </Link>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {SEEDED_HOURS.map((hour) => (
            <SeededHourCard key={hour.id} hour={hour} />
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
