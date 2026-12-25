import Link from 'next/link';
import { AuthMenu } from '@/components/AuthMenu';

export function SiteHeader({
  current,
}: {
  current?: 'library' | 'community' | 'power-hours' | 'rules';
}) {
  const linkClass = (key: typeof current) =>
    current === key
      ? 'text-primary border-b border-primary pb-1'
      : 'hover:text-primary transition-colors';

  return (
    <header className="min-h-16 md:h-20 bg-surface-dark border-b border-surface-light flex items-center px-4 md:px-10 sticky top-0 z-40 pt-[env(safe-area-inset-top)]">
      <Link href="/" className="text-primary font-black text-2xl tracking-tighter italic shrink-0">
        MyTube<span className="text-white">61</span>
      </Link>
      <nav className="hidden lg:flex items-center gap-6 ml-10 text-[11px] font-mono tracking-widest text-text-muted uppercase">
        <Link href="/" className={linkClass('library')}>Library</Link>
        <Link href="/community" className={linkClass('community')}>Community</Link>
        <Link href="/power-hours" className={linkClass('power-hours')}>Power Hours</Link>
        <Link href="/rules" className={linkClass('rules')}>Rules</Link>
      </nav>
      <div className="ml-auto">
        <AuthMenu />
      </div>
    </header>
  );
}
