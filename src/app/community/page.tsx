'use client';

import { useEffect, useState } from 'react';
import { db } from '@/lib/firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { Users, User, ArrowRight, Globe, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { AuthMenu } from '@/components/AuthMenu';
import { SafeImage } from '@/components/SafeImage';
import { SiteFooter } from '@/components/SiteFooter';
import { CommunityCatalog } from '@/components/CommunityCatalog';

interface CommunityUser {
  id: string;
  displayName: string;
  photoURL: string;
  isProfilePublic: boolean;
}

export default function CommunityPage() {
  const [users, setUsers] = useState<CommunityUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, 'users'),
      where('isProfilePublic', '==', true)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const usersData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as CommunityUser[];
      setUsers(usersData);
      setLoading(false);
    }, (error) => {
      console.error("Community fetch error:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <div className="min-h-screen bg-background text-text-main font-sans selection:bg-primary selection:text-black flex flex-col">
      {/* Header */}
      <header className="min-h-16 md:h-20 bg-surface-dark border-b border-surface-light flex items-center px-4 md:px-10 shadow-2xl z-40 sticky top-0 pt-[env(safe-area-inset-top)]">
        <div className="flex items-center gap-3 md:gap-6 min-w-0">
          <Link href="/" className="text-primary font-black text-2xl tracking-tighter italic hover:scale-105 transition-transform">
            MyTube<span className="text-white">61</span>
          </Link>
          <div className="hidden sm:block h-8 w-[1px] bg-surface-light" />
          <div className="hidden sm:flex items-center gap-2 text-primary">
            <Users size={18} />
            <span className="text-[10px] font-mono tracking-widest uppercase">COMMUNITY GRID</span>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-3 md:gap-8 shrink-0">
          <nav className="hidden lg:flex items-center gap-8 text-[11px] font-mono tracking-widest text-text-muted uppercase">
            <Link href="/" className="hover:text-primary transition-colors">LIBRARY</Link>
            <Link href="/community" className="text-primary border-b border-primary pb-1">COMMUNITY</Link>
            <Link href="/power-hours" className="hover:text-primary transition-colors">POWER HOURS</Link>
            <Link href="/rules" className="hover:text-primary transition-colors">RULES</Link>
          </nav>
          <AuthMenu />
        </div>
      </header>
      <nav className="lg:hidden flex items-center justify-center gap-6 px-4 py-1 bg-surface-dark border-b border-surface-light text-[10px] font-mono tracking-widest uppercase text-text-muted">
        <Link href="/" className="min-h-11 px-3 inline-flex items-center hover:text-primary">Library</Link>
        <Link href="/community" className="min-h-11 px-3 inline-flex items-center text-primary">Community</Link>
        <Link href="/power-hours" className="min-h-11 px-3 inline-flex items-center hover:text-primary">Hours</Link>
        <Link href="/rules" className="min-h-11 px-3 inline-flex items-center hover:text-primary">Rules</Link>
      </nav>

      <main className="max-w-7xl mx-auto w-full p-4 md:p-12 pb-[max(2rem,env(safe-area-inset-bottom))]">
        <div className="mb-10 md:mb-16">
          <h1 className="text-4xl md:text-8xl font-black italic tracking-tighter mb-6 leading-none">
            THE <span className="text-primary underline decoration-primary/20">VETERANS.</span>
          </h1>
          <p className="text-text-muted font-mono text-sm max-w-2xl leading-relaxed uppercase tracking-tight">
            Connect with creators across the globe. Explore public sessions, find inspiration, and see who is pushing the limits of the 61-clip challenge.
          </p>
        </div>

        <CommunityCatalog />

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="w-12 h-12 border-2 border-primary/20 border-t-primary rounded-full animate-spin mb-4" />
            <div className="text-[10px] font-mono text-text-muted uppercase tracking-[0.3em] animate-pulse">SCANNING GRID...</div>
          </div>
        ) : users.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {users.map((user) => (
              <Link
                key={user.id}
                href={`/profile?id=${user.id}`}
                className="group relative bg-surface border border-surface-light rounded-2xl p-6 hover:border-primary transition-all hover:shadow-[0_0_40px_rgba(255,90,0,0.1)] overflow-hidden"
              >
                <div className="flex items-center gap-4 mb-6">
                  <div className="w-16 h-16 rounded-xl overflow-hidden border border-surface-light shadow-lg">
                    {user.photoURL ? (
                      <div className="relative w-full h-full">
                        <SafeImage
                          src={user.photoURL}
                          alt={user.displayName}
                          className="object-cover"
                          sizes="64px"
                          fallback={
                            <div className="w-full h-full flex items-center justify-center bg-surface-dark text-text-muted">
                              <User size={32} strokeWidth={1} />
                            </div>
                          }
                        />
                      </div>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-surface-dark text-text-muted">
                        <User size={32} strokeWidth={1} />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-black italic text-xl uppercase tracking-tight truncate group-hover:text-primary transition-colors">
                      {user.displayName || 'ANONYMOUS'}
                    </h3>
                    <div className="flex items-center gap-1 text-[8px] font-mono text-text-muted uppercase tracking-widest">
                      <ShieldCheck size={10} className="text-primary" />
                      VERIFIED CREATOR
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-surface-light/30">
                  <div className="flex items-center gap-2 text-primary">
                    <Globe size={12} />
                    <span className="text-[8px] font-mono uppercase tracking-[0.2em]">VIEW PROFILE</span>
                  </div>
                  <ArrowRight size={14} className="text-text-muted group-hover:text-primary group-hover:translate-x-1 transition-all" />
                </div>

                {/* Decorative Elements */}
                <div className="absolute -top-10 -right-10 w-32 h-32 bg-primary/5 rounded-full blur-3xl opacity-0 group-hover:opacity-100 transition-opacity" />
              </Link>
            ))}
          </div>
        ) : (
          <div className="py-32 text-center bg-surface-dark/20 rounded-[3rem] border-2 border-dashed border-surface-light">
            <Users size={64} className="mx-auto text-surface-light mb-6 opacity-20" />
            <h2 className="text-3xl font-black italic mb-2">GHOST TOWN</h2>
            <p className="text-[10px] font-mono text-text-muted uppercase tracking-[0.4em]">No users have opted into the community grid yet.</p>
          </div>
        )}

        {/* Community Stats Footer */}
        <div className="mt-16 md:mt-24 p-5 md:p-8 bg-surface-dark/50 border border-surface-light rounded-3xl flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="flex gap-8 md:gap-12">
            <div className="text-center md:text-left">
              <div className="text-4xl font-black italic text-primary leading-none">{users.length}</div>
              <div className="text-[10px] font-mono text-text-muted uppercase tracking-widest mt-2">PUBLIC CREATORS</div>
            </div>
            <div className="text-center md:text-left">
              <div className="text-4xl font-black italic text-text-main leading-none">61</div>
              <div className="text-[10px] font-mono text-text-muted uppercase tracking-widest mt-2">CLIPS PER CHALLENGE</div>
            </div>
          </div>
          <div className="text-center md:text-right">
            <p className="text-[10px] font-mono text-text-muted uppercase tracking-tight max-w-xs leading-relaxed italic">
              The community grid only shows creators who have enabled &quot;Public Profile&quot; in their settings.
            </p>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
