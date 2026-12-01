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
