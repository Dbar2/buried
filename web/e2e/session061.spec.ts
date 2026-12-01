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
  });
}
