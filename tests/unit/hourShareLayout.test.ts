import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const hourClientSource = readFileSync(resolve(process.cwd(), 'src/app/hour/HourClient.tsx'), 'utf8');

describe('/hour share bar layout', () => {
  it('keeps the share column shrinkable so long preview URLs cannot widen the page', () => {
    expect(hourClientSource).toContain('grid md:grid-cols-[280px_1fr] gap-8 mb-10 min-w-0');
    expect(hourClientSource).toContain('flex flex-col justify-center min-w-0 max-w-full');
    expect(hourClientSource).toContain('flex flex-wrap gap-2 md:gap-3 min-w-0 max-w-full');
  });

  it('wraps Play, Share, and Copy Link and truncates the share URL', () => {
    expect(hourClientSource).toContain('data-testid="hour-share-actions"');
    expect(hourClientSource).toContain('Play Power Hour');
    expect(hourClientSource).toContain('Copy Link');
    expect(hourClientSource).toContain('data-testid="hour-share-url"');
    expect(hourClientSource).toContain('w-full min-w-0 max-w-full');
    expect(hourClientSource).toContain('truncate break-all');
    expect(hourClientSource).toContain('overflow-hidden');
  });
});
