'use client';

import { catalogClipDisplayTitle, catalogClipThumbnailUrl, type CatalogClipHit } from '@/lib/clipSearch';

interface CatalogSearchResultProps {
  hit: CatalogClipHit;
  onAdd: () => void;
}

export function CatalogSearchResult({ hit, onAdd }: CatalogSearchResultProps) {
  const title = catalogClipDisplayTitle(hit);

  return (
    <li className="bg-surface border border-surface-light rounded-lg p-2 flex items-center gap-2 min-w-0">
      {/* Compact YouTube poster for catalog search rows. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={catalogClipThumbnailUrl(hit.videoId)}
        alt={title}
        width={56}
        height={32}
        className="w-14 h-8 rounded object-cover bg-surface-dark shrink-0"
      />
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold truncate">{title}</div>
        <div className="text-[10px] font-mono text-text-muted truncate">
          {[hit.channel, hit.hourName].filter(Boolean).join(' · ')}
        </div>
      </div>
      <button
        type="button"
        onClick={onAdd}
        className="shrink-0 min-h-11 px-3 rounded-lg bg-primary text-black font-mono text-[10px] uppercase tracking-widest"
      >
        Add
      </button>
    </li>
  );
}
