/**
 * Session 062: the dig that never opened the Result, its pace and its forgiving end; and the map's polish.
 * Run after `npm run build`: `npx playwright test -c playwright.lotcheck.config.ts session062`. Screenshots go to
 * `e2e/output/dig-end-*.png` and `map-*.png`.
 */
import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const OUT = 'e2e/output';
mkdirSync(OUT, { recursive: true });

const PERCY = '5451729';
const RESULT = new RegExp(`/lot/${PERCY}$`);

/** The maintainer's steps: type "2a p", click the first suggestion, wait 1 s. */
async function digFromSuggestion(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByTestId('lc-fact')).toBeVisible();
  await page.getByTestId('lc-address').click();
  await page.getByTestId('lc-address').pressSequentially('2a p');
  await page.getByTestId('lc-option').first().click();
  await expect(page.getByTestId('dig')).toBeVisible();
  await expect(page.getByTestId('dig-slip').first()).toBeAttached();
  await page.waitForTimeout(1000);
  await page.mouse.move(720, 450);
}

const depthOf = async (page: Page): Promise<number> => Number(await page.getByTestId('dig').getAttribute('data-depth'));

/** Sends wheel notches `spacingMs` apart until the Result opens or `max` have gone; returns how many were sent. */
async function wheelUntilResult(page: Page, delta: number, spacingMs: number, max: number): Promise<number> {
  for (let i = 1; i <= max; i++) {
    if (RESULT.test(page.url())) return i - 1;
    await page.mouse.wheel(0, delta);
    await page.waitForTimeout(spacingMs);
  }
  return RESULT.test(page.url()) ? max : max + 1;
}

