'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { doc, getDoc } from 'firebase/firestore';
import { Copy, Play, Share2 } from 'lucide-react';
import { AuthMenu } from '@/components/AuthMenu';
import { SafeImage } from '@/components/SafeImage';
import { SiteFooter } from '@/components/SiteFooter';
import { db } from '@/lib/firebase';
import { getCatalogImageUrl } from '@/lib/catalogImage';
import { normalizeClips } from '@/lib/clips';
import { extractYouTubeVideoId, formatTime } from '@/lib/utils';
import { logAnalyticsEvent } from '@/lib/analytics';
import { serializeJsonLd } from '@/lib/site';
import {
  clipDisplayTitle,
  fetchYoutubeMetaMap,
  youtubeIdFromClip,
  type YoutubeMeta,
} from '@/lib/youtubeMeta';
import type { Clip } from '@/store/usePowerHourStore';
import { getSeededHour } from '@/data/seededHours';

interface PublicHour {
  id: string;
  name: string;
  userDisplayName: string;
  thumbnailUrl?: string;
  clips: Clip[];
  isPublic: boolean;
}

function shareUrlForHour(hourId: string): string {
  return `${window.location.origin}/hour?id=${encodeURIComponent(hourId)}`;
}

function TrackThumb({ videoId, alt }: { videoId: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!videoId || failed) {
    return <div className="w-14 h-9 rounded bg-surface-dark border border-surface-light shrink-0" />;
  }

  return (
    // Small YouTube poster; next/image fill is unnecessary at this size.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`}
      alt={alt}
      width={56}
      height={36}
      loading="lazy"
      className="w-14 h-9 object-cover rounded shrink-0 bg-black"
      onError={() => setFailed(true)}
    />
  );
}

