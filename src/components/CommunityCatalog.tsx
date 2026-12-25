'use client';

import { useMemo, useState } from 'react';
import { SeededHourCard } from '@/components/SeededHourCard';
import { SEEDED_HOURS } from '@/data/seededHours';
import { COMMUNITY_FILTERS } from '@/lib/powerHourCategories';
import { filterHoursByCategory } from '@/lib/catalogMerge';

export function CommunityCatalog() {
  const [filter, setFilter] = useState('all');
  const hours = useMemo(() => filterHoursByCategory(SEEDED_HOURS, filter), [filter]);

  return (
    <section className="mb-16 min-w-0" data-testid="community-catalog">
      <div className="mb-6">
        <h2 className="text-3xl md:text-5xl font-black italic tracking-tighter mb-3">CURATED HOURS</h2>
        <p className="text-text-muted font-mono text-sm max-w-2xl leading-relaxed">
          Filter 30+ verified power hours by decade, genre, or party theme. Play as a guest or open the tracklist.
        </p>
      </div>
      <div className="flex flex-wrap gap-2 mb-6" data-testid="community-filter-pills">
        {COMMUNITY_FILTERS.map((item) => (
          <button
            key={item.slug}
            type="button"
            onClick={() => setFilter(item.slug)}
            className={`min-h-11 px-3 rounded-full border text-[10px] font-mono uppercase tracking-widest ${
              filter === item.slug
                ? 'border-primary text-primary'
                : 'border-surface-light text-text-muted hover:text-text-main'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {hours.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {hours.map((hour) => (
            <SeededHourCard key={hour.id} hour={hour} />
          ))}
        </div>
      ) : (
        <p className="text-text-muted font-mono text-sm">No curated hours match that filter.</p>
      )}
    </section>
  );
}