test.describe('the dig, driven by the wheel (1440 by 900)', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('notches of 120 at 200 ms: six leave the lantern at or before the first plan, and the Result opens within 40', async ({ page }) => {
    await digFromSuggestion(page);
    for (let i = 0; i < 6; i++) {
      await page.mouse.wheel(0, 120);
      await page.waitForTimeout(200);
    }
    await page.waitForTimeout(800);
    expect(await depthOf(page), 'after six notches').toBeLessThanOrEqual(1.001);
    const sent = await wheelUntilResult(page, 120, 200, 34);
    // The last notches may still be easing down when the loop stops: allow the jolt and the dark beat.
    await expect(page).toHaveURL(RESULT, { timeout: 3000 });
    expect(6 + sent, 'notches sent before the Result opened').toBeLessThanOrEqual(40);
  });

  test('a trackpad flick (small deltas 16 ms apart) ends on the Result', async ({ page }) => {
    await digFromSuggestion(page);
    for (let i = 0; i < 120 && !RESULT.test(page.url()); i++) {
      await page.mouse.wheel(0, 30);
      await page.waitForTimeout(16);
    }
    await expect(page).toHaveURL(RESULT, { timeout: 3000 });
  });

  test('resting at the last plan, "See what stood here" shows, and 4 s later the Result opens by itself', async ({ page }) => {
    await digFromSuggestion(page);
    await page.getByTestId('dig-goto').nth(2).click();
    const dig = page.getByTestId('dig');
    await expect(dig).toHaveAttribute('data-active-mark', '2');
    const see = page.getByTestId('dig-see');
    await expect(see).toBeVisible();
    await expect(see).toHaveText('See what stood here');
    // The button sits under the last slip, not over it.
    const slip = await page.getByTestId('dig-slip').nth(2).boundingBox();
    const btn = await see.boundingBox();
    expect(btn && slip && btn.y >= slip.y + slip.height - 1).toBe(true);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/dig-end-desktop.png` });
    await page.waitForTimeout(2500);
    await expect(page).toHaveURL(/\/$/);
    await expect(page).toHaveURL(RESULT, { timeout: 4000 });
  });

  test('the button ends the dig', async ({ page }) => {
    await digFromSuggestion(page);
    for (let i = 0; i < 18; i++) {
      await page.mouse.wheel(0, 120);
      await page.waitForTimeout(120);
    }
    await expect(page.getByTestId('dig')).toHaveAttribute('data-active-mark', '2');
    await page.getByTestId('dig-see').click({ timeout: 5000 });
    await expect(page).toHaveURL(RESULT, { timeout: 3000 });
  });
});

test.describe('the end of the dig on a phone (390 by 844)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('"See what stood here" takes the place of "Lower it for me", nothing lies over it, and the slip is readable', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('lc-fact')).toBeVisible();
    await page.getByTestId('lc-address').fill('2A Percy St');
    await page.getByTestId('lc-address').press('Enter');
    await expect(page.getByTestId('dig-slip').first()).toBeAttached();
    await page.waitForTimeout(700);
    await page.getByTestId('dig-goto').nth(2).click();
    const see = page.getByTestId('dig-see');
    await expect(see).toBeVisible();
    await page.waitForTimeout(500);
    const onTop = await see.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return hit === el || el.contains(hit);
    });
    expect(onTop).toBe(true);
    // The last slip's words fit inside it (its thumbnail sits above them on a phone).
    const fits = await page.getByTestId('dig-slip').nth(2).evaluate((el) => {
      const text = el.querySelector('.dg-slip-text') as HTMLElement;
      const a = el.getBoundingClientRect();
      const b = text.getBoundingClientRect();
      return b.right <= a.right + 1 && b.left >= a.left - 1 && a.right <= window.innerWidth;
    });
    expect(fits).toBe(true);
    await expect(page.getByTestId('dig-auto')).toBeHidden();
    await page.screenshot({ path: `${OUT}/dig-end-phone.png` });
    await see.tap();
    await expect(page).toHaveURL(RESULT, { timeout: 3000 });
  });
});

type Rect = { x: number; y: number; width: number; height: number };

/** Every animation that ends has ended. */
async function finite(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const all = document.getAnimations().filter((a) => (a.effect?.getComputedTiming().iterations ?? 1) !== Infinity);
    await Promise.all(all.map((a) => a.finished.catch(() => undefined)));
  });
}

async function openMap(page: Page) {
  await page.goto('/map');
  const view = page.getByTestId('map-view');
  await expect(view).toHaveAttribute('data-ready', 'true');
  await expect(view).not.toHaveAttribute('data-block-px', '');
  return view;
}

for (const size of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'phone', width: 390, height: 844 },
] as const) {
  test.describe(`the map, ${size.name} ${size.width} by ${size.height}`, () => {
    test.use({ viewport: { width: size.width, height: size.height }, hasTouch: size.name === 'phone' });

    test('until the first picture is in, the watchman says the map is unrolling; then "Map ready"', async ({ page }) => {
      // A slow connection: every plan tile arrives 2.5 s late.
      await page.route('**/data/tiles/*.jpg', async (route) => {
        await new Promise((r) => setTimeout(r, 2500));
        await route.continue();
      });
      await page.goto('/map');
      const unrolling = page.getByTestId('map-unrolling');
      await expect(unrolling).toBeVisible();
      await expect(unrolling).toHaveText('Unrolling the map…');
      await page.screenshot({ path: `${OUT}/map-unrolling-${size.name}.png` });
      await expect(page.getByTestId('map-view')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
      await expect(unrolling).toHaveCount(0);
      await expect(page.locator('.map-page > [role="status"][aria-live="polite"]')).toHaveText('Map ready');
    });

    test('the opening view: the plans nearly fill the frame, and the count card is off the sheet', async ({ page }) => {
      const view = await openMap(page);
      const vb = (await view.boundingBox()) as Rect;
      const [minX, minY, maxX, maxY] = ((await view.getAttribute('data-block-px')) ?? '').split(' ').map(Number) as [number, number, number, number];
      const card = (await page.getByTestId('map-card').boundingBox()) as Rect;
      const reserve = size.name === 'desktop' ? card.width + 24 : 0;
      const fills = Math.max((maxY - minY) / vb.height, (maxX - minX) / (vb.width - reserve));
      expect(fills, `block ${minX} ${minY} ${maxX} ${maxY} in ${vb.width} by ${vb.height}`).toBeGreaterThan(0.86);
      expect(fills).toBeLessThan(0.9);
      const overlaps = card.x < vb.x + maxX && card.x + card.width > vb.x + minX && card.y < vb.y + maxY && card.y + card.height > vb.y + minY;
      expect(overlaps, 'the count card does not lie on the sheet').toBe(false);
      // The plan lies on parchment: the scan multiplies onto the paper, with a shadow and a soft edge.
      const plate = page.getByTestId('map-plate-main').first();
      expect(await plate.evaluate((el) => getComputedStyle(el).mixBlendMode)).toBe('multiply');
      await expect(page.locator('.map-sheet-shadow').first()).toBeAttached();
      await expect(page.locator('.map-sheet-edge').first()).toBeAttached();
      await finite(page);
      await page.screenshot({ path: `${OUT}/map-sheet-${size.name}.png` });
    });

    test('over Today the lens shows parchment and "off this sheet" where the plan has no picture', async ({ page }) => {
      test.skip(size.name !== 'desktop', 'the mouse lens');
      const view = await openMap(page);
      await page.getByTestId('map-year-today').check({ force: true });
      await expect(view).toHaveAttribute('data-year', 'today');
      const vb = (await view.boundingBox()) as Rect;
      const [minX, minY, maxX, maxY] = ((await view.getAttribute('data-block-px')) ?? '').split(' ').map(Number) as [number, number, number, number];
      // Off the sheet: to the left of the block, halfway down.
      await page.mouse.move(vb.x + Math.max(140, minX - 160), vb.y + (minY + maxY) / 2);
      await expect(page.getByTestId('map-lens')).toBeVisible();
      await expect(page.getByTestId('map-lens-off')).toHaveText('off this sheet');
      expect(await page.locator('.map-lens .map-ground-paper').evaluate((el) => getComputedStyle(el).fill)).toBe('rgb(232, 220, 193)');
      await finite(page);
      await page.screenshot({ path: `${OUT}/map-lens-off-${size.name}.png` });
      // On the sheet: no note.
      await page.mouse.move(vb.x + (minX + maxX) / 2, vb.y + maxY - 0.25 * (maxY - minY));
      await expect(page.getByTestId('map-lens')).toBeVisible();
      await expect(page.getByTestId('map-lens-off')).toHaveCount(0);
    });
  });
}
