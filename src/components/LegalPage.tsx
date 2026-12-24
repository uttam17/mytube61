import Link from 'next/link';
import { SiteFooter } from '@/components/SiteFooter';

export function LegalPage({
  kicker,
  title,
  children,
}: {
  kicker: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background text-text-main font-sans flex flex-col">
      <header className="h-20 bg-surface-dark border-b border-surface-light flex items-center px-6 md:px-10 sticky top-0 z-40">
        <Link href="/" className="text-primary font-black text-2xl tracking-tighter italic">
          MyTube<span className="text-white">61</span>
        </Link>
        <nav className="ml-auto flex items-center gap-6 text-[11px] font-mono tracking-widest text-text-muted uppercase">
          <Link href="/" className="hover:text-primary transition-colors">Library</Link>
          <Link href="/community" className="hover:text-primary transition-colors">Community</Link>
        </nav>
      </header>
      <main className="flex-1 max-w-3xl mx-auto w-full px-6 py-12">
        <p className="text-[10px] font-mono text-primary uppercase tracking-[0.3em] mb-3">{kicker}</p>
        <h1 className="text-4xl md:text-5xl font-black italic tracking-tighter mb-8">{title}</h1>
        <div className="space-y-6 text-sm leading-relaxed text-text-muted font-sans [&_h2]:text-text-main [&_h2]:font-black [&_h2]:italic [&_h2]:text-xl [&_h2]:mt-10 [&_strong]:text-text-main">
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
