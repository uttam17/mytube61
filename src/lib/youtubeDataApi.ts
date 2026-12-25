import type { ImportableClip } from '@/lib/slotFill';

export interface YoutubeSearchHit {
  videoId: string;
  title: string;
  channel: string;
}

export function getYoutubeApiKey(): string | null {
  const key = process.env.NEXT_PUBLIC_YOUTUBE_API_KEY?.trim();
  return key ? key : null;
}

interface PlaylistItemsResponse {
  nextPageToken?: string;
  items?: Array<{
    snippet?: {
      title?: string;
      videoOwnerChannelTitle?: string;
      channelTitle?: string;
      resourceId?: { videoId?: string };
    };
    contentDetails?: { videoId?: string };
  }>;
}

interface SearchResponse {
  items?: Array<{
    id?: { videoId?: string };
    snippet?: {
      title?: string;
      channelTitle?: string;
    };
  }>;
}

export async function fetchPlaylistItems(
  playlistId: string,
  apiKey: string,
  maxItems = 61,
): Promise<ImportableClip[]> {
  const clips: ImportableClip[] = [];
  let pageToken = '';

  while (clips.length < maxItems) {
    const url = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
    url.searchParams.set('part', 'snippet,contentDetails');
    url.searchParams.set('maxResults', String(Math.min(50, maxItems - clips.length)));
    url.searchParams.set('playlistId', playlistId);
    url.searchParams.set('key', apiKey);
    if (pageToken) url.searchParams.set('pageToken', pageToken);

    const response = await fetch(url.toString());
    if (!response.ok) {
      throw new Error('YouTube playlist import failed. Check the playlist URL and API key.');
    }

    const data = (await response.json()) as PlaylistItemsResponse;
    for (const item of data.items || []) {
      const videoId = item.contentDetails?.videoId || item.snippet?.resourceId?.videoId;
      if (!videoId || videoId.length !== 11) continue;
      const title = item.snippet?.title?.trim();
      if (title === 'Deleted video' || title === 'Private video') continue;
      clips.push({
        videoId,
        title: title || undefined,
        channel: item.snippet?.videoOwnerChannelTitle?.trim() || item.snippet?.channelTitle?.trim() || undefined,
      });
      if (clips.length >= maxItems) break;
    }

    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }

  return clips;
}

export async function searchYoutubeVideos(
  query: string,
  apiKey: string,
  maxResults = 12,
): Promise<YoutubeSearchHit[]> {
  const url = new URL('https://www.googleapis.com/youtube/v3/search');
  url.searchParams.set('part', 'snippet');
  url.searchParams.set('type', 'video');
  url.searchParams.set('videoEmbeddable', 'true');
  url.searchParams.set('maxResults', String(maxResults));
  url.searchParams.set('q', query);
  url.searchParams.set('key', apiKey);

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error('YouTube search failed. Try again or open YouTube Search.');
  }

  const data = (await response.json()) as SearchResponse;
  return (data.items || []).flatMap((item) => {
    const videoId = item.id?.videoId;
    if (!videoId) return [];
    return [{
      videoId,
      title: item.snippet?.title?.trim() || videoId,
      channel: item.snippet?.channelTitle?.trim() || '',
    }];
  });
}

export function youtubeSearchUrl(query: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query.trim())}`;
}
