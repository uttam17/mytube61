import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Community',
  description: 'Meet public MyTube61 creators and browse the community grid.',
  alternates: { canonical: '/community' },
  openGraph: {
    title: 'Community · MyTube61',
    description: 'Meet public MyTube61 creators and browse the community grid.',
    url: '/community',
  },
};

export default function CommunityLayout({ children }: { children: React.ReactNode }) {
  return children;
}
