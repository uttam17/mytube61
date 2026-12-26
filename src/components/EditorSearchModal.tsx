'use client';

import { useEffect, useMemo, useState } from 'react';
import { CatalogSearchResult } from '@/components/CatalogSearchResult';
import { EditorModal } from '@/components/EditorModal';
import {
  applyCatalogClipMeta,
  catalogHitsNeedingMeta,
  filterCatalogClips,
  flattenCatalogClips,
  type CatalogClipHit,
} from '@/lib/clipSearch';
import { fetchMergedPublicCatalog, PUBLIC_CATALOG_SEARCH_SIZE, readCachedPublicCatalog } from '@/lib/publicCatalog';
import { getSeededCatalogHours } from '@/data/seededHours';
import { nextOpenSlotIndex, placeClipInSlot } from '@/lib/slotFill';
import { fetchYoutubeMeta } from '@/lib/youtubeMeta';
import { getYoutubeApiKey, searchYoutubeVideos, youtubeSearchUrl, type YoutubeSearchHit } from '@/lib/youtubeDataApi';
import { usePowerHourStore } from '@/store/usePowerHourStore';

const META_CONCURRENCY = 6;

interface EditorSearchModalProps {
  open: boolean;
  onClose: () => void;
}

export function EditorSearchModal({ open, onClose }: EditorSearchModalProps) {
  const { clips, activeSlotIndex, setClips, setActiveSlot } = usePowerHourStore();
  const [query, setQuery] = useState('');
  const [catalogHits, setCatalogHits] = useState<CatalogClipHit[]>(() => flattenCatalogClips(readCachedPublicCatalog() || getSeededCatalogHours()));
  const [youtubeResult, setYoutubeResult] = useState<{ query: string; hits: YoutubeSearchHit[] }>({ query: '', hits: [] });
  const [loadingCatalog, setLoadingCatalog] = useState(() => !(readCachedPublicCatalog()?.length));
  const [loadingYoutube, setLoadingYoutube] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const apiKey = getYoutubeApiKey();
  const youtubeQuery = open && apiKey && query.trim().length >= 2 ? query.trim() : '';
  const youtubeHits = youtubeResult.query === youtubeQuery ? youtubeResult.hits : [];

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void fetchMergedPublicCatalog(PUBLIC_CATALOG_SEARCH_SIZE)
      .then((hours) => {
        if (!cancelled) {
          setCatalogHits(flattenCatalogClips(hours));
          setLoadingCatalog(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCatalogHits(flattenCatalogClips(getSeededCatalogHours()));
          setError(null);
          setLoadingCatalog(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!youtubeQuery || !apiKey) return;
    let cancelled = false;
    const timeout = window.setTimeout(() => {
      setLoadingYoutube(true);
      void searchYoutubeVideos(youtubeQuery, apiKey)
        .then((hits) => {
          if (!cancelled) setYoutubeResult({ query: youtubeQuery, hits });
        })
        .catch((searchError: unknown) => {
          if (!cancelled) setError(searchError instanceof Error ? searchError.message : 'YouTube search failed.');
        })
        .finally(() => {
          if (!cancelled) setLoadingYoutube(false);
        });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [apiKey, youtubeQuery]);

  useEffect(() => {
    if (!open) return;
    const missingIds = catalogHitsNeedingMeta(catalogHits);
    if (missingIds.length === 0) return;

    let cancelled = false;
    let index = 0;

    async function worker() {
      while (!cancelled && index < missingIds.length) {
        const current = missingIds[index];
        index += 1;
        const meta = await fetchYoutubeMeta(current);
        if (cancelled) return;
        setCatalogHits((hits) => applyCatalogClipMeta(hits, current, meta));
      }
    }

    const workerCount = Math.min(META_CONCURRENCY, missingIds.length);
    void Promise.all(Array.from({ length: workerCount }, () => worker()));

    return () => {
      cancelled = true;
    };
  }, [catalogHits, open]);

  const filteredCatalog = useMemo(() => filterCatalogClips(catalogHits, query).slice(0, 24), [catalogHits, query]);

  const addClip = (videoId: string, title: string, channel: string, start = 0, url?: string) => {
    const slotIndex = nextOpenSlotIndex(clips, activeSlotIndex);
    if (slotIndex == null) {
      setError('All 61 slots are filled. Clear a slot or use Replace import.');
      return;
    }
    setClips(placeClipInSlot(clips, slotIndex, { videoId, title, channel, start, url }));
    setActiveSlot(slotIndex);
    setError(null);
  };

  return (
    <EditorModal title="Search clips" open={open} onClose={onClose}>
      <div className="flex flex-col gap-4 min-w-0">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search title, channel, or hour name"
          className="w-full min-w-0 bg-surface border border-surface-light rounded-lg p-3 font-mono text-xs outline-none focus:border-primary"
          autoFocus
        />

        <section className="flex flex-col gap-2 min-w-0">
          <h3 className="text-[10px] font-mono uppercase tracking-widest text-text-muted">Curated + public MyTube61 clips</h3>
          {loadingCatalog && <p className="text-[11px] font-mono text-text-muted">Loading verified clips…</p>}
          {!loadingCatalog && filteredCatalog.length === 0 && (
            <p className="text-[11px] font-mono text-text-muted">No matching public clips yet.</p>
          )}
          <ul className="flex flex-col gap-2">
            {filteredCatalog.map((hit) => (
              <CatalogSearchResult
                key={`${hit.hourId}-${hit.videoId}-${hit.start}`}
                hit={hit}
                onAdd={() => addClip(hit.videoId, hit.title, hit.channel, hit.start, hit.url)}
              />
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-2 min-w-0">
          <h3 className="text-[10px] font-mono uppercase tracking-widest text-text-muted">YouTube Search</h3>
          {apiKey ? (
            <>
              {loadingYoutube && <p className="text-[11px] font-mono text-text-muted">Searching YouTube…</p>}
              <ul className="flex flex-col gap-2">
                {youtubeHits.map((hit) => (
                  <li key={hit.videoId} className="bg-surface border border-surface-light rounded-lg p-2 flex items-center gap-2 min-w-0">
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold truncate">{hit.title}</div>
                      <div className="text-[10px] font-mono text-text-muted truncate">{hit.channel}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => addClip(hit.videoId, hit.title, hit.channel)}
                      className="shrink-0 min-h-11 px-3 rounded-lg bg-primary text-black font-mono text-[10px] uppercase tracking-widest"
                    >
                      Add
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div className="bg-surface border border-surface-light rounded-lg p-3 text-xs font-mono text-text-muted leading-relaxed">
              Live YouTube Search turns on when NEXT_PUBLIC_YOUTUBE_API_KEY is set. Catalog search above works without a key.
              {query.trim() && (
                <a
                  href={youtubeSearchUrl(query)}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex min-h-11 items-center text-primary uppercase tracking-widest text-[10px]"
                >
                  Open YouTube Search
                </a>
              )}
            </div>
          )}
        </section>

        {error && <p className="text-xs font-mono text-red-400">{error}</p>}
      </div>
    </EditorModal>
  );
}
