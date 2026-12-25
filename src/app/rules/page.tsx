import type { Metadata } from 'next';
import Link from 'next/link';
import { DrinkCalculator } from '@/components/DrinkCalculator';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { getFeaturedSeededHour, SEEDED_HOURS } from '@/data/seededHours';
import { SITE_NAME, absoluteUrl, serializeJsonLd } from '@/lib/site';

const title = 'Power Hour Rules';
const description =
  'Power hour rules, how to play a power hour drinking game, MyTube61 61-minute rules, Century Club, and a drink calculator.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/rules' },
  openGraph: {
    title: `${title} · ${SITE_NAME}`,
    description,
    url: '/rules',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'MyTube61 power hour rules' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${title} · ${SITE_NAME}`,
    description,
    images: ['/og-image.png'],
  },
};

const faqs = [
  {
    question: 'What are the basic power hour rules?',
    answer:
      'Play one short clip every minute. In the classic drinking version, players take a sip when each new clip starts. On MyTube61 the clips are YouTube videos and the bonus 61st clip is part of the format.',
  },
  {
    question: 'How long is a power hour?',
    answer:
      'A standard power hour is 60 minutes. MyTube61 uses 61 clips. Century Club is a 100-minute variant.',
  },
  {
    question: 'Do I have to drink to play?',
    answer:
      'No. Every public and curated hour can be watched as a music session. If you drink, follow local legal drinking age rules and read the responsible drinking page.',
  },
  {
    question: 'Can guests play without an account?',
    answer:
      'Yes. Open a curated hour and tap Play. Guest watch mode does not require sign-in.',
  },
];

export default function RulesPage() {
  const featured = SEEDED_HOURS.length ? getFeaturedSeededHour() : null;
  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
  const pageLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: title,
    description,
    url: absoluteUrl('/rules'),
  };

  return (
    <div className="min-h-screen bg-background text-text-main font-sans flex flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(pageLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqLd) }} />
      <SiteHeader current="rules" />
      <main className="flex-1 max-w-4xl mx-auto w-full min-w-0 px-4 md:px-8 py-10">
        <p className="text-[10px] font-mono text-primary uppercase tracking-[0.3em] mb-3">How to play</p>
        <h1 className="text-4xl md:text-6xl font-black italic tracking-tighter leading-none mb-4">
          POWER HOUR <span className="text-primary">RULES.</span>
        </h1>
        <p className="text-text-muted leading-relaxed mb-8">
          A power hour is a timed playlist: one clip, one minute, repeated until the hour is done.
          People search for power hour rules, how to play power hour, and power hour drinking game rules
          because the format is simple and easy to get wrong. Here is the clean version, plus MyTube61
          and Century Club variants.
        </p>

        <section className="space-y-4 mb-10">
          <h2 className="text-2xl font-black italic">Standard rules</h2>
          <ol className="list-decimal pl-5 space-y-2 text-sm text-text-muted leading-relaxed">
            <li>Queue one video clip per minute.</li>
            <li>Start the first clip at the top of a minute.</li>
            <li>When the next clip starts, the round advances. In a drinking game, that is usually one sip.</li>
            <li>Keep going until every clip has played. Do not skip ahead unless the host agrees.</li>
            <li>Water, snacks, and sitting out a round are always allowed.</li>
          </ol>
        </section>

        <section className="grid md:grid-cols-3 gap-4 mb-10">
          <article className="bg-surface border border-surface-light rounded-2xl p-4">
            <h2 className="font-black italic text-xl mb-2">Standard 60</h2>
            <p className="text-sm text-text-muted leading-relaxed">60 clips, 60 minutes, one clip per minute. The classic power hour.</p>
          </article>
          <article className="bg-surface border border-primary/40 rounded-2xl p-4">
            <h2 className="font-black italic text-xl mb-2">MyTube61</h2>
            <p className="text-sm text-text-muted leading-relaxed">61 clips, 61 minutes. The extra clip is the house bonus round.</p>
          </article>
          <article className="bg-surface border border-surface-light rounded-2xl p-4">
            <h2 className="font-black italic text-xl mb-2">Century Club</h2>
            <p className="text-sm text-text-muted leading-relaxed">100 minutes. A longer endurance variant. Pace it, and never treat it as a dare.</p>
          </article>
        </section>

        <div className="mb-10">
          <DrinkCalculator />
        </div>

        <section className="mb-10">
          <h2 className="text-2xl font-black italic mb-3">Play a curated hour</h2>
          <p className="text-sm text-text-muted mb-4">
            Jump straight into a verified catalog hour, or browse every decade and genre.
          </p>
          <div className="flex flex-wrap gap-3">
            {featured && (
              <Link
                href={`/editor?id=${featured.id}&play=1`}
                className="min-h-11 inline-flex items-center px-5 rounded-full bg-primary text-black font-black text-xs uppercase tracking-widest"
              >
                Play {featured.name}
              </Link>
            )}
            <Link
              href="/power-hours"
              className="min-h-11 inline-flex items-center px-5 rounded-full border border-surface-light font-black text-xs uppercase tracking-widest hover:border-primary hover:text-primary"
            >
              Browse power hours
            </Link>
            <Link
              href="/responsible-drinking"
              className="min-h-11 inline-flex items-center px-5 rounded-full border border-surface-light font-black text-xs uppercase tracking-widest hover:border-primary hover:text-primary"
            >
              Responsible drinking
            </Link>
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-black italic mb-4">FAQ</h2>
          <div className="space-y-4">
            {faqs.map((faq) => (
              <article key={faq.question} className="border border-surface-light rounded-2xl p-4">
                <h3 className="font-bold mb-2">{faq.question}</h3>
                <p className="text-sm text-text-muted leading-relaxed">{faq.answer}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
