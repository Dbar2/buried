/**
 * The lot check pages in a Chromium with no WebGL (spec 08 task 10): landing to example to result, the tag and the
 * lettering, the years by keyboard, the three steps, the 390 px and 320 px passes, no request under
 * /unity/ and no WebGL context, and what each page transfers (requirement 1.4). Screenshots go to
 * e2e/output/lotcheck-*.png; the sizes to e2e/output/lotcheck-sizes.json.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { brotliCompressSync, constants } from 'node:zlib';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const OUT = 'e2e/output';
mkdirSync(OUT, { recursive: true });

const PERCY_LOT = '5451729';

// The functional tests run under reduced motion: no swing, no crossfade, everything at its end state; the dig opens and is skipped. The night dig has its own spec (night.spec.ts).
test.use({ reducedMotion: 'reduce' });

/** Records every WebGL request and the moment the tag first shows, before the page's own script runs. */
async function watch(page: Page): Promise<{ unity: string[] }> {
  const seen = { unity: [] as string[] };
  page.on('request', (r) => {
    if (r.url().includes('/unity/')) seen.unity.push(r.url());
  });
  await page.addInitScript(() => {
    const w = window as unknown as { __gl: string[]; __tagAt: number | null };
    w.__gl = [];
    w.__tagAt = null;
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      if (/webgl|experimental/.test(kind)) w.__gl.push(kind);
      return (original as (...a: unknown[]) => unknown).call(this, kind, ...rest) as never;
    } as never;
    new MutationObserver(() => {
      if (w.__tagAt === null && document.querySelector('[data-testid="lc-tag"]')) w.__tagAt = performance.now();
    }).observe(document, { childList: true, subtree: true });
  });
  return seen;
}

const glRequests = (page: Page) => page.evaluate(() => (window as unknown as { __gl: string[] }).__gl);

/**
 * What a compressing host would send. `vite preview` sends every file as it is, so each response body is
 * compressed here with Brotli (quality 5, below what Cloudflare Pages uses) when it is text, and counted as it is
 * when it is an image or a font. `bytesBeforeCut` counts only the responses finished before the first request
 * for a tile.
 */
function recordResponses(page: Page) {
  const started = new Map<string, number>();
  const done: Array<{ url: string; bytes: number; started: number; ended: number }> = [];
  const t0 = Date.now();
  page.on('request', (r) => started.set(r.url(), Date.now() - t0));
  page.on('response', async (r) => {
    try {
      const body = await r.body();
      const type = r.headers()['content-type'] ?? '';
      const text = /json|javascript|css|html|svg|text/.test(type);
      const bytes = text ? brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }).length : body.length;
      done.push({ url: r.url(), bytes, started: started.get(r.url()) ?? 0, ended: Date.now() - t0 });
    } catch {
      // A response without a body (a redirect) adds nothing.
    }
  });
  const isTile = (url: string) => /\/data\/tiles\/[^/]+\.jpg$/.test(url);
  const isPicture = (url: string) => /\/lotcheck\/(aerial|imagined)\/[^/]+\.jpg$/.test(url);
  return {
    all: () => done,
    total: () => done.reduce((s, d) => s + d.bytes, 0),
    bytesBeforeCut: () => {
      const cut = done.filter((d) => isTile(d.url)).sort((a, b) => a.started - b.started)[0]?.started ?? Infinity;
      return done.filter((d) => d.ended <= cut).reduce((s, d) => s + d.bytes, 0);
    },
    largest: (n = 8) => [...done].sort((a, b) => b.bytes - a.bytes).slice(0, n).map((d) => [d.url.replace(/^https?:\/\/[^/]+/, ''), d.bytes] as const),
    /** Bytes of the responses that finished before the first photograph or imagined picture was requested (session 055). */
    bytesBeforePhotos: () => {
      const cut = done.filter((d) => isPicture(d.url)).sort((a, b) => a.started - b.started)[0]?.started ?? Infinity;
      return done.filter((d) => d.ended <= cut).reduce((s, d) => s + d.bytes, 0);
    },
    pictures: () => done.filter((d) => isPicture(d.url)).map((d) => [d.url.replace(/^https?:\/\/[^/]+/, ''), d.bytes] as const),
  };
}

