import { chromium } from 'playwright';

const previewUrl = (process.env.PREVIEW_URL || '').replace(/\/$/, '');
if (!previewUrl) {
  console.error('Set PREVIEW_URL to the live or preview origin, e.g. PREVIEW_URL=https://example.com npm run qa:preview');
  process.exit(1);
}

const viewports = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'desktop', width: 1280, height: 800 },
];

const failures = [];

function fail(message) {
  failures.push(message);
  console.error(`FAIL  ${message}`);
}

function pass(message) {
  console.log(`PASS  ${message}`);
}

async function assertNoHorizontalOverflow(page, label) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) {
    fail(`${label} has horizontal overflow of ${overflow}px`);
  } else {
    pass(`${label} has no horizontal overflow`);
  }
}

async function firstPublicHourId(page) {
  await page.goto(`${previewUrl}/`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: /choose your/i }).waitFor({ timeout: 15000 });
  const tracklist = page.locator('a[href*="/hour?id="]').first();
  if (await tracklist.count()) {
    const href = await tracklist.getAttribute('href');
    const id = href ? new URL(href, previewUrl).searchParams.get('id') : null;
    if (id) return id;
  }
  const play = page.locator('a[href*="/editor?id="]').first();
  if (await play.count()) {
    const href = await play.getAttribute('href');
    return href ? new URL(href, previewUrl).searchParams.get('id') : null;
  }
  return process.env.HOUR_ID || null;
}

async function checkStaticRoutes(page) {
  const routes = [
    '/community',
    '/terms',
    '/privacy',
    '/responsible-drinking',
    '/robots.txt',
    '/sitemap.xml',
    '/og-image.png',
  ];
  for (const route of routes) {
    const response = await page.goto(`${previewUrl}${route}`, { waitUntil: 'domcontentloaded' });
    if (!response || !response.ok()) {
      fail(`${route} returned ${response ? response.status() : 'no response'}`);
    } else {
      pass(`${route} loaded`);
    }
  }
}

async function checkHome(page, viewportName) {
  await page.goto(`${previewUrl}/`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: /choose your/i }).waitFor({ timeout: 15000 });
  const catalogVisible = await page.getByText(/public catalog/i).first().isVisible();
  if (!catalogVisible) fail(`${viewportName} home is missing the public catalog`);
  else pass(`${viewportName} home shows hero and catalog`);
  await assertNoHorizontalOverflow(page, `${viewportName} /`);
}

async function checkHour(page, hourId, viewportName) {
  await page.goto(`${previewUrl}/hour?id=${encodeURIComponent(hourId)}`, { waitUntil: 'domcontentloaded' });
  await page.locator('ol li, h1').first().waitFor({ timeout: 15000 });
  const thumbs = page.locator('img[src*="i.ytimg.com"]');
  if ((await thumbs.count()) === 0) fail(`${viewportName} hour page has no YouTube thumbnails`);
  else pass(`${viewportName} hour page shows thumbnails`);
  const titles = page.locator('ol li');
  if ((await titles.count()) === 0) fail(`${viewportName} hour page has no tracklist rows`);
  else pass(`${viewportName} hour page shows a tracklist`);
  if (!(await page.getByRole('button', { name: /share/i }).isVisible())) fail(`${viewportName} hour page missing Share`);
  if (!(await page.getByRole('button', { name: /copy link/i }).isVisible())) fail(`${viewportName} hour page missing Copy Link`);
  await assertNoHorizontalOverflow(page, `${viewportName} /hour`);
}

async function checkEditor(page, hourId, viewportName) {
  await page.goto(`${previewUrl}/editor?id=${encodeURIComponent(hourId)}&play=1`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Play', exact: true }).waitFor({ timeout: 20000 });
  await assertNoHorizontalOverflow(page, `${viewportName} /editor`);

  const play = page.getByRole('button', { name: 'Play', exact: true });
  if (await play.isVisible()) {
    await play.click();
  }
  const pause = page.getByRole('button', { name: 'Pause', exact: true });
  if (await pause.isVisible().catch(() => false)) {
    await pause.click();
    pass(`${viewportName} editor Play/Pause toggled`);
  } else {
    pass(`${viewportName} editor Play control is present`);
  }

  await page.getByRole('button', { name: 'Skip to next clip' }).click();
  await page.getByRole('button', { name: 'Previous clip' }).click();
  pass(`${viewportName} editor Skip/Prev clicked`);

  const stop = page.getByRole('button', { name: /stop/i });
  if (await stop.isVisible().catch(() => false)) {
    await stop.click();
    pass(`${viewportName} editor Stop clicked`);
  }

  await page.getByRole('button', { name: 'AirPlay and TV casting help' }).click();
  await page.getByRole('button', { name: 'Close AirPlay help' }).click();
  pass(`${viewportName} AirPlay tip opened and closed`);

  await page.getByRole('button', { name: 'Toggle TV mode' }).click();
  await page.getByRole('button', { name: 'Exit TV' }).click();
  pass(`${viewportName} TV Mode entered and exited`);
}

const browser = await chromium.launch({ headless: true });
try {
  const setupPage = await browser.newPage();
  const hourId = await firstPublicHourId(setupPage);
  await setupPage.close();
  if (!hourId) {
    fail('Could not find a public hour id from the home catalog. Set HOUR_ID if needed.');
  }

  for (const viewport of viewports) {
    const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
    await checkHome(page, viewport.name);
    if (hourId) {
      await checkHour(page, hourId, viewport.name);
      await checkEditor(page, hourId, viewport.name);
    }
    if (viewport.name === 'desktop') {
      await checkStaticRoutes(page);
    }
    await page.close();
  }
} finally {
  await browser.close();
}

if (failures.length) {
  console.error(`\n${failures.length} QA check(s) failed`);
  process.exit(1);
}

console.log('\nAll preview QA checks passed');
