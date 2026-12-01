/**
 * Photographs, plans and imagined views on the Result (sessions 055 and 057). 2A Percy St opens on the 1911 plan; the
 * row of years under the frame chooses the 1931-35 plan, the 1939 photograph or today's photograph. An imagined view
 * is never in the frame: it is the postcard "As it may have looked", directly under the years. Screenshots:
 * e2e/output/photos-*.png. Run after `npm run build`: `npx playwright test -c playwright.lotcheck.config.ts photos`.
 * No sleeps: each step waits for a data attribute.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const OUT = 'e2e/output';
mkdirSync(OUT, { recursive: true });

const PERCY_LOT = '5451729';
/** 481 Queen St E and 68 Sumach St: industrial use is lettered next to it, not on it. */
const NEXT_DOOR_LOT = '10645253';
/** 153 Old Foundry Rd: the plans do not cover it. */
const NOT_COVERED_LOT = '10627008';

test.use({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });

const years = (page: Page) => page.getByRole('radiogroup', { name: 'Years' });
const frame = (page: Page) => page.getByTestId('lc-frame');
const caption = (page: Page) => page.getByTestId('lc-caption');

/** Everything the record says: the tag, the inscription, the sentences, the rows. It must not change with the year. */
async function record(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [
      '[data-testid="lc-tag"]',
      '[data-testid="lc-ins-lead"]',
      '[data-testid="lc-ins-name"]',
      '[data-testid="lc-ins-foot"]',
      '[data-testid="lc-sentence"]',
      '[data-testid="lc-row"]',
      '[data-testid="lc-provenance"]',
    ].flatMap((s) => [...document.querySelectorAll(s)].map((e) => (e.textContent ?? '').trim())),
  );
}

async function open(page: Page, lot = PERCY_LOT) {
  await page.goto(`/lot/${lot}`);
  await expect(frame(page)).toHaveAttribute('data-ready', 'true');
}

test('the first plan is what a visitor sees first, with nothing imagined in the frame', async ({ page }) => {
  await open(page);
  await expect(frame(page)).toHaveAttribute('data-layer', 'fip_v3_1911_229');
  await expect(years(page).getByRole('radio', { name: /^1911 / })).toBeChecked();
  await expect(caption(page)).toHaveText('The 1911 plan, as digitized.');
  // The lot is outlined, over the picture.
  await expect(page.getByTestId('lc-outline')).toBeVisible();
  await expect(page.locator('.lc-pictures image.lc-scan')).toHaveCount(1);
  // The years: the plans, 1939, Today; each with its year large and a plain label under it.
  await expect(years(page).locator('.lc-stop-year')).toHaveText(['1911', '1931-35', '1939', 'Today']);
  await expect(years(page).locator('.lc-stop-label')).toHaveText(['fire-insurance plan', 'fire-insurance plan', 'aerial photograph', 'aerial photograph']);
  // No imagined view is a stop, and none is drawn in the frame.
  await expect(page.getByRole('radio', { name: /magined/ })).toHaveCount(0);
  await expect(page.locator('.lc-imagined-image')).toHaveCount(0);
  await page.waitForLoadState('networkidle');
  await expect(page.locator('[href*="topdown"]')).toHaveCount(0);
});