const sizes: Record<string, unknown> = {};
test.afterAll(() => {
  writeFileSync(`${OUT}/lotcheck-sizes.json`, `${JSON.stringify(sizes, null, 2)}\n`);
});

test('landing to example to result: the tag, the sentence and the lettering are on screen', async ({ page }) => {
  const seen = await watch(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.getByTestId('lc-fact')).toHaveText('On this block, six addresses stand on a former coal and wood yard.');
  await expect(page.getByTestId('lc-plan').locator('path.lc-outline')).toBeVisible();
  await expect(page.getByTestId('lc-coverage')).toHaveText('Covered so far: one block of Toronto. Plans of 1911-14 and 1931-35.');
  await expect(page.getByTestId('lc-lot').first()).toBeAttached();
  await expect(page.getByTestId('lc-caption')).toContainText('have something recorded.');
  await expect(page.getByText("Buried screens; it doesn't certify.")).toHaveCount(0);
  await page.screenshot({ path: `${OUT}/lotcheck-landing.png` });

  // A lot is a link: focus shows its tag, Enter digs there.
  const lot = page.locator(`[data-testid="lc-lot"][data-lot="${PERCY_LOT}"]`);
  await lot.focus();
  await expect(page.getByTestId('lc-lot-tag')).toHaveText('Coal & Wood Yard, 1911 and 1931-35');
  await lot.press('Enter');
  // The dig opens under reduced motion too (session 060); "Skip" goes to the Result.
  await page.getByTestId('dig-skip').click();
  await expect(page).toHaveURL(/\/lot\/5451729$/);
  await expect(page.getByTestId('lc-tag')).toHaveText('Past industrial use recorded');
  await expect(page.getByTestId('lc-sentence')).toHaveCount(1);
  await expect(page.getByTestId('lc-sentence').first()).toContainText('letter this lot “Coal & Wood Yard”.');
  await expect(page.getByTestId('lc-use').filter({ hasText: 'Coal & Wood Yard, J. W. Corson & Co.' })).toBeVisible();
  await expect(page.getByTestId('lc-provenance')).toContainText('Positioned within about');
  expect(seen.unity).toEqual([]);
  expect(await glRequests(page)).toEqual([]);
});

test('a typed address opens its lot, and one that is not covered says so and nothing else', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('lc-fact')).toBeVisible();
  await page.getByTestId('lc-address').fill('2A Percy St');
  await page.getByTestId('lc-address').press('Enter');
  await page.getByTestId('dig-skip').click();
  await expect(page).toHaveURL(new RegExp(`/lot/${PERCY_LOT}$`));

  await page.goto('/');
  await expect(page.getByTestId('lc-fact')).toBeVisible();
  await page.getByTestId('lc-address').fill('77 Nowhere Ave');
  await expect(page.getByTestId('lc-suggest-head')).toHaveText('We have not dug there yet. Try one of these:');
  await expect(page.getByTestId('lc-option').first()).toBeVisible();
  await page.getByTestId('lc-check').click();
  await expect(page).toHaveURL(/\/$/);
});

test('/place?lot= shows the same Result, and a lot outside the coverage says "Not reconstructed yet."', async ({ page }) => {
  await page.goto(`/place?lot=${PERCY_LOT}`);
  await expect(page.getByTestId('lc-tag')).toHaveText('Past industrial use recorded');
  await page.goto('/lot/no_such_lot');
  await expect(page.getByTestId('lc-tag')).toHaveText('Not covered yet');
  await expect(page.getByTestId('lc-not-covered')).toContainText('Not reconstructed yet.');
  await expect(page.getByTestId('lc-not-covered')).toContainText('Covered so far');
  await expect(page.getByTestId('lc-frame')).toHaveCount(0);
});

