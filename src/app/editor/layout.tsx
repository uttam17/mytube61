import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Editor',
  description: 'Play or edit a MyTube61 power hour.',
  robots: { index: false, follow: false },
};

export default function EditorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
