import Link from 'next/link';
import { ListMusic, Play } from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import { getCatalogImageUrl } from '@/lib/catalogImage';
import type { SeededPowerHour } from '@/data/seededHours';

export function SeededHourCard({ hour }: { hour: SeededPowerHour }) {
  const imageUrl = getCatalogImageUrl(hour.thumbnailUrl, hour.clips);

  return (
    <article className="bg-surface border border-surface-light hover:border-primary rounded-lg overflow-hidden flex flex-col min-w-0">
      <Link href={`/hour?id=${hour.id}`} className="relative h-40 bg-black overflow-hidden shrink-0 block">
        {imageUrl ? (
          <SafeImage src={imageUrl} alt={hour.name} sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" />
        ) : (
          <div className="w-full h-full bg-surface-dark" />
        )}
        <div className="absolute bottom-2 left-2 bg-primary/90 text-black px-1.5 py-0.5 rounded text-[8px] font-black tracking-tighter">
          CURATED
        </div>
      </Link>
      <div className="p-4 flex-1 flex flex-col gap-2 min-w-0">
        <Link href={`/hour?id=${hour.id}`} className="font-black uppercase italic tracking-tight truncate hover:text-primary">
          {hour.name}
        </Link>
        <p className="text-[11px] text-text-muted leading-relaxed line-clamp-2">{hour.blurb}</p>
        <div className="text-[10px] font-mono text-text-muted">{hour.clips.length} CLIPS</div>
      </div>
      <div className="px-4 pb-4 grid grid-cols-2 gap-2">
        <Link
          href={`/editor?id=${hour.id}&play=1`}
          className="min-h-11 bg-primary text-black py-2 rounded font-mono text-[10px] font-bold flex items-center justify-center gap-2 hover:bg-primary-hover"
        >
          <Play size={12} fill="currentColor" />
          PLAY
        </Link>
        <Link
          href={`/hour?id=${hour.id}`}
          className="min-h-11 bg-surface-dark border border-surface-light py-2 rounded font-mono text-[10px] font-bold flex items-center justify-center gap-2 hover:border-primary hover:text-primary"
        >
          <ListMusic size={12} />
          TRACKLIST
        </Link>
      </div>
    </article>
  );
}
