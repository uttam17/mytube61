'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { doc, getDoc } from 'firebase/firestore';
import { Play, Share2 } from 'lucide-react';
import { AuthMenu } from '@/components/AuthMenu';
import { SafeImage } from '@/components/SafeImage';
import { SiteFooter } from '@/components/SiteFooter';
import { db } from '@/lib/firebase';
import { getCatalogImageUrl } from '@/lib/catalogImage';
import { normalizeClips } from '@/lib/clips';
import { extractYouTubeVideoId, formatTime } from '@/lib/utils';
import { logAnalyticsEvent } from '@/lib/analytics';
import { serializeJsonLd } from '@/lib/site';
import type { Clip } from '@/store/usePowerHourStore';

interface PublicHour {
  id: string;
  name: string;
  userDisplayName: string;
  thumbnailUrl?: string;
  clips: Clip[];
  isPublic: boolean;
}

export function HourClient() {
  const searchParams = useSearchParams();
  const hourId = searchParams.get('id');
  const [hour, setHour] = useState<PublicHour | null>(null);
  const [loading, setLoading] = useState(Boolean(hourId));
  const [error, setError] = useState<string | null>(hourId ? null : 'Choose a public power hour from the catalog.');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!hourId) return;

    let cancelled = false;

    const loadHour = async () => {
      setLoading(true);
      try {
        const snap = await getDoc(doc(db, 'powerhours', hourId));
        if (cancelled) return;
        if (!snap.exists()) {
          setError('This power hour could not be found.');
          setHour(null);
          return;
        }
        const data = snap.data();
        if (!data.isPublic) {
          setError('This power hour is private.');
          setHour(null);
          return;
        }
        const nextHour: PublicHour = {
          id: snap.id,
          name: typeof data.name === 'string' ? data.name : 'Untitled Power Hour',
          userDisplayName: typeof data.userDisplayName === 'string' ? data.userDisplayName : 'Anonymous',
          thumbnailUrl: typeof data.thumbnailUrl === 'string' ? data.thumbnailUrl : undefined,
          clips: normalizeClips(data.clips).filter((clip) => clip.url),
          isPublic: true,
        };
        setHour(nextHour);
        setError(null);
        void logAnalyticsEvent('power_hour_open', { hour_id: nextHour.id, source: 'hour_page' });
      } catch (loadError) {
        console.error('Failed to load power hour:', loadError);
        if (!cancelled) {
          setError('This power hour is unavailable.');
          setHour(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadHour();
    return () => {
      cancelled = true;
    };
  }, [hourId]);

  const coverUrl = hour ? getCatalogImageUrl(hour.thumbnailUrl, hour.clips) : null;
  const playHref = hourId ? `/editor?id=${hourId}&play=1` : '/';

  const jsonLd = useMemo(() => {
    if (!hour) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'MusicPlaylist',
      name: hour.name,
      numTracks: hour.clips.length,
      creator: {
        '@type': 'Person',
        name: hour.userDisplayName,
      },
      image: coverUrl || undefined,
      track: hour.clips.map((clip) => ({
        '@type': 'MusicRecording',
        name: clip.videoId || extractYouTubeVideoId(clip.url) || `Slot ${clip.slot}`,
        url: clip.url,
        position: clip.slot,
      })),
    };
  }, [coverUrl, hour]);

  const handleShare = async () => {
    if (!hourId) return;
    const url = `${window.location.origin}/hour?id=${hourId}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: hour?.name || 'MyTube61 Power Hour', url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
      void logAnalyticsEvent('power_hour_share', { hour_id: hourId, source: 'hour_page' });
    } catch (shareError) {
      console.error('Share failed:', shareError);
    }
  };

  return (
    <div className="min-h-screen bg-background text-text-main font-sans flex flex-col">
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
      )}
      <header className="h-20 bg-surface-dark border-b border-surface-light flex items-center px-6 md:px-10 sticky top-0 z-40">
        <Link href="/" className="text-primary font-black text-2xl tracking-tighter italic">
          MyTube<span className="text-white">61</span>
        </Link>
        <nav className="hidden md:flex items-center gap-8 ml-10 text-[11px] font-mono tracking-widest text-text-muted uppercase">
          <Link href="/" className="hover:text-primary transition-colors">Library</Link>
          <Link href="/community" className="hover:text-primary transition-colors">Community</Link>
        </nav>
        <div className="ml-auto">
          <AuthMenu />
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-10">
        {loading ? (
          <div className="py-24 text-center text-[10px] font-mono uppercase tracking-[0.3em] text-text-muted">
            Loading tracklist...
          </div>
        ) : error || !hour ? (
          <div className="py-24 text-center">
            <h1 className="text-4xl font-black italic mb-4">POWER HOUR</h1>
            <p className="text-text-muted font-mono text-sm mb-8">{error}</p>
            <Link href="/" className="text-primary font-mono text-xs uppercase tracking-widest">Browse the catalog</Link>
          </div>
        ) : (
          <>
            <div className="grid md:grid-cols-[280px_1fr] gap-8 mb-10">
              <div className="relative aspect-video md:aspect-square rounded-2xl overflow-hidden border border-surface-light bg-black">
                {coverUrl ? (
                  <SafeImage src={coverUrl} alt={hour.name} priority sizes="280px" className="object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-text-muted font-mono text-xs">NO COVER</div>
                )}
              </div>
              <div className="flex flex-col justify-center">
                <p className="text-[10px] font-mono text-primary uppercase tracking-[0.3em] mb-3">Public power hour</p>
                <h1 className="text-4xl md:text-6xl font-black italic tracking-tighter leading-none mb-4">{hour.name}</h1>
                <p className="text-text-muted font-mono text-sm uppercase tracking-widest mb-8">
                  Created by {hour.userDisplayName} · {hour.clips.length} clips
                </p>
                <div className="flex flex-wrap gap-3">
                  <Link
                    href={playHref}
                    className="inline-flex items-center gap-2 bg-primary text-black px-6 py-3 rounded-full font-black text-xs uppercase tracking-widest hover:bg-primary-hover"
                  >
                    <Play size={14} fill="currentColor" />
                    Play Power Hour
                  </Link>
                  <button
                    onClick={() => void handleShare()}
                    className="inline-flex items-center gap-2 border border-surface-light px-6 py-3 rounded-full font-black text-xs uppercase tracking-widest hover:border-primary hover:text-primary"
                  >
                    <Share2 size={14} />
                    {copied ? 'Link copied' : 'Share'}
                  </button>
                </div>
              </div>
            </div>

            <ol className="divide-y divide-surface-light border border-surface-light rounded-2xl overflow-hidden">
              {hour.clips.map((clip) => {
                const videoId = clip.videoId || extractYouTubeVideoId(clip.url);
                const watchUrl = videoId
                  ? `https://www.youtube.com/watch?v=${videoId}&t=${Math.floor(clip.start)}s`
                  : clip.url;
                return (
                  <li key={clip.id} className="flex items-center gap-4 px-4 py-3 bg-surface/40">
                    <span className="w-10 text-[10px] font-mono text-primary">{String(clip.slot).padStart(2, '0')}</span>
                    <div className="flex-1 min-w-0">
                      <div className="font-bold truncate">{videoId || 'YouTube clip'}</div>
                      <div className="text-[10px] font-mono text-text-muted uppercase tracking-widest">
                        {formatTime(clip.start)} – {formatTime(clip.end)}
                      </div>
                    </div>
                    <a
                      href={watchUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[10px] font-mono uppercase tracking-widest text-text-muted hover:text-primary"
                    >
                      YouTube
                    </a>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
