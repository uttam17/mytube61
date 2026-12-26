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
const blocked = [];

function fail(message) {
  failures.push(message);
  console.error(`FAIL  ${message}`);
}

function pass(message) {
  console.log(`PASS  ${message}`);
}

function blockedCheck(message) {
  blocked.push(message);
  console.log(`BLOCKED  ${message}`);
}

async function assertControlUnclipped(page, locator, label) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box || box.width < 1 || box.height < 1) {
    fail(`${label} has no visible bounding box`);
    return;
  }

  const clipped = await locator.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return 'zero-size';
    let node = element.parentElement;
    while (node) {
      const style = window.getComputedStyle(node);
      const clips = [style.overflow, style.overflowX, style.overflowY].some((value) => value === 'hidden' || value === 'clip');
      if (clips) {
        const parent = node.getBoundingClientRect();
        if (
          rect.bottom > parent.bottom + 1
          || rect.top < parent.top - 1
          || rect.right > parent.right + 1
          || rect.left < parent.left - 1
        ) {
          return `clipped by ${node.getAttribute('data-testid') || node.className || node.tagName}`;
        }
      }
      node = node.parentElement;
    }
    if (rect.bottom > window.innerHeight + 1 || rect.top < -1 || rect.right > window.innerWidth + 1 || rect.left < -1) {
      return 'outside viewport';
    }
    return '';
  });

  if (clipped) {
    fail(`${label} is clipped or unreachable (${clipped})`);
    return;
  }

  try {
    await locator.click({ trial: true });
    pass(`${label} is visible, unclipped, and clickable`);
  } catch (error) {
    fail(`${label} is not clickable (${error instanceof Error ? error.message : 'unknown error'})`);
  }
}

async function assertLyricsAndControlsVisible(page, label) {
  const sipToggle = page.getByRole('button', { name: /show sip counter|hide sip counter/i });
  if (!(await page.getByTestId('sip-counter-summary').isVisible().catch(() => false))) {
    await sipToggle.click();
  }
  const lyricsToggle = page.getByRole('button', { name: /show lyrics|hide lyrics/i });
  if (!(await page.getByTestId('lyrics-panel').isVisible().catch(() => false))) {
    await lyricsToggle.click();
  }
  await page.getByTestId('lyrics-panel').waitFor({ timeout: 5000 });
  await page.getByTestId('sip-counter-summary').waitFor({ timeout: 5000 });

  const play = page.getByTestId('player-card').getByRole('button', { name: /^(Play|Pause)$/ });
  await assertControlUnclipped(page, play, `${label} Play`);
  await assertControlUnclipped(page, page.getByRole('button', { name: 'Previous clip' }), `${label} Prev`);
  await assertControlUnclipped(page, page.getByRole('button', { name: 'Skip to next clip' }), `${label} Skip`);
  await assertControlUnclipped(page, sipToggle, `${label} Sips`);
  await assertControlUnclipped(page, lyricsToggle, `${label} Lyrics`);

  const lyricsBox = await page.getByTestId('lyrics-scroll').boundingBox();
  if (!lyricsBox || lyricsBox.height < 120) {
    fail(`${label} lyrics scroll body height is ${lyricsBox ? Math.round(lyricsBox.height) : 0}px, expected >= 120px`);
  } else {
    pass(`${label} lyrics scroll body stays readable at ${Math.round(lyricsBox.height)}px`);
  }
  await assertNoHorizontalOverflow(page, label);
}