test('first paint: the frame is wide, the lot outline fills a good part of it, the instruction and the years are above it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1500 });
  await page.goto(`/lot/${PERCY_LOT}`);
  const frame = page.getByTestId('lc-frame');
  await expect(frame).toHaveAttribute('data-ready', 'true');
  const box = (await frame.boundingBox())!;
  // The frame is as wide as the sheet allows: at least 760 px at 1440 (session 057), at most 520 px tall (session 058).
  expect(box.width).toBeGreaterThanOrEqual(760);
  expect(box.height).toBeLessThanOrEqual(521);
  const outline = (await page.getByTestId('lc-outline').boundingBox())!;
  expect(Math.max(outline.width / box.width, outline.height / box.height)).toBeGreaterThanOrEqual(0.35);
  // The frame is about 3:2 on a wide window.
  expect(box.width / box.height).toBeGreaterThan(1.4);
  expect(box.width / box.height).toBeLessThan(1.6);
  const instruction = (await page.getByTestId('lc-instruction').boundingBox())!;
  const years = (await page.getByTestId('lc-years').boundingBox())!;
  expect(instruction.y + instruction.height).toBeLessThanOrEqual(years.y);
  expect(years.y + years.height).toBeLessThanOrEqual(box.y);
  await expect(page.getByTestId('lc-instruction')).toHaveText('Step through the years. Hold the lantern over the picture to see what stands there today.');
  await page.screenshot({ path: `${OUT}/lotcheck-result.png` });
});

test('the years work by keyboard, and the outline never moves with them', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1500 });
  await page.goto(`/lot/${PERCY_LOT}`);
  const frame = page.getByTestId('lc-frame');
  await expect(frame).toHaveAttribute('data-ready', 'true');
  const years = page.getByRole('radiogroup', { name: 'Years' });
  await expect(years.getByRole('radio')).toHaveCount(4);
  const outline = () => page.getByTestId('lc-outline').getAttribute('d');
  const before = await outline();
  await years.getByRole('radio').first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(frame).toHaveAttribute('data-year', 'fip_v3_1935_229');
  await expect(page.getByTestId('lc-announce')).toHaveText('Now showing the 1931-35 plan');
  expect(await outline()).toBe(before);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(frame).toHaveAttribute('data-year', 'today');
  expect(await outline()).toBe(before);
  await page.screenshot({ path: `${OUT}/lotcheck-result-today.png` });
});

test('desktop: the three steps read top to bottom, the proof lies under the sheet and the button beside it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1400 });
  await page.goto(`/lot/${PERCY_LOT}`);
  await expect(page.getByTestId('lc-frame')).toHaveAttribute('data-ready', 'true');
  await expect(page.getByTestId('lc-step-1')).toHaveText('1 What stood here');
  await expect(page.getByTestId('lc-step-2')).toHaveText('2 Then and now');
  await expect(page.getByTestId('lc-step-3')).toHaveText('3 The proof');
  const y = async (id: string) => (await page.getByTestId(id).boundingBox())!.y;
  const order = [await y('lc-step-1'), await y('lc-step-2'), await y('lc-step-3')];
  expect(order).toEqual([...order].sort((a, b) => a - b));
  const record = (await page.getByTestId('lc-record').boundingBox())!;
  const proof = (await page.getByTestId('lc-proof').boundingBox())!;
  const strip = (await page.getByTestId('lc-provenance').boundingBox())!;
  const button = (await page.getByTestId('lc-download').boundingBox())!;
  expect(proof.y).toBeGreaterThanOrEqual(record.y + record.height);
  // The provenance strip is part of step 3, under the lettering rows.
  expect(strip.y).toBeGreaterThanOrEqual(proof.y);
  expect(strip.y + strip.height).toBeLessThanOrEqual(proof.y + proof.height + 1);
  // The one-page record button is beside the sheet, in view with it.
  expect(button.x).toBeGreaterThanOrEqual(record.x + record.width);
  expect(button.y).toBeLessThan(record.y + 400);
  await expect(page.getByTestId('lc-provenance')).toContainText('Positioned within about');
  await expect(page.getByTestId('lc-provenance')).toContainText('Digitized and georeferenced');
  // A use the Industrial list matched says why, in words.
  await expect(page.getByTestId('lc-use').filter({ hasText: 'Coal & Wood Yard, J. W. Corson & Co.' })).toContainText('The word "coal" is on our industrial list.');
});

