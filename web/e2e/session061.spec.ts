/**
 * Session 061, the punch list after the map: the opening view, the crossfade, the lens on touch, double tap and
 * "Back to the block", sound across pages, the watchman's slip on scroll, the fog line and the lit lots' targets.
 * Screenshots go to `e2e/output/map-*.png`.
 */
import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

const OUT = 'e2e/output';
mkdirSync(OUT, { recursive: true });

const SIZES = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'phone', width: 390, height: 844 },
] as const;

const PERCY = '5451729';

type Rect = { x: number; y: number; width: number; height: number };

/** Every animation that ends has ended. */
async function finite(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const all = document.getAnimations().filter((a) => (a.effect?.getComputedTiming().iterations ?? 1) !== Infinity);
    await Promise.all(all.map((a) => a.finished.catch(() => undefined)));
  });
}

/** The plans' block on screen, relative to the view, as the page reports it. */
async function blockPx(view: Locator): Promise<{ minX: number; minY: number; maxX: number; maxY: number }> {
  const raw = (await view.getAttribute('data-block-px')) ?? '';
  const [minX, minY, maxX, maxY] = raw.split(' ').map(Number) as [number, number, number, number];
  return { minX, minY, maxX, maxY };
}

async function openMap(page: Page, url = '/map'): Promise<Locator> {
  await page.goto(url);
  const view = page.getByTestId('map-view');
  await expect(view).toHaveAttribute('data-ready', 'true');
  await expect(view).not.toHaveAttribute('data-block-px', '');
  return view;
}

