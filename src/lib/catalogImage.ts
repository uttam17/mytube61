import { extractYouTubeVideoId } from '@/lib/utils';

interface CatalogClip {
  url?: string;
}

export function getCatalogImageUrl(thumbnailUrl: string | undefined, clips: CatalogClip[] | undefined): string | null {
  const firstClip = clips?.find((clip) => clip.url);
  const videoId = firstClip?.url ? extractYouTubeVideoId(firstClip.url) : null;
  if (videoId) {
    return `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
  }
  return thumbnailUrl || null;
}