test('every year: the picture and the caption change, the record does not', async ({ page }) => {
  await open(page);
  const before = await record(page);
  expect(before.length).toBeGreaterThan(5);
  const stops = [
    { label: '1911', key: 'fip_v3_1911_229', caption: 'The 1911 plan, as digitized.', announce: 'Now showing the 1911 plan', slug: 'plan-1911' },
    { label: '1931-35', key: 'fip_v3_1935_229', caption: 'The 1931-35 plan, as digitized.', announce: 'Now showing the 1931-35 plan', slug: 'plan-1935' },
    { label: '1939', key: 'photo:aerial-1939', caption: '1939 aerial photograph, City of Toronto, placed approximately.', announce: 'Now showing the 1939 aerial photograph, placed approximately', slug: 'photo-1939' },
    { label: 'Today', key: 'today', caption: '2025 aerial photograph, City of Toronto.', announce: 'Now showing the 2025 aerial photograph of today', slug: 'today' },
  ];
  const outline = await page.getByTestId('lc-outline').getAttribute('d');
  for (const s of stops) {
    await years(page).getByRole('radio', { name: new RegExp(`^${s.label} `) }).check();
    await expect(frame(page)).toHaveAttribute('data-layer', s.key);
    await expect(frame(page)).toHaveAttribute('data-layer-ready', 'true');
    await expect(caption(page)).toHaveText(s.caption);
    // The first plan is already chosen, so only the others are announced.
    if (s.key !== 'fip_v3_1911_229') await expect(page.getByTestId('lc-announce')).toHaveText(s.announce);
    // Under reduced motion the old picture is gone at once.
    await expect(page.locator('.lc-pictures > svg')).toHaveCount(1);
    expect(await page.getByTestId('lc-outline').getAttribute('d'), `${s.label} keeps the outline`).toBe(outline);
    expect(await record(page), `${s.label} keeps the record`).toEqual(before);
    await page.getByTestId('lc-compare').screenshot({ path: `${OUT}/photos-${s.slug}-desktop.png` });
  }
  // The 1939 photograph carries the City's caveat on the frame, beside the lot outline.
  await years(page).getByRole('radio', { name: /^1939 / }).check();
  await expect(page.getByTestId('lc-approximate')).toHaveText('The 1939 photograph is placed approximately.');
  await expect(frame(page)).toHaveAttribute('data-now', 'photo');
  await expect(page.getByTestId('lc-image-frame')).toHaveAttribute('href', '/lotcheck/aerial/aerial-1939.jpg');
  await years(page).getByRole('radio', { name: /^Today / }).check();
  await expect(page.getByTestId('lc-image-frame')).toHaveAttribute('href', '/lotcheck/aerial/today-2025.jpg');
  await expect(page.getByTestId('lc-approximate')).toHaveCount(0);
});