for (const size of SIZES) {
  test.describe(`${size.name} ${size.width} by ${size.height}`, () => {
    test.use({ viewport: { width: size.width, height: size.height }, hasTouch: size.name === 'phone' });

    test('the map opens on the block, in a tall frame, with the card clear of it', async ({ page }) => {
      const view = await openMap(page);
      const vb = (await view.boundingBox()) as Rect;
      const top = await page.evaluate(() => {
        const el = document.querySelector('[data-testid="map-view"]') as HTMLElement;
        const scroller = el.closest('.page-scroll') as HTMLElement | null;
        return el.getBoundingClientRect().top + (scroller?.scrollTop ?? 0);
      });
      if (size.name === 'desktop') {
        expect(vb.height).toBeGreaterThanOrEqual(519);
        expect(Math.abs(vb.height - Math.max(520, size.height - top - 24))).toBeLessThanOrEqual(2);
      } else {
        expect(vb.height).toBeGreaterThanOrEqual(0.6 * size.height - 1);
      }
      const b = await blockPx(view);
      const shorter = Math.min(vb.width, vb.height);
      const fills = Math.max((b.maxX - b.minX) / vb.width, (b.maxY - b.minY) / vb.height);
      expect(fills, `block ${JSON.stringify(b)} in ${vb.width} by ${vb.height}`).toBeGreaterThan(0.7);
      expect(Math.max(b.maxX - b.minX, b.maxY - b.minY)).toBeGreaterThan(0.7 * shorter);
      const card = (await page.getByTestId('map-card').boundingBox()) as Rect;
      const blockAbs = { minX: vb.x + b.minX, minY: vb.y + b.minY, maxX: vb.x + b.maxX, maxY: vb.y + b.maxY };
      const overlaps = card.x < blockAbs.maxX && card.x + card.width > blockAbs.minX && card.y < blockAbs.maxY && card.y + card.height > blockAbs.minY;
      expect(overlaps, 'the count card does not cover the block').toBe(false);
      if (size.name === 'phone') {
        const fold = page.getByTestId('map-card-fold');
        await expect(fold).toHaveAttribute('aria-expanded', 'false');
        await expect(page.locator('.map-legend')).toBeHidden();
        await fold.click();
        await expect(page.locator('.map-legend')).toBeVisible();
        await fold.click();
      } else {
        await expect(page.getByTestId('map-card-fold')).toBeHidden();
        await expect(page.locator('.map-legend')).toBeVisible();
      }
      await finite(page);
      await page.screenshot({ path: `${OUT}/map-open-${size.name}.png` });
    });

    test('a change of year crossfades in 400 ms, and cuts under reduced motion', async ({ page }) => {
      await openMap(page);
      await page.getByTestId('map-year-plan-1931-35').check({ force: true });
      await expect(page.getByTestId('map-fade')).toBeAttached();
      const timing = await page.evaluate(() => {
        const el = document.querySelector('[data-testid="map-fade"]');
        const a = el?.getAnimations()[0];
        return a ? Number(a.effect?.getComputedTiming().duration) : null;
      });
      expect(timing).toBe(400);
      await expect(page.getByTestId('map-fade')).toHaveCount(0, { timeout: 2000 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.getByTestId('map-year-today').check({ force: true });
      await expect(page.getByTestId('map-view')).toHaveAttribute('data-year', 'today');
      await expect(page.getByTestId('map-fade')).toHaveCount(0);
    });

    test('touch: press and hold shows the lens and it follows; a quick drag pans; a double tap zooms', async ({ page }) => {
      test.skip(size.name !== 'phone', 'touch on the phone');
      const view = await openMap(page);
      await expect(page.getByTestId('map-lede-touch')).toHaveText('Press and hold for the lantern.');
      const vb = (await view.boundingBox()) as Rect;
      const cdp = await page.context().newCDPSession(page);
      const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', pts: Array<{ x: number; y: number }>) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
      const x = vb.x + vb.width / 2;
      const y = vb.y + vb.height / 2;
      const before = await view.getAttribute('data-block-px');
      // Hold still: the lens, then it follows the finger, then it goes on release.
      await touch('touchStart', [{ x, y }]);
      await page.waitForTimeout(450);
      await expect(page.getByTestId('map-lens')).toBeVisible();
      const at1 = (await page.getByTestId('map-lens').boundingBox()) as Rect;
      await touch('touchMove', [{ x: x + 40, y: y + 30 }]);
      await expect.poll(async () => ((await page.getByTestId('map-lens').boundingBox()) as Rect).x).toBeGreaterThan(at1.x + 30);
      expect(await view.getAttribute('data-block-px'), 'the hold does not pan').toBe(before);
      await finite(page);
      await page.screenshot({ path: `${OUT}/map-hold-${size.name}.png` });
      await touch('touchEnd', []);
      await expect(page.getByTestId('map-lens')).toHaveCount(0);
      await expect(page).toHaveURL(/\/map$/);
      // A drag that moves at once pans and shows no lens.
      await touch('touchStart', [{ x, y }]);
      for (let i = 1; i <= 5; i++) await touch('touchMove', [{ x: x - 12 * i, y }]);
      await touch('touchEnd', []);
      await expect(page.getByTestId('map-lens')).toHaveCount(0);
      expect(await view.getAttribute('data-block-px')).not.toBe(before);
      // A double tap in the fog zooms in about the point; "Back to the block" brings the opening view back.
      const s0 = Number(await view.getAttribute('data-scale'));
      const tx = vb.x + vb.width - 12;
      const ty = vb.y + 70;
      for (let i = 0; i < 2; i++) {
        await touch('touchStart', [{ x: tx, y: ty }]);
        await touch('touchEnd', []);
        await page.waitForTimeout(80);
      }
      await expect.poll(async () => Number(await view.getAttribute('data-scale'))).toBeGreaterThan(s0 * 1.3);
      await expect(page.getByTestId('map-back')).toBeVisible();
    });

    test('a double click zooms in about the point, and "Back to the block" returns to the opening view', async ({ page }) => {
      const view = await openMap(page);
      await expect(page.getByTestId('map-back')).toHaveCount(0);
      const opening = await view.getAttribute('data-block-px');
      const s0 = Number(await view.getAttribute('data-scale'));
      const vb = (await view.boundingBox()) as Rect;
      if (size.name === 'desktop') {
        await page.mouse.dblclick(vb.x + vb.width - 30, vb.y + 30);
        await expect.poll(async () => Number(await view.getAttribute('data-scale'))).toBeGreaterThan(s0 * 1.3);
      } else {
        await page.getByTestId('map-zoom-in').click();
        await page.getByTestId('map-zoom-in').click();
      }
      await expect(page.getByTestId('map-back')).toBeVisible();
      await page.screenshot({ path: `${OUT}/map-back-${size.name}.png` });
      await page.getByTestId('map-back').click();
      await expect(page.getByTestId('map-back')).toHaveCount(0);
      await expect.poll(() => view.getAttribute('data-block-px')).toBe(opening);
    });

    test('the dig ends on the Result without a page load, and the lot check links move in place', async ({ page }) => {
      await page.goto('/');
      await expect(page.getByTestId('lc-fact')).toBeVisible();
      await page.evaluate(() => ((window as unknown as { __samePage: number }).__samePage = 1));
      const same = () => page.evaluate(() => (window as unknown as { __samePage?: number }).__samePage === 1);
      const asked = () => page.evaluate(() => (window as unknown as { __buriedSounds?: string[] }).__buriedSounds ?? []);
      await page.getByTestId('lc-address').fill('2A Percy St');
      await page.getByTestId('lc-address').press('Enter');
      await expect(page.getByTestId('dig')).toBeVisible();
      await page.getByTestId('dig-skip').click();
      await expect(page).toHaveURL(new RegExp(`/lot/${PERCY}$`));
      await expect(page.getByTestId('lc-title')).toBeVisible();
      expect(await same(), 'no page load between the dig and the Result').toBe(true);
      await expect(page).toHaveTitle(/Percy St/);
      await expect(page.getByTestId('lc-title')).toBeFocused();
      expect(await page.evaluate(() => (document.querySelector('.page-scroll') as HTMLElement).scrollTop)).toBe(0);
      // The stamp is asked for on the same page the visitor pressed on, so it can sound.
      await expect.poll(asked, { timeout: 4000 }).toContain('stamp');
      // The Result's links to the map and back to the Landing move in place too.
      await page.getByTestId('lc-on-map').click();
      await expect(page).toHaveURL(new RegExp(`/map\\?lot=${PERCY}$`));
      await expect(page.getByTestId('map-view')).toHaveAttribute('data-ready', 'true');
      await expect(page.getByTestId('nav-map')).toHaveAttribute('aria-current', 'page');
      expect(await same()).toBe(true);
      await page.goBack();
      await expect(page).toHaveURL(new RegExp(`/lot/${PERCY}$`));
      await expect(page.getByTestId('lc-title')).toBeVisible();
      await page.getByTestId('lc-another').click();
      await expect(page).toHaveURL(/\/#dig$/);
      await expect(page.getByTestId('lc-address')).toBeFocused();
      expect(await same()).toBe(true);
      // Other pages still load in full, and a reload of a Result still works.
      await page.getByTestId('nav-how').click();
      await expect(page).toHaveURL(/\/how$/);
      expect(await same(), 'the How page is a full load').toBe(false);
      await page.goto(`/lot/${PERCY}`);
      await page.reload();
      await expect(page.getByTestId('lc-title')).toBeVisible();
    });

    test('hovering a lit lot on the map asks for the paper sound, at most once per 600 ms', async ({ page }) => {
      test.skip(size.name !== 'desktop', 'hover is for a mouse');
      await openMap(page);
      const asked = () => page.evaluate(() => ((window as unknown as { __buriedSounds?: string[] }).__buriedSounds ?? []).filter((s) => s === 'paper').length);
      const lots = page.getByTestId('map-lot-recorded');
      const a = (await lots.nth(0).boundingBox()) as Rect;
      const b = (await lots.nth(5).boundingBox()) as Rect;
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.move(10, 10);
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      expect(await asked()).toBe(1);
      await page.waitForTimeout(700);
      await page.mouse.move(10, 10);
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      expect(await asked()).toBe(2);
    });

    test('on the Result the watchman’s slip folds after a 200 px scroll; the ghost stays and a tap unfolds it', async ({ page }) => {
      await page.goto(`/lot/${PERCY}`);
      const watchman = page.getByTestId('lc-watchman');
      await expect(page.getByTestId('lc-slip')).toBeVisible();
      await page.waitForTimeout(700);
      const scrollTo = (y: number) => page.evaluate((top) => ((document.querySelector('.page-scroll') as HTMLElement).scrollTop = top), y);
      await scrollTo(150);
      await page.waitForTimeout(100);
      await expect(watchman).toHaveAttribute('data-slip', 'open');
      await scrollTo(260);
      await expect(watchman).toHaveAttribute('data-slip', 'folded');
      await expect(page.getByTestId('lc-watchman-ghost')).toBeVisible();
      await scrollTo(0);
      await page.waitForTimeout(100);
      await expect(watchman).toHaveAttribute('data-slip', 'folded');
      await page.getByTestId('lc-watchman-ghost').click();
      await expect(watchman).toHaveAttribute('data-slip', 'open');
    });

    test('the map’s watchman: after a zoom that leaves the middle in fog he says what fog means', async ({ page }) => {
      const view = await openMap(page);
      await expect(page.getByTestId('lc-slip-text')).toHaveText('Drag to wander. The lit lots have something under them.');
      await view.focus();
      // Move the block off to the side, then zoom in: the middle of the view is fog.
      for (let i = 0; i < (size.name === 'desktop' ? 8 : 4); i++) await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('+');
      await expect(page.getByTestId('lc-slip-text')).toHaveText("Fog means I haven't dug there. Yet.");
      await finite(page);
      await page.screenshot({ path: `${OUT}/map-fog-${size.name}.png` });
    });

    test('every lit lot is at least 44 px to hit at the opening zoom, and its chip says "Click to dig here"', async ({ page }) => {
      await openMap(page);
      const lots = page.getByTestId('map-lot-recorded');
      await expect(lots).toHaveCount(11);
      for (let i = 0; i < 11; i++) {
        const b = (await lots.nth(i).boundingBox()) as Rect;
        expect(Math.min(b.width, b.height), `lit lot ${i}`).toBeGreaterThanOrEqual(43.5);
      }
      await page.locator(`[data-lot="${PERCY}"]`).focus();
      const chip = page.getByTestId('map-chip');
      await expect(chip).toContainText('2A Percy St');
      await expect(chip).toContainText('Coal & Wood Yard');
      await expect(page.getByTestId('map-chip-dig')).toHaveText('Click to dig here');
      await finite(page);
      await page.screenshot({ path: `${OUT}/map-chip-${size.name}.png` });
    });
  });
}