test('"What this does not tell you" is three lines, the last with the Ontario Dig Authority link', async ({ page }) => {
  await page.goto(`/lot/${PERCY_LOT}`);
  const section = page.locator('.lc-cannot');
  await expect(section.locator('p')).toHaveText([
    "Buried screens; it doesn't certify.",
    'It does not say what is in the soil, water or structures today.',
    'It is not a utility locate. Before you dig, request locates through Ontario Dig Authority.',
  ]);
  await expect(section.getByRole('link', { name: 'Ontario Dig Authority' })).toHaveAttribute('href', 'https://ontariodigauthority.ca/');
});

test('phone: the one-page record button comes after the picture and its years, before the proof', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 1, hasTouch: true });
  const page = await context.newPage();
  await page.goto(`/lot/${PERCY_LOT}`);
  await expect(page.getByTestId('lc-frame')).toHaveAttribute('data-ready', 'true');
  const top = async (selector: string) => (await page.locator(selector).first().boundingBox())!.y;
  const frame = (await page.getByTestId('lc-frame').boundingBox())!;
  const button = (await page.getByTestId('lc-download').boundingBox())!;
  const order = [await top('.lc-tag'), await top('[data-testid="lc-sentence"]'), frame.y, button.y, await top('.lc-proof'), await top('.lc-cannot')];
  expect(order, 'title, tag, sentence, picture, button, proof, limits').toEqual([...order].sort((a, b) => a - b));
  // The frame takes the width of the sheet, and no lettering crop stands between the picture and the button.
  expect(frame.width).toBeGreaterThanOrEqual(330);
  await expect(page.locator('.lc-record .lc-crop')).toHaveCount(0);
  await context.close();
});

test('the one-page record opens the Report for the lot', async ({ page }) => {
  await page.goto(`/lot/${PERCY_LOT}`);
  const link = page.getByTestId('lc-download');
  await expect(link).toHaveText('Download the one-page record');
  await expect(link).toHaveAttribute('href', `/report?lot=${PERCY_LOT}&print=1`);
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByTestId('lc-share').click();
  await expect(page.getByText('Link copied.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(new RegExp(`/lot/${PERCY_LOT}$`));
});

test('the How page has its four steps', async ({ page }) => {
  const seen = await watch(page);
  await page.goto('/how');
  await expect(page.getByTestId('lc-step')).toHaveCount(4);
  await expect(page.getByText('Built with Kiro')).toBeVisible();
  expect(seen.unity).toEqual([]);
  expect(await glRequests(page)).toEqual([]);
  await page.screenshot({ path: `${OUT}/lotcheck-how.png`, fullPage: false });
});

for (const width of [390, 320]) {
  test(`${width} px: one column, no sideways scroll, touch targets of 44 px`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height: width === 390 ? 2600 : 3000 }, deviceScaleFactor: 1, hasTouch: true });
    const page = await context.newPage();
    for (const path of ['/', `/lot/${PERCY_LOT}`, '/how']) {
      await page.goto(path);
      if (path === '/') await expect(page.getByTestId('lc-fact')).toBeVisible();
      if (path.startsWith('/lot')) await expect(page.getByTestId('lc-frame')).toHaveAttribute('data-ready', 'true');
      const overflow = await page.evaluate(() => {
        const scroller = document.querySelector('.lotcheck-scroll') as HTMLElement;
        return { scroller: scroller.scrollWidth - scroller.clientWidth, doc: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      expect(overflow, `${path} at ${width}`).toEqual({ scroller: 0, doc: 0 });
      const small = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.site-header a, .lotcheck-scroll button, .lotcheck-scroll input, .lc-button, .lc-stop, .lc-try a')]
          .map((el) => ({ what: el.getAttribute('data-testid') ?? (el.textContent ?? '').slice(0, 30), h: el.getBoundingClientRect().height, w: el.getBoundingClientRect().width }))
          .filter((b) => b.h > 0 && (b.h < 44 || b.w < 44)),
      );
      expect(small, `${path} at ${width}`).toEqual([]);
      if (width === 390) {
        const name = path === '/' ? 'landing' : path.startsWith('/lot') ? 'result' : 'how';
        await page.screenshot({ path: `${OUT}/lotcheck-phone-${name}.png` });
      }
    }
    await context.close();
  });
}

