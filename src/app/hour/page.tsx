import type { Metadata } from 'next';
import { Suspense } from 'react';
import { HourClient } from '@/app/hour/HourClient';

export const metadata: Metadata = {
  title: 'Power Hour Tracklist',
  description: 'View a public MyTube61 power hour tracklist, share it, or play it as a guest.',
  alternates: { canonical: '/hour' },
  openGraph: {
    title: 'Power Hour Tracklist · MyTube61',
    description: 'View a public MyTube61 power hour tracklist, share it, or play it as a guest.',
    url: '/hour',
  },
};

export default function HourPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background text-text-main flex items-center justify-center font-mono text-xs uppercase tracking-[0.3em] text-text-muted">
          Loading tracklist...
        </div>
      }
    >
      <HourClient />
    </Suspense>
  );
}