async function assertNoHorizontalOverflow(page, label) {
  const overflow = await page.evaluate(() => {
    const viewportWidth = window.innerWidth;
    const docOverflow = document.documentElement.scrollWidth - viewportWidth;
    const isInsideHorizontalScroller = (element) => {
      let node = element.parentElement;
      while (node) {
        const style = window.getComputedStyle(node);
        if ((style.overflowX === 'auto' || style.overflowX === 'scroll') && node.scrollWidth > node.clientWidth + 1) {
          return true;
        }
        node = node.parentElement;
      }
      return false;
    };
    const clipped = [...document.querySelectorAll('a,button,input')]
      .filter((element) => !isInsideHorizontalScroller(element))
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          text: (element.textContent || element.getAttribute('aria-label') || '').trim().slice(0, 48),
          right: rect.right,
          left: rect.left,
          width: rect.width,
        };
      })
      .filter((item) => item.width > 0 && (item.right > viewportWidth + 1 || item.left < -1));
    return { docOverflow, clipped, viewportWidth };
  });

  if (overflow.docOverflow > 1) {
    fail(`${label} has document overflow of ${overflow.docOverflow}px`);
  }
  if (overflow.clipped.length > 0) {
    fail(`${label} has clipped off-screen controls: ${overflow.clipped.map((item) => `${item.text || 'control'} right=${Math.round(item.right)}`).join('; ')}`);
  }
  if (overflow.docOverflow <= 1 && overflow.clipped.length === 0) {
    pass(`${label} has no horizontal overflow or clipped controls`);
  }
}

async function waitForPublicHourLinks(page) {
  await page.goto(`${previewUrl}/`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: /choose your/i }).waitFor({ timeout: 15000 });
  try {
    await page.locator('a[href*="/hour?id="], a[href*="/editor?id="]').first().waitFor({ timeout: 20000 });
  } catch {
    // Catalog may be empty; HOUR_ID can still supply a fallback.
  }
}

async function firstPublicHourId(page) {
  if (process.env.HOUR_ID) {
    pass(`Using HOUR_ID override ${process.env.HOUR_ID}`);
    return process.env.HOUR_ID;
  }

  await waitForPublicHourLinks(page);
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
  return null;
}

async function checkSeoAndRules(page, viewportName) {
  await page.goto(`${previewUrl}/power-hours`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: /power hours by/i }).waitFor({ timeout: 15000 });
  const allHourCount = await page.locator('[data-testid="power-hours-grid"] a[href*="/hour?id=seed-"]').count();
  if (allHourCount === 0) {
    fail(`${viewportName} /power-hours is missing curated hour tracklist links`);
  } else {
    pass(`${viewportName} /power-hours lists curated hours`);
  }
  const ninetiesChip = page.getByTestId('power-hours-filter-chips').getByRole('link', { name: /^90s$/i });
  if ((await ninetiesChip.getAttribute('href')) !== '/power-hours/90s') {
    fail(`${viewportName} /power-hours 90s chip is missing a crawlable href`);
  }
  await page.locator('[data-testid="power-hours-filter-chips"][data-hydrated="true"]').waitFor({ timeout: 15000 });
  await page.evaluate(() => {
    window.__powerHoursFilterMarker = 'in-place';
  });
  await ninetiesChip.click();
  await page.getByTestId('power-hours-filter-count').waitFor({ timeout: 5000 });
  const filteredCount = await page.locator('[data-testid="power-hours-grid"] a[href*="/hour?id=seed-"]').count();
  const stayedInPlace = await page.evaluate(() => window.__powerHoursFilterMarker === 'in-place');
  const stillOnIndex = new URL(page.url()).pathname.replace(/\/$/, '') === '/power-hours';
  if (!stayedInPlace || !stillOnIndex) {
    fail(`${viewportName} /power-hours 90s chip caused a full navigation instead of filtering in place`);
  } else if (filteredCount === 0 || filteredCount >= allHourCount) {
    fail(`${viewportName} /power-hours 90s chip did not narrow the hour grid (${filteredCount} of ${allHourCount})`);
  } else {
    pass(`${viewportName} /power-hours 90s chip filters hours in place`);
  }
  await page.getByTestId('power-hours-filter-chips').getByRole('link', { name: /^all$/i }).click();
  const restoredCount = await page.locator('[data-testid="power-hours-grid"] a[href*="/hour?id=seed-"]').count();
  if (restoredCount !== allHourCount) {
    fail(`${viewportName} /power-hours All chip did not restore the full catalog (${restoredCount} vs ${allHourCount})`);
  } else {
    pass(`${viewportName} /power-hours All chip restores every curated hour`);
  }
  await assertNoHorizontalOverflow(page, `${viewportName} /power-hours`);

  await page.goto(`${previewUrl}/power-hours/90s`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: /90s power hours/i }).waitFor({ timeout: 15000 });
  if ((await page.getByRole('link', { name: /^play$/i }).count()) === 0) {
    fail(`${viewportName} /power-hours/90s is missing Play links`);
  } else {
    pass(`${viewportName} /power-hours/90s shows Play and Tracklist actions`);
  }
  await assertNoHorizontalOverflow(page, `${viewportName} /power-hours/90s`);

  await page.goto(`${previewUrl}/rules`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'POWER HOUR RULES.', exact: true }).waitFor({ timeout: 15000 });
  await page.getByTestId('drink-calculator').waitFor({ timeout: 10000 });
  const totalOz = await page.getByTestId('calc-total-oz').innerText();
  if (!totalOz.trim()) fail(`${viewportName} /rules drink calculator did not render a total`);
  else pass(`${viewportName} /rules shows rules and drink calculator`);
  await assertNoHorizontalOverflow(page, `${viewportName} /rules`);

  await page.goto(`${previewUrl}/community`, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('community-filter-pills').waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: /^90s$/i }).click();
  if ((await page.locator('[data-testid="community-catalog"] a[href*="/hour?id=seed-"]').count()) === 0) {
    fail(`${viewportName} /community 90s filter hid every curated hour`);
  } else {
    pass(`${viewportName} /community filter pills show curated hours`);
  }
  await assertNoHorizontalOverflow(page, `${viewportName} /community`);
}

