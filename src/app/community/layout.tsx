import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Community',
  description: 'Meet public MyTube61 creators and browse the community grid.',
  alternates: { canonical: '/community' },
  openGraph: {
    title: 'Community · MyTube61',
    description: 'Meet public MyTube61 creators and browse the community grid.',
    url: '/community',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'MyTube61 · 60-Second YouTube Power Hours',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Community · MyTube61',
    description: 'Meet public MyTube61 creators and browse the community grid.',
    images: ['/og-image.png'],
  },
};

export default function CommunityLayout({ children }: { children: React.ReactNode }) {
  return children;
}