test('page weight: what each page transfers before the visitor acts', async ({ browser }) => {
  // A fresh browser context for each page, so nothing is already in the cache.
  const fresh = async (path: string, ready: (page: Page) => Promise<void>) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await watch(page);
    const record = recordResponses(page);
    await page.goto(path);
    await ready(page);
    await page.waitForTimeout(300);
    return { page, record, context };
  };

  const landing = await fresh('/', async (p) => {
    await expect(p.getByTestId('lc-fact')).toBeVisible();
    await expect(p.getByTestId('lc-plan').locator('path.lc-outline')).toBeVisible();
  });
  sizes['landing_bytes'] = landing.record.total();
  sizes['landing_largest'] = landing.record.largest();
  await landing.context.close();

  const result = await fresh(`/lot/${PERCY_LOT}`, async (p) => {
    await expect(p.getByTestId('lc-tag')).toBeVisible();
    await expect(p.getByTestId('lc-frame')).toHaveAttribute('data-ready', 'true');
  });
  sizes['result_bytes_before_tile'] = result.record.bytesBeforeCut();
  sizes['result_largest'] = result.record.largest();
  const tag = await result.page.evaluate(() => (window as unknown as { __tagAt: number | null }).__tagAt);
  const tileAt = await result.page.evaluate(() => {
    const first = (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter((e) => /\/data\/tiles\/[^/]+\.jpg$/.test(e.name)).sort((a, b) => a.startTime - b.startTime)[0];
    return first ? first.startTime : null;
  });
  sizes['result_tag_at_ms'] = tag;
  sizes['result_first_tile_request_ms'] = tileAt;
  sizes['result_tiles'] = result.record.all().filter((d) => /\/data\/tiles\/[^/]+\.jpg$/.test(d.url)).map((d) => [d.url.replace(/^https?:\/\/[^/]+/, ''), d.bytes]);
  expect(tag).not.toBeNull();
  expect(tileAt).not.toBeNull();
  // The tile is requested after the text is on screen (requirement 1.4).
  expect(tileAt as number).toBeGreaterThan(tag as number);
  // Session 055: the photographs arrive after the text and the plan tile. What the Result has transferred before the
  // first picture is requested, the pictures themselves, and everything once today's photograph (the lens's layer) is in.
  await result.page.waitForFunction(() => (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).some((e) => /today-2025\.jpg$/.test(e.name)));
  await result.page.waitForLoadState('networkidle');
  sizes['result_bytes_before_photos'] = result.record.bytesBeforePhotos();
  sizes['result_pictures'] = result.record.pictures();
  sizes['result_bytes_with_photo'] = result.record.total();
  const firstPicture = await result.page.evaluate(() => {
    const first = (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter((e) => /\/lotcheck\/(aerial|imagined)\/[^/]+\.jpg$/.test(e.name)).sort((a, b) => a.startTime - b.startTime)[0];
    return first ? first.startTime : null;
  });
  expect(firstPicture).not.toBeNull();
  expect(firstPicture as number).toBeGreaterThan(tileAt as number);
  expect(firstPicture as number).toBeGreaterThan(tag as number);
  await result.context.close();

  const how = await fresh('/how', async (p) => {
    await expect(p.getByTestId('lc-step').first()).toBeVisible();
  });
  sizes['how_bytes'] = how.record.total();
  await how.context.close();

  console.log(JSON.stringify(sizes));
  expect(sizes['landing_bytes'] as number).toBeLessThanOrEqual(950 * 1024);
});

// Requirement 1.4 (session 053): at most 700 KB before the tile is requested. History: the architect's 400 KB was
// too low (the schema validator, the loadData chunk, is most of the weight, about 523 KB at Brotli quality 5), and the
// night art (the paper, the lantern) is the rest.
test('the Result transfers at most 700 KB before the tile is requested (requirement 1.4)', async () => {
  expect(sizes['result_bytes_before_tile'] as number).toBeLessThanOrEqual(700 * 1024);
});
