import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { SeededHourCard } from '@/components/SeededHourCard';
import { getSeededHoursByCategory } from '@/data/seededHours';
import {
  POWER_HOUR_CATEGORIES,
  getPowerHourCategory,
} from '@/lib/powerHourCategories';
import { SITE_NAME, absoluteUrl, serializeJsonLd } from '@/lib/site';

export const dynamicParams = false;

export function generateStaticParams() {
  return POWER_HOUR_CATEGORIES.map((category) => ({ slug: category.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = getPowerHourCategory(slug);
  if (!category) {
    return { title: 'Power Hours' };
  }

  return {
    title: category.title,
    description: category.description,
    alternates: { canonical: `/power-hours/${category.slug}` },
    openGraph: {
      title: `${category.title} · ${SITE_NAME}`,
      description: category.description,
      url: `/power-hours/${category.slug}`,
      images: [{ url: '/og-image.png', width: 1200, height: 630, alt: category.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${category.title} · ${SITE_NAME}`,
      description: category.description,
      images: ['/og-image.png'],
    },
  };
}

export default async function PowerHourCategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const category = getPowerHourCategory(slug);
  if (!category) notFound();

  const hours = getSeededHoursByCategory(category.slug);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: category.title,
    description: category.description,
    url: absoluteUrl(`/power-hours/${category.slug}`),
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: hours.length,
      itemListElement: hours.map((hour, index) => ({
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
        <p className="text-[10px] font-mono text-primary uppercase tracking-[0.3em] mb-3">Category</p>
        <h1 className="text-4xl md:text-6xl font-black italic tracking-tighter leading-none mb-4">{category.title}</h1>
        <p className="text-text-muted font-mono text-sm max-w-3xl leading-relaxed mb-8">{category.intro}</p>

        {hours.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-12">
            {hours.map((hour) => (
              <SeededHourCard key={hour.id} hour={hour} />
            ))}
          </div>
        ) : (
          <p className="text-text-muted font-mono text-sm mb-12">No curated hours are tagged for this category yet.</p>
        )}

        <div className="flex flex-wrap gap-2 mb-6">
          {POWER_HOUR_CATEGORIES.filter((item) => item.slug !== category.slug).map((item) => (
            <Link
              key={item.slug}
              href={`/power-hours/${item.slug}`}
              className="min-h-11 px-3 inline-flex items-center rounded-full border border-surface-light text-[10px] font-mono uppercase tracking-widest hover:border-primary hover:text-primary"
            >
              {item.shortName}
            </Link>
          ))}
        </div>
        <div className="flex flex-wrap gap-4 text-[11px] font-mono uppercase tracking-widest">
          <Link href="/power-hours" className="text-primary hover:underline">All power hours</Link>
          <Link href="/rules" className="text-primary hover:underline">Power hour rules</Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