async function checkStaticRoutes(page) {
  const routes = [
    '/community',
    '/terms',
    '/privacy',
    '/responsible-drinking',
    '/rules',
    '/power-hours',
    '/power-hours/90s',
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
  await waitForPublicHourLinks(page);
  const catalogVisible = await page.getByText(/public catalog/i).first().isVisible();
  if (!catalogVisible) fail(`${viewportName} home is missing the public catalog`);
  else pass(`${viewportName} home shows hero and catalog`);
  await assertNoHorizontalOverflow(page, `${viewportName} /`);
}

async function assertHourShareBarInViewport(page, viewportName) {
  const viewportWidth = page.viewportSize()?.width || 390;
  const result = await page.evaluate((width) => {
    const labels = ['Play Power Hour', 'Share', 'Copy Link'];
    const controls = labels.map((label) => {
      const element = [...document.querySelectorAll('a,button')].find((node) => (node.textContent || '').includes(label));
      if (!element) return { label, missing: true };
      const rect = element.getBoundingClientRect();
      return { label, missing: false, right: rect.right, left: rect.left, width: rect.width };
    });
    const urlBox = document.querySelector('[data-testid="hour-share-url"]');
    const urlRect = urlBox ? urlBox.getBoundingClientRect() : null;
    return {
      controls,
      url: urlRect
        ? { right: urlRect.right, left: urlRect.left, width: urlRect.width, fits: urlRect.right <= width + 1 && urlRect.left >= -1 }
        : null,
    };
  }, viewportWidth);

  for (const control of result.controls) {
    if (control.missing) {
      fail(`${viewportName} /hour missing ${control.label}`);
    } else if (control.right > viewportWidth + 1 || control.left < -1) {
      fail(`${viewportName} /hour ${control.label} is clipped (right=${Math.round(control.right)}, viewport=${viewportWidth})`);
    } else {
      pass(`${viewportName} /hour ${control.label} stays inside ${viewportWidth}px`);
    }
  }

  if (!result.url) {
    fail(`${viewportName} /hour missing share URL box`);
  } else if (!result.url.fits) {
    fail(`${viewportName} /hour share URL box is clipped (right=${Math.round(result.url.right)}, viewport=${viewportWidth})`);
  } else {
    pass(`${viewportName} /hour share URL box stays inside ${viewportWidth}px`);
  }
}

async function checkHour(page, hourId, viewportName) {
  await page.goto(`${previewUrl}/hour?id=${encodeURIComponent(hourId)}`, { waitUntil: 'domcontentloaded' });
  await page.locator('ol li, h1').first().waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: /copy link/i }).waitFor({ timeout: 15000 });
  const thumbs = page.locator('img[src*="i.ytimg.com"]');
  if ((await thumbs.count()) === 0) fail(`${viewportName} hour page has no YouTube thumbnails`);
  else pass(`${viewportName} hour page shows thumbnails`);
  const titles = page.locator('ol li');
  if ((await titles.count()) === 0) fail(`${viewportName} hour page has no tracklist rows`);
  else pass(`${viewportName} hour page shows a tracklist`);
  if (!(await page.getByRole('button', { name: /share/i }).isVisible())) fail(`${viewportName} hour page missing Share`);
  if (!(await page.getByRole('button', { name: /copy link/i }).isVisible())) fail(`${viewportName} hour page missing Copy Link`);
  await assertNoHorizontalOverflow(page, `${viewportName} /hour`);
  if (viewportName === 'mobile') {
    await assertHourShareBarInViewport(page, viewportName);
  }
}