test('photographs are not asked for before the plan tile, and the Landing never asks for them', async ({ page }) => {
  const seen: Array<{ url: string; t: number }> = [];
  const t0 = Date.now();
  page.on('request', (r) => seen.push({ url: r.url(), t: Date.now() - t0 }));
  await page.goto('/');
  await expect(page.getByTestId('lc-fact')).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(seen.filter((r) => /\/lotcheck\/(aerial|imagined)\//.test(r.url)), 'the Landing asks for no picture, no index').toEqual([]);
  await expect(page.getByTestId('lc-shows')).toHaveText('Each dig shows the old plan, a 1939 aerial photograph, and a photograph of what stands there today.');
  seen.length = 0;
  await open(page);
  await expect.poll(() => seen.some((r) => /today-2025\.jpg$/.test(r.url))).toBe(true);
  const firstTile = seen.find((r) => /\/data\/tiles\/[^/]+\.jpg$/.test(r.url));
  const firstPhoto = seen.find((r) => /\/lotcheck\/(aerial|imagined)\/[^/]+\.jpg$/.test(r.url));
  expect(firstTile).toBeDefined();
  expect(firstPhoto).toBeDefined();
  expect((firstPhoto as { t: number }).t).toBeGreaterThanOrEqual((firstTile as { t: number }).t);
  // Only what the visitor can see (or the lens needs) is asked for: not the 1939 photograph, and never a top-down view.
  expect(seen.filter((r) => /aerial-1939|-topdown\.jpg/.test(r.url))).toEqual([]);
  const street = seen.find((r) => /-street\.jpg$/.test(r.url));
  if (street) expect(street.t).toBeGreaterThanOrEqual((firstTile as { t: number }).t);
  // Choosing 1939 asks for it then.
  await years(page).getByRole('radio', { name: /^1939 / }).check();
  await expect.poll(() => seen.some((r) => /aerial-1939\.jpg$/.test(r.url))).toBe(true);
});

test('a lot with industrial use only next to it has no imagined view, and a lot the plans do not cover has none', async ({ page }) => {
  await open(page, NEXT_DOOR_LOT);
  await expect(page.getByTestId('lc-tag')).toHaveText('Industrial use recorded next to this lot');
  await expect(page.getByRole('radio', { name: /magined/ })).toHaveCount(0);
  await expect(years(page).getByRole('radio', { name: /^1939 / })).toBeVisible();
  await expect(page.getByTestId('lc-imagined')).toHaveCount(0);
  await page.goto(`/lot/${NOT_COVERED_LOT}`);
  await expect(page.getByTestId('lc-tag')).toHaveText('Not covered yet');
  await expect(page.getByTestId('lc-imagined')).toHaveCount(0);
  await expect(page.getByRole('radio', { name: /magined/ })).toHaveCount(0);
});

test('"As it may have looked" sits directly under the years, on the record sheet: the postcard, its caption, the larger picture, Escape and focus', async ({ page }) => {
  await open(page);
  const section = page.getByTestId('lc-imagined');
  await expect(section.getByRole('heading', { name: 'As it may have looked' })).toBeVisible();
  // On the sheet, directly under the frame's caption (requirement 13.10; session 058: the years are above the frame).
  await expect(page.getByTestId('lc-record').getByTestId('lc-imagined')).toHaveCount(1);
  const captionBox = (await page.getByTestId('lc-caption').boundingBox()) as { y: number; height: number };
  const sectionBox = (await section.boundingBox()) as { y: number };
  expect(sectionBox.y).toBeGreaterThanOrEqual(captionBox.y + captionBox.height);
  expect(sectionBox.y - (captionBox.y + captionBox.height)).toBeLessThan(220);
  const card = page.getByTestId('lc-postcard');
  await expect(card).toHaveCount(1);
  await expect(page.getByTestId('lc-postcard-caption')).toHaveText('The coal and wood yard of J. W. Corson & Co. Imagined from the 1911 plan. Not a photograph.');
  const image = page.getByTestId('lc-postcard-image');
  await expect(image).toHaveAttribute('src', '/lotcheck/imagined/coal-yard-street.jpg');
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBe(1200);
  // The picture is shown whole at a good size: its box has the picture's own proportions.
  const box = (await image.boundingBox()) as { width: number; height: number };
  expect(box.width / box.height).toBeCloseTo(1200 / 800, 1);
  expect(box.width).toBeGreaterThanOrEqual(500);
  await image.evaluate((el: HTMLImageElement) => el.decode());
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.screenshot({ path: `${OUT}/photos-postcard-desktop.png` });
  const opener = page.getByTestId('lc-postcard-open');
  await opener.click();
  const dialog = page.getByTestId('lc-dialog');
  await expect(dialog).toBeVisible();
  await expect(page.getByTestId('lc-dialog-caption')).toHaveText('The coal and wood yard of J. W. Corson & Co. Imagined from the 1911 plan. Not a photograph.');
  const large = (await page.getByTestId('lc-dialog-image').boundingBox()) as { width: number; height: number };
  expect(large.width).toBeGreaterThan(box.width);
  expect(large.width / large.height).toBeCloseTo(1200 / 800, 1);
  await page.screenshot({ path: `${OUT}/photos-dialog-desktop.png` });
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
  // The button closes it too.
  await opener.click();
  await page.getByTestId('lc-dialog-close').click();
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test('the postcard is not asked for before the plan tile, and it has no tilt under reduced motion', async ({ page }) => {
  const seen: Array<{ url: string; t: number }> = [];
  const t0 = Date.now();
  page.on('request', (r) => seen.push({ url: r.url(), t: Date.now() - t0 }));
  await open(page);
  // The picture is lazy: it is asked for when the card comes into view, and never before the plan tile.
  await page.getByTestId('lc-postcard').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('lc-postcard-image')).toBeVisible();
  await expect.poll(() => seen.some((r) => /coal-yard-street\.jpg$/.test(r.url))).toBe(true);
  const tile = seen.find((r) => /\/data\/tiles\/[^/]+\.jpg$/.test(r.url));
  const street = seen.find((r) => /coal-yard-street\.jpg$/.test(r.url));
  expect(street).toBeDefined();
  expect((street as { t: number }).t).toBeGreaterThanOrEqual((tile as { t: number }).t);
  expect(await page.getByTestId('lc-postcard').evaluate((el) => getComputedStyle(el).transform)).toBe('none');
});

test.describe('the postcard with motion', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('is tilted about one degree and straightens on hover', async ({ page }) => {
    await open(page);
    const card = page.getByTestId('lc-postcard');
    await card.scrollIntoViewIfNeeded();
    const angle = () => card.evaluate((el) => {
      const m = getComputedStyle(el).transform.match(/matrix\(([^,]+), ([^,]+),/);
      return m ? Math.round(Math.atan2(Number(m[2]), Number(m[1])) * (180 / Math.PI) * 10) / 10 : 0;
    });
    expect(await angle()).toBe(1);
    await card.hover();
    await expect.poll(angle).toBe(0);
  });
});

test('the years work by keyboard: arrow keys move through them, and each is announced', async ({ page }) => {
  await open(page);
  const first = years(page).getByRole('radio', { name: /^1911 / });
  await first.focus();
  await page.keyboard.press('ArrowRight');
  await expect(frame(page)).toHaveAttribute('data-year', 'fip_v3_1935_229');
  await expect(page.getByTestId('lc-announce')).toHaveText('Now showing the 1931-35 plan');
  await page.keyboard.press('ArrowDown');
  await expect(frame(page)).toHaveAttribute('data-year', 'photo:aerial-1939');
  await page.keyboard.press('ArrowLeft');
  await expect(frame(page)).toHaveAttribute('data-year', 'fip_v3_1935_229');
});

test.describe('the crossfade, with motion', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('choosing a year fades the new picture in over the old one in 400 ms, and the old one is dropped after', async ({ page }) => {
    await open(page);
    // Load the 1931-35 tile first, so the decode does not hold the page up while the fade is measured.
    await years(page).getByRole('radio', { name: /^1931-35 / }).check();
    await expect(frame(page)).toHaveAttribute('data-layer-ready', 'true');
    await expect(page.locator('.lc-pictures > svg')).toHaveCount(1);
    // Choose the 1911 plan inside the page, then read the animations a few frames later (React puts the new picture over the old one).
    const fade = await page.evaluate(async () => {
      (document.querySelector('[data-testid="lc-year-fip_v3_1911_229"]') as HTMLInputElement).click();
      await new Promise((r) => setTimeout(r, 60));
      const a = document.getAnimations().find((x) => (x as CSSAnimation).animationName === 'lc-fade-in' && (x.effect as KeyframeEffect | null)?.target?.classList.contains('lc-picture'));
      return a ? { duration: Number(a.effect?.getComputedTiming().duration), pictures: document.querySelectorAll('.lc-pictures > svg').length } : null;
    });
    expect(fade).toEqual({ duration: 400, pictures: 2 });
    await expect(page.locator('.lc-pictures > svg')).toHaveCount(1);
  });
});

test.describe('the dig carries a small imagined picture at the layer that letters the use', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('the 1911 slip has a 96 px thumbnail labelled imagined; the others do not; the slip words are unchanged', async ({ page }) => {
    const seen: string[] = [];
    page.on('request', (r) => seen.push(r.url()));
    await page.addInitScript(() => {
      (window as unknown as { __buriedDigHold: number }).__buriedDigHold = 2;
    });
    await page.goto('/');
    await expect(page.getByTestId('lc-fact')).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(seen.filter((u) => /\/lotcheck\/imagined\//.test(u)), 'nothing imagined is asked for before the visitor digs').toEqual([]);
    await page.getByTestId('lc-address').fill('2A Percy St');
    await page.getByTestId('lc-address').press('Enter');
    const dig = page.getByTestId('dig');
    await expect(dig).toHaveAttribute('data-held', 'true');
    await expect(dig).toHaveAttribute('data-active-mark', '2');
    const slips = page.getByTestId('dig-slip');
    await expect(slips.nth(2)).toHaveText('Coal & Wood Yard, J. W. Corson & Co.');
    const thumb = slips.nth(2).getByTestId('dig-thumb');
    await expect(thumb).toHaveAttribute('data-label', 'imagined');
    const img = thumb.locator('img');
    await expect(img).toHaveAttribute('src', '/lotcheck/imagined/coal-yard-street.jpg');
    await expect(img).toHaveAttribute('alt', /Imagined from the 1911 plan\. Not a photograph\.$/);
    expect((await img.boundingBox())?.width).toBe(96);
    await expect(slips.nth(1)).toHaveText('Coal & Wood Yard, Northern Fuels Co.');
    await expect(slips.nth(0).getByTestId('dig-thumb')).toHaveCount(0);
    await expect(slips.nth(1).getByTestId('dig-thumb')).toHaveCount(0);
    // The watchman is not shown during the dig (requirement 14.1).
    await expect(page.getByTestId('lc-watchman')).toHaveCount(0);
    await page.screenshot({ path: `${OUT}/photos-dig-thumb-desktop.png` });
  });
});

test('the Sources page lists the aerial photographs, the imagined views and the watchman', async ({ page }) => {
  await page.goto('/sources');
  const aerial = page.getByTestId('sources-aerial');
  await expect(aerial.getByRole('heading', { name: 'Aerial photographs' })).toBeVisible();
  await expect(page.getByTestId('aerial-today-2025')).toContainText('Open Government Licence - Toronto');
  await expect(page.getByTestId('aerial-today-2025')).toContainText('Contains information licensed under the Open Government Licence - Toronto.');
  await expect(page.getByTestId('aerial-aerial-1939').getByTestId('aerial-caveat')).toContainText('not orthorectified');
  await expect(page.getByTestId('aerial-aerial-1939')).toContainText('1939 aerial photograph, City of Toronto');
  const imagined = page.getByTestId('sources-imagined');
  await expect(imagined).toContainText('decoration and illustration, not evidence');
  await expect(page.getByTestId('imagined-list').locator('li')).toHaveCount(9);
  await expect(page.getByTestId('imagined-coal-yard')).toContainText('The coal and wood yard of J. W. Corson & Co.');
  await expect(page.getByText('the spade and the watchman are illustrations made with an image model')).toBeVisible();
  await aerial.scrollIntoViewIfNeeded();
  const crop = page.getByTestId('aerial-today-2025').locator('img');
  await crop.scrollIntoViewIfNeeded();
  await expect.poll(() => crop.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBe(1680);
  await crop.evaluate((el: HTMLImageElement) => el.decode());
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.screenshot({ path: `${OUT}/photos-sources-desktop.png` });
});

test('phone: the years fit on one line, every stop is 44 px, nothing scrolls sideways', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 2000 }, deviceScaleFactor: 1, hasTouch: true, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await open(page);
  const sizes = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.lc-stop')].map((e) => ({ h: e.getBoundingClientRect().height, w: e.getBoundingClientRect().width, top: Math.round(e.getBoundingClientRect().top) })));
  expect(sizes.length).toBe(4);
  for (const s of sizes) {
    expect(s.h).toBeGreaterThanOrEqual(44);
    expect(s.w).toBeGreaterThanOrEqual(44);
  }
  // One line: every stop starts at the same height.
  expect(new Set(sizes.map((s) => s.top)).size).toBe(1);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBe(0);
  await page.screenshot({ path: `${OUT}/photos-phone-result.png` });
  await years(page).getByRole('radio', { name: /^Today / }).check();
  await expect(frame(page)).toHaveAttribute('data-layer-ready', 'true');
  await page.getByTestId('lc-compare').screenshot({ path: `${OUT}/photos-phone-today.png` });
  writeFileSync(`${OUT}/photos-phone-sizes.json`, `${JSON.stringify(sizes)}\n`);
  await context.close();
});
