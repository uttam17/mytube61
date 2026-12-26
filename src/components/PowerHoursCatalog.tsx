'use client';

import { useMemo, useState, type MouseEvent } from 'react';
import { SeededHourCard } from '@/components/SeededHourCard';
import { SEEDED_HOURS } from '@/data/seededHours';
import { filterHoursByCategory } from '@/lib/catalogMerge';
import { POWER_HOUR_FILTER_CHIPS } from '@/lib/powerHourCategories';

function shouldHandleInPlace(event: MouseEvent<HTMLAnchorElement>): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

export function PowerHoursCatalog({ initialFilter = 'all' }: { initialFilter?: string }) {
  const [filter, setFilter] = useState(initialFilter);
  const hours = useMemo(() => filterHoursByCategory(SEEDED_HOURS, filter), [filter]);

  const handleChipClick = (event: MouseEvent<HTMLAnchorElement>, slug: string) => {
    if (!shouldHandleInPlace(event)) return;
    event.preventDefault();
    setFilter(slug);
  };

  return (
    <section className="min-w-0" data-testid="power-hours-catalog">
      <div
        ref={(node) => {
          if (node) node.setAttribute('data-hydrated', 'true');
        }}
        className="flex flex-wrap gap-2 mb-4"
        data-testid="power-hours-filter-chips"
      >
        {POWER_HOUR_FILTER_CHIPS.map((chip) => {
          const active = filter === chip.slug;
          return (
            <a
              key={chip.slug}
              href={chip.href}
              aria-current={active ? 'true' : undefined}
              onClick={(event) => handleChipClick(event, chip.slug)}
              className={`min-h-11 px-3 inline-flex items-center rounded-full border text-[10px] font-mono uppercase tracking-widest ${
                active
                  ? 'border-primary text-primary bg-primary/10'
                  : 'border-surface-light text-text-muted hover:border-primary hover:text-primary'
              }`}
            >
              {chip.label}
            </a>
          );
        })}
      </div>

      <p className="text-[10px] font-mono uppercase tracking-widest text-text-muted mb-6" data-testid="power-hours-filter-count">
        Showing {hours.length} {hours.length === 1 ? 'hour' : 'hours'}
      </p>

      {hours.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="power-hours-grid">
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