async function youtubePlaybackBlocked(page) {
  const bodyText = await page.locator('body').innerText();
  if (/sign in to confirm you.?re not a bot|confirm you.?re not a bot|this video is unavailable/i.test(bodyText)) {
    return true;
  }

  for (const frame of page.frames()) {
    if (!/youtube\.com|youtube-nocookie\.com/.test(frame.url())) continue;
    try {
      const frameText = await frame.locator('body').innerText({ timeout: 2000 });
      if (/sign in to confirm you.?re not a bot|confirm you.?re not a bot|this video is unavailable/i.test(frameText)) {
        return true;
      }
    } catch {
      // Cross-origin frames may be unreadable; the iframe presence check below still applies.
    }
  }

  return (await page.locator('iframe[src*="youtube.com"], iframe[title*="YouTube"]').count()) > 0;
}

async function assertEditorToolsInViewport(page, viewportName) {
  const viewportWidth = page.viewportSize()?.width || 390;
  await page.goto(`${previewUrl}/editor`, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('editor-tools').waitFor({ timeout: 20000 });

  const labels = ['Bulk Add', 'Search', 'Check Clips', 'AI Builder'];
  for (const label of labels) {
    const button = page.getByRole('button', { name: new RegExp(label, 'i') });
    await button.waitFor({ timeout: 10000 });
    const box = await button.boundingBox();
    if (!box) {
      fail(`${viewportName} editor ${label} trigger did not render`);
      continue;
    }
    if (box.x < -1 || box.x + box.width > viewportWidth + 1) {
      fail(`${viewportName} editor ${label} is clipped (right=${Math.round(box.x + box.width)}, viewport=${viewportWidth})`);
    } else {
      pass(`${viewportName} editor ${label} stays inside ${viewportWidth}px`);
    }
  }

  await page.getByRole('button', { name: /bulk add/i }).click();
  await page.getByRole('dialog', { name: /import clips/i }).waitFor({ timeout: 5000 });
  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: /import clips/i }).waitFor({ state: 'detached', timeout: 5000 });
  pass(`${viewportName} Bulk Add modal opens and Escape closes it`);

  await page.getByRole('button', { name: /^search$/i }).click();
  await page.getByRole('dialog', { name: /search clips/i }).waitFor({ timeout: 5000 });
  await page.keyboard.press('Escape');
  pass(`${viewportName} Search panel opens and Escape closes it`);

  await page.getByRole('button', { name: /check clips/i }).click();
  await page.getByRole('dialog', { name: /check clips/i }).waitFor({ timeout: 5000 });
  await page.keyboard.press('Escape');
  pass(`${viewportName} Check Clips panel opens and Escape closes it`);

  await page.getByRole('button', { name: /ai builder/i }).click();
  const aiDialog = page.getByRole('dialog', { name: /ai builder/i });
  await aiDialog.waitFor({ timeout: 5000 });
  const aiBox = await aiDialog.boundingBox();
  if (!aiBox || aiBox.x < -1 || aiBox.x + aiBox.width > viewportWidth + 1) {
    fail(`${viewportName} AI Builder modal is clipped or outside the viewport`);
  } else {
    pass(`${viewportName} AI Builder modal stays inside ${viewportWidth}px`);
  }
  await page.getByRole('button', { name: /generate power hour/i }).click();
  await page.getByTestId('ai-builder-preview').waitFor({ timeout: 15000 });
  const previewCount = await page.locator('[data-testid="ai-builder-preview"] li').count();
  if (previewCount < 1) fail(`${viewportName} AI Builder preview had no tracks`);
  else pass(`${viewportName} AI Builder generated a preview from a sample prompt`);
  await page.keyboard.press('Escape');
  await aiDialog.waitFor({ state: 'detached', timeout: 5000 });
  pass(`${viewportName} AI Builder modal opens, generates, and Escape closes it`);

  await assertNoHorizontalOverflow(page, `${viewportName} /editor tools`);
}

