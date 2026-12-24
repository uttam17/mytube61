import type { Metadata } from 'next';
import { HomeClient } from '@/app/HomeClient';
import { SITE_DESCRIPTION, SITE_NAME, getSiteUrl, serializeJsonLd } from '@/lib/site';

export const metadata: Metadata = {
  description: SITE_DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: {
    title: `${SITE_NAME} · YouTube Power Hours`,
    description: SITE_DESCRIPTION,
    url: '/',
    images: ['/og-image.png'],
  },
};

export default function Home() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    url: getSiteUrl(),
    description: SITE_DESCRIPTION,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${getSiteUrl()}/hour?id={hourId}`,
      'query-input': 'required name=hourId',
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <HomeClient />
    </>
  );
}
