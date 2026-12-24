import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Profile',
  description: 'MyTube61 creator profile.',
  robots: { index: false, follow: false },
};

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return children;
}
