import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { PowerHoursCatalog } from '@/components/PowerHoursCatalog';
import { SEEDED_HOURS, getSeededHoursByCategory } from '@/data/seededHours';
import { POWER_HOUR_FILTER_CHIPS, powerHourChipHref } from '@/lib/powerHourCategories';

afterEach(() => {
  cleanup();
});

describe('power hours filter chips', () => {
  it('keeps crawlable hrefs and filters the grid in place', async () => {
    const user = userEvent.setup();
    render(<PowerHoursCatalog initialFilter="all" />);

    const chips = screen.getByTestId('power-hours-filter-chips');
    expect(screen.getByTestId('power-hours-filter-count')).toHaveTextContent(`Showing ${SEEDED_HOURS.length} hours`);
    expect(chips.querySelector('a[href="/power-hours"]')).toHaveTextContent('All');

    for (const chip of POWER_HOUR_FILTER_CHIPS) {
      expect(chips.querySelector(`a[href="${powerHourChipHref(chip.slug)}"]`)).toHaveTextContent(chip.label);
    }

    await user.click(chips.querySelector('a[href="/power-hours/90s"]') as HTMLAnchorElement);
    const nineties = getSeededHoursByCategory('90s');
    expect(screen.getByTestId('power-hours-filter-count')).toHaveTextContent(`Showing ${nineties.length} hours`);
    expect(chips.querySelector('a[href="/power-hours/90s"]')).toHaveAttribute('aria-current', 'true');
    expect(screen.getAllByRole('link', { name: /^play$/i })).toHaveLength(nineties.length);

    await user.click(chips.querySelector('a[href="/power-hours"]') as HTMLAnchorElement);
    expect(screen.getByTestId('power-hours-filter-count')).toHaveTextContent(`Showing ${SEEDED_HOURS.length} hours`);
    expect(chips.querySelector('a[href="/power-hours"]')).toHaveAttribute('aria-current', 'true');
    expect(screen.getAllByRole('link', { name: /^play$/i })).toHaveLength(SEEDED_HOURS.length);
  });

  it('starts a category page on that slug and can reset with All', async () => {
    const user = userEvent.setup();
    render(<PowerHoursCatalog initialFilter="90s" />);
    const nineties = getSeededHoursByCategory('90s');
    expect(screen.getByTestId('power-hours-filter-count')).toHaveTextContent(`Showing ${nineties.length} hours`);
    expect(screen.getByTestId('power-hours-filter-chips').querySelector('a[href="/power-hours/90s"]')).toHaveAttribute('aria-current', 'true');

    await user.click(screen.getByTestId('power-hours-filter-chips').querySelector('a[href="/power-hours"]') as HTMLAnchorElement);
    expect(screen.getByTestId('power-hours-filter-count')).toHaveTextContent(`Showing ${SEEDED_HOURS.length} hours`);
  });
});
