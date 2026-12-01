/**
 * Session 063, quieter sound (spec 08 requirement 18): a dig by wheel asks for `flare`, `earth`, one `scoop` and one
 * `paper` per plan, then `thud`, in that order and nothing else; the map asks for no sound on hover; the watchman's
 * sound is asked for once in a visit. Reads the test hook `window.__buriedSounds`; nothing is played.
 */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const PERCY = '5451729';
const SESSION_KEY = '__test_sounds';

type Rect = { x: number; y: number; width: number; height: number };

/** Every sound asked for in this visit, across page loads: the hook's array also writes to `sessionStorage`. */
async function keepAcrossLoads(page: Page): Promise<void> {
  await page.addInitScript((key) => {
    const arr: string[] = [];
    arr.push = (...xs: string[]) => {
      const all = JSON.parse(sessionStorage.getItem(key) ?? '[]') as string[];
      all.push(...xs);
      sessionStorage.setItem(key, JSON.stringify(all));
      return Array.prototype.push.apply(arr, xs);
    };
    (window as unknown as { __buriedSounds: string[] }).__buriedSounds = arr;
  }, SESSION_KEY);
}

const visitSounds = (page: Page) => page.evaluate((key) => JSON.parse(sessionStorage.getItem(key) ?? '[]') as string[], SESSION_KEY);
const pageSounds = (page: Page) => page.evaluate(() => (window as unknown as { __buriedSounds?: string[] }).__buriedSounds ?? []);

test.use({ viewport: { width: 1440, height: 900 } });

test('a full dig by wheel asks for flare, earth, a scoop and a paper per plan, and thud, in that order', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('lc-fact')).toBeVisible();
  await page.getByTestId('lc-address').fill('2A Percy St');
  await page.getByTestId('lc-address').press('Enter');
  const dig = page.getByTestId('dig');
  await expect(dig).toBeVisible();
  await expect(page.getByTestId('dig-mark').first()).toBeAttached();
  await expect.poll(() => pageSounds(page)).toContain('flare');
  const plans = (await page.getByTestId('dig-mark').count()) - 1;
  expect(plans).toBeGreaterThanOrEqual(1);
  await page.mouse.move(720, 450);
  // Slowly, so the lantern rests at each plan on the way down.
  let sounds: string[] = [];
  for (let i = 0; i < 80 && !(sounds = await pageSounds(page)).includes('thud'); i++) {
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(80);
  }
  await expect(page).toHaveURL(new RegExp(`/lot/${PERCY}$`));
  sounds = await pageSounds(page);
  const dug = sounds.slice(0, sounds.indexOf('thud') + 1);
  const expected = ['flare', 'earth', ...Array.from({ length: plans }, () => ['scoop', 'paper']).flat(), 'thud'];
  expect(dug).toEqual(expected);
  expect(sounds).not.toContain('rope');
});

test('moving the pointer over ten lit lots on the map asks for no sound', async ({ page }) => {
  await page.goto('/map');
  const view = page.getByTestId('map-view');
  await expect(view).toHaveAttribute('data-ready', 'true');
  await expect(view).not.toHaveAttribute('data-block-px', '');
  const vb = (await view.boundingBox()) as Rect;
  const lots = page.getByTestId('map-lot-recorded');
  const boxes: Rect[] = [];
  for (let i = 0; i < (await lots.count()); i++) {
    const b = await lots.nth(i).boundingBox();
    if (!b) continue;
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    if (cx > vb.x && cx < vb.x + vb.width && cy > vb.y && cy < vb.y + vb.height) boxes.push(b);
  }
  expect(boxes.length).toBeGreaterThanOrEqual(10);
  let entered = 0;
  for (const b of boxes.slice(0, 10)) {
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    if ((await page.locator('[data-testid="map-lot-recorded"][data-active="true"]').count()) > 0) entered += 1;
    await page.mouse.move(vb.x + 4, vb.y + 4);
  }
  expect(entered, 'the pointer reached the lit lots').toBeGreaterThanOrEqual(5);
  // Every request is recorded, pressed or not, so an empty record means none was asked for.
  expect(await pageSounds(page)).toEqual([]);
});

test('the watchman’s sound is asked for once across the Landing, the map and the Result in one visit', async ({ page }) => {
  await keepAcrossLoads(page);
  await page.goto('/');
  await expect(page.getByTestId('lc-fact')).toBeVisible();
  await page.getByTestId('lc-fact').click();
  await page.goto('/map');
  await expect(page.getByTestId('map-view')).toHaveAttribute('data-ready', 'true');
  await page.goto(`/lot/${PERCY}`);
  await expect(page.getByTestId('lc-slip')).toBeVisible();
  await page.goto('/');
  await expect(page.getByTestId('lc-fact')).toBeVisible();
  await page.waitForTimeout(1000);
  await page.goto(`/lot/${PERCY}`);
  await expect(page.getByTestId('lc-slip')).toBeVisible();
  await page.waitForTimeout(500);
  expect((await visitSounds(page)).filter((s) => s === 'ghost')).toEqual(['ghost']);
});