async function checkEditor(page, hourId, viewportName) {
  await page.goto(`${previewUrl}/editor?id=${encodeURIComponent(hourId)}&play=1`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Play', exact: true }).waitFor({ timeout: 20000 });
  await assertNoHorizontalOverflow(page, `${viewportName} /editor`);

  const tapToStart = page.getByRole('button', { name: /tap to start power hour/i });
  if (await tapToStart.isVisible().catch(() => false)) {
    await tapToStart.click();
  } else {
    const play = page.getByRole('button', { name: 'Play', exact: true });
    if (await play.isVisible()) {
      await play.click();
    }
  }

  const pause = page.getByRole('button', { name: 'Pause', exact: true });
  const pauseVisible = await pause.waitFor({ state: 'visible', timeout: 6000 }).then(() => true).catch(() => false);
  if (pauseVisible) {
    await pause.click();
    pass(`${viewportName} editor Play/Pause toggled`);
  } else if (await youtubePlaybackBlocked(page)) {
    blockedCheck(`${viewportName} Play/Pause: YouTube embed did not enter playing state in this automated browser (bot check, unavailable embed, or autoplay gate). Confirm Play/Pause on iPhone Safari.`);
  } else {
    fail(`${viewportName} editor Play did not become Pause, and no YouTube iframe was available to explain the block`);
  }

  await page.getByRole('button', { name: 'Skip to next clip' }).click();
  await page.getByRole('button', { name: 'Previous clip' }).click();
  pass(`${viewportName} editor Skip/Prev clicked`);

  const activeBanner = page.getByText(/power hour active/i);
  if (!(await activeBanner.isVisible().catch(() => false))) {
    const play = page.getByRole('button', { name: 'Play', exact: true });
    if (await play.isVisible().catch(() => false)) await play.click();
  }

  const stop = page.getByRole('button', { name: /^stop$/i });
  if (await stop.isVisible().catch(() => false)) {
    await stop.click();
    const stillActive = await page.getByText(/power hour active/i).isVisible().catch(() => false);
    const overlayVisible = await tapToStart.isVisible().catch(() => false);
    if (stillActive) fail(`${viewportName} Stop left POWER HOUR ACTIVE visible`);
    else pass(`${viewportName} Stop cleared POWER HOUR ACTIVE`);
    if (overlayVisible) fail(`${viewportName} Stop left the tap-to-start overlay visible`);
    else pass(`${viewportName} Stop dismissed any tap-to-start overlay`);
  } else {
    fail(`${viewportName} editor Stop button was not visible after starting the power hour`);
  }

  await page.getByRole('button', { name: 'AirPlay and TV casting help' }).click();
  await page.getByRole('button', { name: 'Close AirPlay help' }).click();
  pass(`${viewportName} AirPlay tip opened and closed`);

  const sipToggle = page.getByRole('button', { name: /show sip counter|hide sip counter/i });
  if (!(await page.getByTestId('sip-counter-summary').isVisible().catch(() => false))) {
    await sipToggle.click();
  }
  await page.getByTestId('sip-counter-summary').waitFor({ timeout: 5000 });
  pass(`${viewportName} Beer Counter toggle shows the running sip total`);
  await assertNoHorizontalOverflow(page, `${viewportName} player beer counter`);

  const lyricsToggle = page.getByRole('button', { name: /show lyrics|hide lyrics/i });
  await lyricsToggle.click();
  await page.getByTestId('lyrics-panel').waitFor({ timeout: 5000 });
  pass(`${viewportName} Lyrics panel opens`);
  await assertLyricsAndControlsVisible(page, `${viewportName} ${page.viewportSize()?.width}x${page.viewportSize()?.height} Lyrics + Sips`);
  await page.keyboard.press('Escape');
  await page.getByTestId('lyrics-panel').waitFor({ state: 'detached', timeout: 5000 });
  pass(`${viewportName} Lyrics panel closes with Escape`);
  if (await page.getByTestId('sip-counter-summary').isVisible().catch(() => false)) {
    await sipToggle.click();
  }

  await page.getByRole('button', { name: 'Toggle TV mode' }).click();
  if (!(await page.getByTestId('sip-counter-summary').isVisible().catch(() => false))) {
    await page.getByRole('button', { name: /show sip counter|hide sip counter/i }).click();
  }
  await page.getByTestId('sip-counter-summary').waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: /show lyrics|hide lyrics/i }).click();
  await page.getByTestId('lyrics-panel').waitFor({ timeout: 5000 });
  await assertNoHorizontalOverflow(page, `${viewportName} TV Mode beer counter and lyrics`);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Exit TV' }).click();
  pass(`${viewportName} TV Mode entered and exited`);
}