export function HourClient() {
  const searchParams = useSearchParams();
  const hourId = searchParams.get('id');
  const [hour, setHour] = useState<PublicHour | null>(null);
  const [loading, setLoading] = useState(Boolean(hourId));
  const [error, setError] = useState<string | null>(hourId ? null : 'Choose a public power hour from the catalog.');
  const [copied, setCopied] = useState(false);
  const [metaById, setMetaById] = useState<Record<string, YoutubeMeta | null>>({});

  useEffect(() => {
    if (!hourId) return;

    let cancelled = false;

    const loadHour = async () => {
      const seeded = getSeededHour(hourId);
      if (seeded) {
        const nextHour: PublicHour = {
          id: seeded.id,
          name: seeded.name,
          userDisplayName: seeded.userDisplayName,
          thumbnailUrl: seeded.thumbnailUrl,
          clips: seeded.clips,
          isPublic: true,
        };
        setHour(nextHour);
        setError(null);
        setLoading(false);
        document.title = `${nextHour.name} · MyTube61`;
        void logAnalyticsEvent('power_hour_open', { hour_id: nextHour.id, source: 'hour_page_seeded' });
        return;
      }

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
        document.title = `${nextHour.name} · MyTube61`;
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

  useEffect(() => {
    if (!hour) return;
    const missingIds = hour.clips
      .filter((clip) => !clip.title)
      .map((clip) => youtubeIdFromClip(clip.url, clip.videoId))
      .filter((id): id is string => Boolean(id));
    if (missingIds.length === 0) return;

    let cancelled = false;
    void fetchYoutubeMetaMap(missingIds).then((results) => {
      if (!cancelled) setMetaById(results);
    });
    return () => {
      cancelled = true;
    };
  }, [hour]);

  const coverUrl = hour ? getCatalogImageUrl(hour.thumbnailUrl, hour.clips) : null;
  const playHref = hourId ? `/editor?id=${hourId}&play=1` : '/';
  const visibleShareUrl = hourId && typeof window !== 'undefined' ? shareUrlForHour(hourId) : '';

  const resolvedClips = useMemo(() => {
    if (!hour) return [];
    return hour.clips.map((clip) => {
      const videoId = youtubeIdFromClip(clip.url, clip.videoId);
      const meta = videoId ? metaById[videoId] : null;
      return {
        ...clip,
        videoId: videoId || clip.videoId,
        title: clip.title || meta?.title,
        channel: clip.channel || meta?.channel,
      };
    });
  }, [hour, metaById]);

  const jsonLd = useMemo(() => {
    if (!hour) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'MusicPlaylist',
      name: hour.name,
      numTracks: resolvedClips.length,
      creator: {
        '@type': 'Person',
        name: hour.userDisplayName,
      },
      image: coverUrl || undefined,
      track: resolvedClips.map((clip) => ({
        '@type': 'MusicRecording',
        name: clipDisplayTitle(clip.slot, clip.title),
        url: clip.url,
        position: clip.slot,
      })),
    };
  }, [coverUrl, hour, resolvedClips]);

  const copyShareUrl = async () => {
    if (!hourId) return;
    const url = shareUrlForHour(hourId);
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    void logAnalyticsEvent('power_hour_share', { hour_id: hourId, source: 'hour_page_copy' });
  };

  const handleShare = async () => {
    if (!hourId || !hour) return;
    const url = shareUrlForHour(hourId);
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${hour.name} · MyTube61`,
          text: `Play "${hour.name}" (${hour.clips.length} clips) on MyTube61`,
          url,
        });
      } else {
        await copyShareUrl();
        return;
      }
      void logAnalyticsEvent('power_hour_share', { hour_id: hourId, source: 'hour_page' });
    } catch (shareError) {
      if (shareError instanceof DOMException && shareError.name === 'AbortError') return;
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
      <header className="min-h-16 md:h-20 bg-surface-dark border-b border-surface-light flex items-center px-4 md:px-10 sticky top-0 z-40 pt-[env(safe-area-inset-top)]">
        <Link href="/" className="text-primary font-black text-2xl tracking-tighter italic">
          MyTube<span className="text-white">61</span>
        </Link>
        <nav className="hidden md:flex items-center gap-8 ml-10 text-[11px] font-mono tracking-widest text-text-muted uppercase">
          <Link href="/" className="hover:text-primary transition-colors">Library</Link>
          <Link href="/community" className="hover:text-primary transition-colors">Community</Link>
          <Link href="/power-hours" className="hover:text-primary transition-colors">Power Hours</Link>
          <Link href="/rules" className="hover:text-primary transition-colors">Rules</Link>
        </nav>
        <div className="ml-auto">
          <AuthMenu />
        </div>
      </header>
      <nav className="md:hidden flex items-center justify-center gap-6 px-4 py-1 bg-surface-dark border-b border-surface-light text-[10px] font-mono tracking-widest uppercase text-text-muted">
        <Link href="/" className="min-h-11 px-3 inline-flex items-center hover:text-primary">Library</Link>
        <Link href="/community" className="min-h-11 px-3 inline-flex items-center hover:text-primary">Community</Link>
        <Link href="/power-hours" className="min-h-11 px-3 inline-flex items-center hover:text-primary">Hours</Link>
        <Link href="/rules" className="min-h-11 px-3 inline-flex items-center hover:text-primary">Rules</Link>
      </nav>

      <main className="flex-1 max-w-5xl mx-auto w-full min-w-0 px-4 md:px-6 py-8 md:py-10 pb-[max(2rem,env(safe-area-inset-bottom))]">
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
            <div className="grid md:grid-cols-[280px_1fr] gap-8 mb-10 min-w-0">
              <div className="relative aspect-video md:aspect-square rounded-2xl overflow-hidden border border-surface-light bg-black min-w-0">
                {coverUrl ? (
                  <SafeImage src={coverUrl} alt={hour.name} priority sizes="280px" className="object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-text-muted font-mono text-xs">NO COVER</div>
                )}
              </div>
              <div className="flex flex-col justify-center min-w-0 max-w-full">
                <p className="text-[10px] font-mono text-primary uppercase tracking-[0.3em] mb-3">Public power hour</p>
                <h1 className="text-3xl md:text-6xl font-black italic tracking-tighter leading-none mb-4 break-words">{hour.name}</h1>
                <p className="text-text-muted font-mono text-sm uppercase tracking-widest mb-8">
                  Created by {hour.userDisplayName} · {hour.clips.length} clips
                </p>
                <div className="flex flex-wrap gap-2 md:gap-3 min-w-0 max-w-full" data-testid="hour-share-actions">
                  <Link
                    href={playHref}
                    className="inline-flex max-w-full items-center gap-2 bg-primary text-black px-4 sm:px-6 py-3 rounded-full font-black text-xs uppercase tracking-widest hover:bg-primary-hover"
                  >
                    <Play size={14} fill="currentColor" />
                    Play Power Hour
                  </Link>
                  <button
                    onClick={() => void handleShare()}
                    className="inline-flex max-w-full items-center gap-2 border border-surface-light px-4 sm:px-6 py-3 rounded-full font-black text-xs uppercase tracking-widest hover:border-primary hover:text-primary"
                  >
                    <Share2 size={14} />
                    Share
                  </button>
                  <button
                    onClick={() => void copyShareUrl()}
                    className="inline-flex max-w-full items-center gap-2 border border-surface-light px-4 sm:px-6 py-3 rounded-full font-black text-xs uppercase tracking-widest hover:border-primary hover:text-primary"
                  >
                    <Copy size={14} />
                    {copied ? 'Copied' : 'Copy Link'}
                  </button>
                </div>
                {visibleShareUrl && (
                  <button
                    onClick={() => void copyShareUrl()}
                    className="mt-4 w-full min-w-0 max-w-full md:max-w-xl text-left bg-surface border border-surface-light rounded-xl px-4 py-3 font-mono text-[11px] text-text-muted hover:border-primary hover:text-text-main overflow-hidden"
                    title="Copy share URL"
                    data-testid="hour-share-url"
                  >
                    <span className="block min-w-0 max-w-full truncate break-all">{visibleShareUrl}</span>
                  </button>
                )}
              </div>
            </div>

            <ol className="divide-y divide-surface-light border border-surface-light rounded-2xl overflow-hidden">
              {resolvedClips.map((clip) => {
                const videoId = clip.videoId || extractYouTubeVideoId(clip.url);
                const watchUrl = videoId
                  ? `https://www.youtube.com/watch?v=${videoId}&t=${Math.floor(clip.start)}s`
                  : clip.url;
                const title = clipDisplayTitle(clip.slot, clip.title);
                return (
                  <li key={clip.id} className="flex items-start gap-3 md:items-center md:gap-4 px-3 md:px-4 py-3 bg-surface/40">
                    <span className="w-7 pt-1 md:pt-0 text-[10px] font-mono text-primary shrink-0">{String(clip.slot).padStart(2, '0')}</span>
                    <TrackThumb videoId={videoId} alt={title} />
                    <div className="flex-1 min-w-0">
                      <div className="font-bold leading-snug line-clamp-2 md:truncate">{title}</div>
                      <div className="text-[10px] font-mono text-text-muted tracking-wide">
                        {clip.channel ? <span>{clip.channel} · </span> : null}
                        <span className="whitespace-nowrap">{formatTime(clip.start)} – {formatTime(clip.end)}</span>
                        {!clip.title && videoId ? <span className="ml-1">{videoId}</span> : null}
                      </div>
                    </div>
                    <a
                      href={watchUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="pt-1 md:pt-0 text-[10px] font-mono uppercase tracking-widest text-text-muted hover:text-primary shrink-0"
                    >
                      <span className="md:hidden">YT</span>
                      <span className="hidden md:inline">YouTube</span>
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
