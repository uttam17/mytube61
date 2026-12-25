import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="py-8 pb-[max(2rem,env(safe-area-inset-bottom))] border-t border-surface-light bg-surface-dark px-4 md:px-10 flex flex-col md:flex-row justify-between items-center gap-4">
      <div className="text-[10px] font-mono text-text-muted tracking-wide">
        © 2026 MYTUBE61 · 21+ OR LOCAL LEGAL DRINKING AGE
      </div>
      <nav className="flex flex-wrap justify-center gap-6 text-[10px] font-mono text-text-muted uppercase tracking-widest">
        <Link href="/power-hours" className="hover:text-primary transition-colors">
          Power Hours
        </Link>
        <Link href="/rules" className="hover:text-primary transition-colors">
          Rules
        </Link>
        <Link href="/terms" className="hover:text-primary transition-colors">
          Terms
        </Link>
        <Link href="/privacy" className="hover:text-primary transition-colors">
          Privacy
        </Link>
        <Link href="/responsible-drinking" className="hover:text-primary transition-colors">
          Responsible Drinking
        </Link>
      </nav>
    </footer>
  );
}
