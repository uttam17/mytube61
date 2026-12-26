'use client';

import { AuthMenu } from '@/components/AuthMenu';
import { SiteFooter } from '@/components/SiteFooter';
import { useAuthStore } from '@/store/useAuthStore';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Library } from '@/components/Library';
import { db } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { ensureOwnerAccessDoc } from '@/lib/powerhourAccess';

export function HomeClient() {
  const router = useRouter();
  const { user, login } = useAuthStore();

  const handleCreateDraft = async () => {
    if (!user) {
      try {
        await login();
      } catch (error) {
        console.error('Google sign-in failed:', error);
      }
      return;
    }

    try {
      const docRef = await addDoc(collection(db, 'powerhours'), {
        name: 'UNNAMED SESSION',
        status: 'draft',
        isPublic: false,
        userId: user.uid,
        userDisplayName: user.displayName || 'User',
        clips: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await ensureOwnerAccessDoc(docRef.id, {});
      router.push(`/editor?id=${docRef.id}`);
    } catch (error) {
      console.error("Error creating draft:", error);
      alert("Failed to start new session. Please try again.");
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-background text-text-main font-sans">
      <header className="min-h-16 md:h-20 bg-surface-dark border-b border-surface-light flex items-center px-4 md:px-10 shadow-2xl z-40 shrink-0 sticky top-0 pt-[env(safe-area-inset-top)]">
        <div className="flex items-center gap-4 md:gap-6 min-w-0">
          <div className="text-primary font-black text-2xl md:text-4xl tracking-tighter italic cursor-default drop-shadow-[0_0_15px_rgba(255,90,0,0.5)]">
            MyTube<span className="text-white">61</span>
          </div>
          <div className="hidden md:block h-8 w-[1px] bg-surface-light" />
          <p className="hidden md:block text-[10px] font-mono text-text-muted tracking-[0.2em] uppercase">
            The Ultimate PowerHour Platform
          </p>
        </div>
        
        <div className="ml-auto flex items-center gap-2 md:gap-8 shrink-0">
          <nav className="hidden lg:flex items-center gap-8 text-[11px] font-mono tracking-widest text-text-muted uppercase">
            <Link href="/" className="text-primary border-b border-primary pb-1">LIBRARY</Link>
            <button 
              onClick={handleCreateDraft} 
              className={`hover:text-primary transition-colors ${!user ? 'text-primary/70' : ''}`}
            >
              {!user ? 'LOGIN TO CREATE' : 'CREATE NEW'}
            </button>
            <Link href="/community" className="hover:text-primary transition-colors">COMMUNITY</Link>
            <Link href="/power-hours" className="hover:text-primary transition-colors">POWER HOURS</Link>
            <Link href="/rules" className="hover:text-primary transition-colors">RULES</Link>
          </nav>

          <div className="hidden md:block h-8 w-[1px] bg-surface-light mx-2" />
          
          <button 
            onClick={handleCreateDraft}
            className={`hidden sm:flex px-6 py-2 rounded-full font-black text-xs transition-all items-center gap-2 uppercase ${
              !user 
                ? 'bg-surface-light text-text-main hover:bg-surface-light/80 shadow-none' 
                : 'bg-primary text-black hover:bg-primary-hover shadow-[0_0_20px_rgba(255,90,0,0.3)]'
            }`}
            title={!user ? 'Sign in to create your own PowerHour' : 'Start a new PowerHour draft'}
          >
            {!user ? 'LOGIN TO CREATE' : 'CREATE SESSION'}
          </button>

          <AuthMenu />
        </div>
      </header>

      <nav className="lg:hidden flex items-center justify-center gap-6 px-4 py-1 bg-surface-dark border-b border-surface-light text-[10px] font-mono tracking-widest uppercase text-text-muted">
        <Link href="/" className="min-h-11 px-3 inline-flex items-center text-primary">Library</Link>
        <Link href="/community" className="min-h-11 px-3 inline-flex items-center hover:text-primary">Community</Link>
      </nav>

      <main className="flex-1 bg-[radial-gradient(ellipse_at_top,_var(--color-surface)_0%,_var(--color-background)_100%)] p-4 md:p-8 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8 md:mb-12 text-center md:text-left pt-4 md:pt-8">
            <h1 className="text-4xl md:text-7xl font-black italic tracking-tighter mb-4 leading-none">
              CHOOSE YOUR <span className="text-primary underline decoration-primary/30">VIBE.</span>
            </h1>
            <p className="text-text-muted font-mono text-sm max-w-2xl leading-relaxed mx-auto md:mx-0">
              Browse the public catalog or access your private vault. 61 clips, 61 drinks, 1 epic session. 
              Play a public hour as a guest, or open the tracklist to share it.
            </p>
          </div>

          <div className="bg-surface/30 backdrop-blur-md border border-surface-light rounded-2xl overflow-hidden shadow-2xl">
            <Library />
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