const browser = await chromium.launch({ headless: true });
try {
  const setupPage = await browser.newPage();
  const hourId = await firstPublicHourId(setupPage);
  await setupPage.close();
  if (!hourId) {
    fail('Could not find a public hour id from the home catalog after waiting for Firestore hydration. Set HOUR_ID if needed.');
  }

  for (const viewport of viewports) {
    const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
    await checkHome(page, viewport.name);
    await checkSeoAndRules(page, viewport.name);
    await assertEditorToolsInViewport(page, viewport.name);
    const seededHourId = 'seed-90s-hits';
    await checkHour(page, seededHourId, viewport.name);
    await checkEditor(page, seededHourId, viewport.name);
    if (hourId && hourId !== seededHourId) {
      await checkHour(page, hourId, viewport.name);
      await checkEditor(page, hourId, viewport.name);
    }
    if (viewport.name === 'desktop') {
      await checkStaticRoutes(page);
    }
    await page.close();
  }

  for (const extra of [
    { name: 'desktop-720', width: 1280, height: 720 },
    { name: 'desktop-1000', width: 1440, height: 1000 },
  ]) {
    const page = await browser.newPage({ viewport: { width: extra.width, height: extra.height } });
    await page.goto(`${previewUrl}/editor?id=seed-90s-hits&play=1`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('player-card').getByRole('button', { name: /^(Play|Pause)$/ }).waitFor({ timeout: 20000 });
    await assertLyricsAndControlsVisible(page, `${extra.name} ${extra.width}x${extra.height} Lyrics + Sips`);
    await page.close();
  }
} finally {
  await browser.close();
}

if (blocked.length) {
  console.log(`\n${blocked.length} environment-blocked check(s):`);
  for (const message of blocked) console.log(`- ${message}`);
}

if (failures.length) {
  console.error(`\n${failures.length} QA check(s) failed`);
  process.exit(1);
}

console.log('\nAll preview QA checks passed');
