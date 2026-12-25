import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CatalogSearchResult } from '@/components/CatalogSearchResult';
import type { CatalogClipHit } from '@/lib/clipSearch';

afterEach(() => {
  cleanup();
});

const hydratedHit: CatalogClipHit = {
  videoId: 'CD-E-LDc384',
  title: 'Metallica - Enter Sandman',
  channel: 'Metallica',
  hourName: "Kyle's Bach",
  hourId: 'bach',
  url: 'https://www.youtube.com/watch?v=CD-E-LDc384',
  start: 0,
  needsMeta: false,
};

describe('catalog search result row', () => {
  it('renders the hydrated song title and YouTube thumbnail', () => {
    render(<CatalogSearchResult hit={hydratedHit} onAdd={vi.fn()} />);
    expect(screen.getByText('Metallica - Enter Sandman')).toBeInTheDocument();
    expect(screen.queryByText(/Clip from/i)).not.toBeInTheDocument();
    expect(screen.getByAltText('Metallica - Enter Sandman')).toHaveAttribute(
      'src',
      'https://i.ytimg.com/vi/CD-E-LDc384/mqdefault.jpg',
    );
  });
});
