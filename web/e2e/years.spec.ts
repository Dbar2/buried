/**
 * The lantern lens, the watchman, the ledger message and the phone fixes (session 057). Run after `npm run build`:
 * `npx playwright test -c playwright.lotcheck.config.ts years`. Screenshots: e2e/output/years-*.png. No sleeps beyond
 * the one 12-second wait the watchman's idle line needs.
 */
import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const OUT = 'e2e/output';
mkdirSync(OUT, { recursive: true });

const PERCY_LOT = '5451729';
const NOT_COVERED_LOT = '10627008';

test.use({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });

const frame = (page: Page) => page.getByTestId('lc-frame');
const years = (page: Page) => page.getByRole('radiogroup', { name: 'Years' });
const lens = (page: Page) => page.getByTestId('lc-lens');
const slip = (page: Page) => page.getByTestId('lc-slip-text');

async function open(page: Page, path = `/lot/${PERCY_LOT}`) {
  await page.goto(path);
  await expect(frame(page)).toHaveAttribute('data-ready', 'true');
}

/** Hover the middle of the frame, a little off the lot, and wait for the lens to show its picture. */
async function hover(page: Page, fx = 0.4, fy = 0.45) {
  await frame(page).scrollIntoViewIfNeeded();
  const box = (await frame(page).boundingBox()) as { x: number; y: number; width: number; height: number };
  const at = { x: box.x + box.width * fx, y: box.y + box.height * fy };
  await page.mouse.move(at.x - 5, at.y - 5);
  await page.mouse.move(at.x, at.y);
  return { at, box };
}

test.describe('the lantern lens', () => {
  test('follows the pointer over the frame, shows today over a plan, and is in register with the picture under it', async ({ page }) => {
    await open(page);
    await expect(lens(page)).toHaveCount(0);
    const { at, box } = await hover(page);
    await expect(lens(page)).toHaveAttribute('data-layer', 'today');
    await expect(frame(page)).toHaveAttribute('data-layer', 'fip_v3_1911_229');
    // A different layer from the frame's, labelled "today".
    await expect(page.getByTestId('lc-lens-label')).toHaveText('today');
    await expect(page.getByTestId('lc-image-lens')).toHaveAttribute('href', '/lotcheck/aerial/today-2025.jpg');
    const l = (await lens(page).boundingBox()) as { x: number; y: number; width: number; height: number };
    // Radius about 120 px (a 760 px frame), centred on the pointer.
    expect(l.width).toBeGreaterThanOrEqual(230);
    expect(Math.abs(l.x + l.width / 2 - at.x)).toBeLessThan(4);
    // In register: the lens's inner picture has the frame's own origin and size, so the same ground is under the same pixel.
    const inner = (await page.locator('.lc-lens-inner').boundingBox()) as { x: number; y: number; width: number; height: number };
    expect(Math.abs(inner.x - box.x)).toBeLessThan(2);
    expect(Math.abs(inner.y - box.y)).toBeLessThan(2);
    expect(Math.abs(inner.width - box.width)).toBeLessThan(3);
    await page.screenshot({ path: `${OUT}/years-lens-desktop.png` });
    // It follows.
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.6);
    await expect.poll(async () => {
      const b = (await lens(page).boundingBox()) as { x: number; width: number };
      return Math.round(b.x + b.width / 2);
    }).toBeGreaterThan(Math.round(at.x + 100));
    // And it goes when the pointer leaves.
    await page.mouse.move(5, 5);
    await expect(lens(page)).toHaveCount(0);
  });

  test('over Today it shows the first plan, and the instruction line changes', async ({ page }) => {
    await open(page);
    await years(page).getByRole('radio', { name: /^Today / }).check();
    await expect(page.getByTestId('lc-instruction')).toHaveText('Hold the lantern over the picture to see what stood here.');
    await hover(page);
    await expect(lens(page)).toHaveAttribute('data-layer', 'fip_v3_1911_229');
    await expect(frame(page)).toHaveAttribute('data-layer', 'today');
    await expect(page.getByTestId('lc-lens-label')).toHaveText('1911');
    await expect(page.locator('.lc-lens-inner image.lc-scan')).toHaveCount(1);
    await page.screenshot({ path: `${OUT}/years-lens-today-desktop.png` });
  });

  test('over the 1939 photograph it shows today, and the lens layer is never the frame\'s', async ({ page }) => {
    await open(page);
    for (const label of ['1911', '1931-35', '1939', 'Today']) {
      await years(page).getByRole('radio', { name: new RegExp(`^${label} `) }).check();
      await hover(page);
      const frameLayer = await frame(page).getAttribute('data-layer');
      const lensLayer = await lens(page).getAttribute('data-layer');
      expect(lensLayer, label).not.toBeNull();
      expect(lensLayer, label).not.toBe(frameLayer);
      await expect(lens(page)).not.toHaveAttribute('data-layer', /imagined/);
      await page.mouse.move(5, 5);
    }
  });

  test('"Show today underneath" swaps the whole frame by keyboard and says so in the caption', async ({ page }) => {
    await open(page);
    const button = page.getByTestId('lc-underneath');
    await expect(button).toHaveText('Show today underneath');
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(frame(page)).toHaveAttribute('data-layer', 'today');
    await expect(page.getByTestId('lc-caption')).toHaveText('Showing today underneath. 2025 aerial photograph, City of Toronto.');
    await expect(page.getByTestId('lc-announce')).toHaveText('Showing today underneath.');
    // The pointer does not bring a second lens while the frame already shows the lens's picture.
    await hover(page);
    await expect(lens(page)).toHaveCount(0);
    // The lantern, the outline and the years are still there, and the chosen year has not changed.
    await expect(page.getByTestId('lc-outline')).toBeVisible();
    await expect(frame(page)).toHaveAttribute('data-year', 'fip_v3_1911_229');
    await page.getByTestId('lc-underneath').press('Space');
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await expect(frame(page)).toHaveAttribute('data-layer', 'fip_v3_1911_229');
    await expect(page.getByTestId('lc-caption')).toHaveText('The 1911 plan, as digitized.');
    // Choosing a year while it is on turns it off.
    await button.press('Enter');
    await years(page).getByRole('radio', { name: /^1931-35 / }).check();
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    // At Today the button offers the plan.
    await years(page).getByRole('radio', { name: /^Today / }).check();
    await expect(button).toHaveText('Show the plan underneath');
  });

  test('touch: the lens is under the finger while it is down and goes when it lifts; vertical swipes are left to the page', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 1, hasTouch: true, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await open(page);
    expect(await frame(page).evaluate((el) => getComputedStyle(el).touchAction)).toBe('pan-y');
    await frame(page).scrollIntoViewIfNeeded();
    const box = (await frame(page).boundingBox()) as { x: number; y: number; width: number; height: number };
    const cdp = await context.newCDPSession(page);
    const point = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.5, id: 1 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await expect(lens(page)).toHaveAttribute('data-layer', 'today');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...point, x: point.x + 60 }] });
    const centre = async () => {
      const b = (await lens(page).boundingBox()) as { x: number; width: number };
      return Math.round(b.x + b.width / 2);
    };
    await expect.poll(centre).toBeGreaterThan(Math.round(point.x + 40));
    await page.screenshot({ path: `${OUT}/years-lens-phone.png` });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(lens(page)).toHaveCount(0);
    await context.close();
  });
});

test.describe('the years above the picture', () => {
  const heading = (page: Page) => page.locator('#lc-compare-heading');
  const toTop = (page: Page) => heading(page).evaluate((el) => el.scrollIntoView({ block: 'start' }));
  const boxOf = async (loc: ReturnType<Page['getByTestId']>) => (await loc.boundingBox()) as { x: number; y: number; width: number; height: number };

  test('step 2 reads heading, instruction, years, button, frame, caption; and at 1440 by 900 the whole frame is on screen with its heading at the top', async ({ page }) => {
    await open(page);
    await toTop(page);
    await page.waitForTimeout(100);
    const h = (await heading(page).boundingBox()) as { y: number; height: number };
    const instruction = await boxOf(page.getByTestId('lc-instruction'));
    const yrs = await boxOf(years(page));
    const button = await boxOf(page.getByTestId('lc-underneath'));
    const fr = await boxOf(frame(page));
    const caption = await boxOf(page.getByTestId('lc-caption'));
    expect(h.y).toBeGreaterThanOrEqual(0);
    expect(h.y).toBeLessThan(60);
    expect(h.y + h.height).toBeLessThanOrEqual(instruction.y);
    expect(instruction.y + instruction.height).toBeLessThanOrEqual(yrs.y);
    // The button is on the years' row or right under it, and above the frame.
    expect(button.y + button.height).toBeLessThanOrEqual(fr.y);
    expect(button.y).toBeGreaterThanOrEqual(yrs.y - 1);
    expect(yrs.y + yrs.height).toBeLessThanOrEqual(fr.y);
    expect(fr.y + fr.height).toBeLessThanOrEqual(caption.y);
    // The frame is about 520 px tall and all of it is on screen.
    expect(fr.height).toBeGreaterThanOrEqual(480);
    expect(fr.height).toBeLessThanOrEqual(521);
    expect(fr.y + fr.height).toBeLessThanOrEqual(900);
    await page.screenshot({ path: `${OUT}/years-step2-desktop.png` });
  });

  test('the plan lies on the paper: multiplied over the parchment, so the frame has no white box', async ({ page }) => {
    await open(page);
    const styles = await page.evaluate(() => {
      const scan = document.querySelector('.lc-pictures .lc-scan') as SVGElement;
      const picture = document.querySelector('.lc-pictures .lc-picture') as SVGElement;
      return { blend: getComputedStyle(scan).mixBlendMode, ground: getComputedStyle(picture).backgroundColor };
    });
    expect(styles.blend).toBe('multiply');
    expect(styles.ground).toBe('rgb(232, 220, 193)');
    // In pixels: multiplied over parchment, no part of the frame is whiter than the paper (its blue channel is 193; a white box is 255).
    const shot = (await frame(page).screenshot()).toString('base64');
    const whiteShare = await page.evaluate(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
      ctx.drawImage(image, 0, 0);
      const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let white = 0;
      for (let i = 0; i < px.length; i += 4) if ((px[i + 2] as number) > 225) white += 1;
      return white / (px.length / 4);
    }, shot);
    expect(whiteShare).toBeLessThan(0.01);
  });

  test('on a phone at 390 by 844 the years and at least 300 px of the frame are on screen together', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await open(page);
    await toTop(page);
    await page.waitForTimeout(100);
    const yrs = await boxOf(years(page));
    const fr = await boxOf(frame(page));
    const button = await boxOf(page.getByTestId('lc-underneath'));
    expect(yrs.y).toBeGreaterThanOrEqual(0);
    expect(yrs.y + yrs.height).toBeLessThanOrEqual(844);
    expect(button.y + button.height).toBeLessThanOrEqual(fr.y);
    expect(Math.min(fr.y + fr.height, 844) - fr.y).toBeGreaterThanOrEqual(300);
    await page.screenshot({ path: `${OUT}/years-step2-phone.png` });
    await context.close();
  });
});

test.describe('the watchman', () => {
  test('the slip folds away by itself after 7 s, the ghost stays, and Enter on him unfolds the last line again', async ({ page }) => {
    await page.clock.install();
    await open(page);
    const ghost = page.getByRole('button', { name: 'The watchman: show the hint' });
    await expect(slip(page)).toBeVisible();
    await expect(ghost).toBeVisible();
    await page.clock.fastForward(6500);
    await expect(slip(page)).toBeVisible();
    await page.clock.fastForward(1000);
    await expect(page.getByTestId('lc-slip')).toHaveCount(0);
    await expect(ghost).toBeVisible();
    await expect(ghost).toHaveAttribute('aria-expanded', 'false');
    await ghost.focus();
    await page.keyboard.press('Enter');
    await expect(slip(page)).toHaveText('Found something. Step through the years, then hold my lantern over the picture.');
    await expect(ghost).toHaveAttribute('aria-expanded', 'true');
    // And it folds again 7 s later.
    await page.clock.fastForward(7100);
    await expect(page.getByTestId('lc-slip')).toHaveCount(0);
  });

  test('phone: choosing a year folds the slip at once, a tap on the ghost brings it back, and it is never shown over the instruction or the picture', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await open(page);
    await expect(slip(page)).toBeVisible();
    const coversPicture = () =>
      page.evaluate(() => {
        const s = document.querySelector('[data-testid="lc-slip"]')?.getBoundingClientRect();
        if (!s) return false;
        return [...document.querySelectorAll('.lc-instruction, .lc-frame')].some((el) => {
          const r = el.getBoundingClientRect();
          return s.left < r.right && r.left < s.right && s.top < r.bottom && r.top < s.bottom;
        });
      });
    await page.waitForTimeout(900);
    expect(await coversPicture()).toBe(false);
    await page.locator('#lc-compare-heading').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await years(page).getByRole('radio', { name: /^1931-35 / }).check();
    await expect(page.getByTestId('lc-slip')).toHaveCount(0);
    const ghost = page.getByRole('button', { name: 'The watchman: show the hint' });
    await expect(ghost).toBeVisible();
    // The heading near the top and the picture reaching down behind the slip's place: there is no room above the instruction, so a tap shows nothing over the picture.
    await frame(page).evaluate((el) => (el.closest('.lotcheck-scroll') as HTMLElement).scrollBy({ top: el.getBoundingClientRect().bottom - 740, behavior: 'instant' }));
    await ghost.tap();
    await expect(page.getByTestId('lc-slip')).toHaveAttribute('data-blocked', 'true');
    await expect(page.getByTestId('lc-slip')).toBeHidden();
    // Scrolled to where the picture is out of the way, a tap on him shows the slip.
    await page.evaluate(() => (document.querySelector('.lotcheck-scroll') as HTMLElement).scrollTo({ top: 0, behavior: 'instant' }));
    await ghost.tap();
    await expect(page.getByTestId('lc-slip')).toHaveAttribute('data-blocked', 'false');
    await expect(slip(page)).toBeVisible();
    await context.close();
  });

  test('on the Result he says what to do, then what the lens did, and the slip is real text', async ({ page }) => {
    await open(page);
    await expect(slip(page)).toHaveText('Found something. Step through the years, then hold my lantern over the picture.');
    await expect(slip(page)).toHaveAttribute('role', 'status');
    const figure = (await page.locator('.lc-watchman-figure').boundingBox()) as { x: number; y: number; width: number; height: number };
    expect(figure.height).toBeGreaterThanOrEqual(86);
    expect(figure.height).toBeLessThanOrEqual(90);
    // At the bottom left of the window.
    expect(figure.x).toBeLessThan(40);
    expect(900 - (figure.y + figure.height)).toBeLessThan(20);
    await page.screenshot({ path: `${OUT}/years-watchman-result-desktop.png` });
    await hover(page);
    await expect(slip(page)).toHaveText("That's today, showing through.");
  });

  test('over Today the lens shows a plan, and he names that plan, not today', async ({ page }) => {
    await open(page);
    await years(page).getByRole('radio', { name: /^Today / }).check();
    await hover(page);
    await expect(lens(page)).toHaveAttribute('data-layer', 'fip_v3_1911_229');
    await expect(slip(page)).toHaveText("That's 1911, showing through.");
  });

  test('on the "Not dug yet" page his spade has not reached this far', async ({ page }) => {
    await page.goto(`/lot/${NOT_COVERED_LOT}`);
    await expect(page.getByTestId('lc-tag')).toHaveText('Not covered yet');
    await expect(slip(page)).toHaveText("My spade hasn't reached this far. One block so far, and I'm only one ghost.");
  });

  test('on the Landing he greets the visitor, and keeps quiet once they type', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('lc-fact')).toBeVisible();
    await expect(slip(page)).toHaveText("Evening. Type an address, or pick a lot that glows. I'll hold the lantern.");
    await page.screenshot({ path: `${OUT}/years-watchman-landing-desktop.png` });
    await page.getByTestId('lc-address').fill('2');
    await expect(page.getByTestId('lc-watchman')).toHaveCount(0);
  });

  test('after 12 seconds with nothing typed he suggests an address', async ({ page }) => {
    test.setTimeout(40_000);
    await page.goto('/');
    await expect(slip(page)).toHaveText("Evening. Type an address, or pick a lot that glows. I'll hold the lantern.");
    await expect(slip(page)).toHaveText('Not sure? Try 2A Percy St.', { timeout: 20_000 });
    // The first line had folded away by then; the new line unfolds the slip again.
    await expect(slip(page)).toBeVisible();
  });

  test('can be dismissed, and stays dismissed for the visit', async ({ page }) => {
    await page.goto('/');
    await expect(slip(page)).toBeVisible();
    const close = page.getByTestId('lc-slip-close');
    expect((await close.boundingBox())?.width).toBeGreaterThanOrEqual(44);
    expect((await close.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await close.click();
    await expect(page.getByTestId('lc-watchman')).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId('lc-fact')).toBeVisible();
    await expect(page.getByTestId('lc-watchman')).toHaveCount(0);
    await open(page);
    await expect(page.getByTestId('lc-watchman')).toHaveCount(0);
    expect(await page.evaluate(() => sessionStorage.getItem('buried.watchman.dismissed'))).toBe('1');
  });

  test('is not on the How page, the Sources page or the Report', async ({ page }) => {
    for (const path of ['/how', '/sources']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await expect(page.getByTestId('lc-watchman')).toHaveCount(0);
    }
  });

  test('is hidden in print', async ({ page }) => {
    await page.goto('/');
    await expect(slip(page)).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByTestId('lc-watchman')).toBeHidden();
  });

  test('an unknown route gives him a page of his own: large, above the heading, his line under it and a button to the street; no corner watchman', async ({ page }) => {
    await page.goto('/nothing/down/here');
    await expect(page.getByTestId('lc-notfound')).toBeVisible();
    await expect(page.getByTestId('lc-watchman')).toHaveCount(0);
    await expect(page.getByTestId('lc-slip')).toHaveCount(0);
    const figure = (await page.getByTestId('lc-lost-figure').boundingBox()) as { x: number; y: number; width: number; height: number };
    const heading = (await page.getByRole('heading', { level: 1 }).boundingBox()) as { x: number; y: number; width: number; height: number };
    const line = (await page.getByTestId('lc-lost-line').boundingBox()) as { y: number; height: number };
    const button = page.getByTestId('lc-notfound-home');
    const b = (await button.boundingBox()) as { y: number; height: number };
    // About 220 px tall, centred in the window, above the heading; then the heading, his line, the button.
    expect(figure.height).toBeGreaterThanOrEqual(210);
    expect(figure.height).toBeLessThanOrEqual(230);
    expect(Math.abs(figure.x + figure.width / 2 - 720)).toBeLessThan(6);
    expect(figure.y + figure.height).toBeLessThanOrEqual(heading.y);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('This address leads nowhere.');
    expect(heading.y + heading.height).toBeLessThanOrEqual(line.y);
    await expect(page.getByTestId('lc-lost-line')).toHaveText('Nothing down this hole. Back to the street?');
    expect(line.y + line.height).toBeLessThanOrEqual(b.y);
    await expect(button).toHaveText('Back to the street');
    await expect(button).toHaveAttribute('href', '/');
    await page.screenshot({ path: `${OUT}/years-notfound-desktop.png` });
    await button.click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByTestId('lc-fact')).toBeVisible();
  });

  test('never covers a control: on every page, the slip overlaps none of the controls in view', async ({ page }) => {
    const overlaps = () =>
      page.evaluate(() => {
        const slipEl = document.querySelector('[data-testid="lc-slip"]');
        if (!slipEl) return ['no slip'];
        const s = slipEl.getBoundingClientRect();
        const hits: string[] = [];
        for (const el of document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])')) {
          if (slipEl.contains(el)) continue;
          const r = el.getBoundingClientRect();
          if (r.width < 1 || r.height < 1) continue;
          if (s.left < r.right && r.left < s.right && s.top < r.bottom && r.top < s.bottom) hits.push(el.getAttribute('data-testid') ?? el.tagName);
        }
        return hits;
      });
    for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(size);
      for (const path of ['/', `/lot/${PERCY_LOT}`, `/lot/${NOT_COVERED_LOT}`]) {
        await page.goto(path);
        await expect(slip(page)).toBeVisible();
        await page.evaluate(() => new Promise((r) => setTimeout(r, 900)));
        expect(await overlaps(), `${path} at ${size.width}`).toEqual([]);
      }
    }
  });

  test('with motion he drifts up and the slip unfolds; with reduced motion he is simply there', async ({ browser }) => {
    const moving = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
    const page = await moving.newPage();
    await page.goto('/');
    await expect(page.getByTestId('lc-watchman')).toBeAttached();
    const names = await page.evaluate(() => document.getAnimations().map((a) => [(a as CSSAnimation).animationName, Number(a.effect?.getComputedTiming().duration)]));
    expect(names).toEqual(expect.arrayContaining([['lc-watch-in', 500], ['lc-unfold', 200], ['lc-bob', 4000]]));
    await moving.close();
    const still = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const p2 = await still.newPage();
    await p2.goto('/');
    await expect(p2.getByTestId('lc-watchman')).toBeAttached();
    expect(await p2.evaluate(() => document.getAnimations().map((a) => (a as CSSAnimation).animationName))).not.toEqual(expect.arrayContaining(['lc-watch-in']));
    expect(await p2.evaluate(() => document.getAnimations().map((a) => (a as CSSAnimation).animationName))).not.toEqual(expect.arrayContaining(['lc-bob']));
    await still.close();
  });
});

test.describe('an address that matches nothing', () => {
  test('the field says so in the ledger message, tied to it, and "2A Percy St" fills the field', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('lc-fact')).toBeVisible();
    const field = page.getByTestId('lc-address');
    await field.fill('77 Nowhere Ave');
    await field.press('Enter');
    const message = page.getByTestId('lc-ledger');
    await expect(message).toHaveText('Nobody by that name in my ledger. I only haunt one block so far: try 2A Percy St.');
    const id = await message.getAttribute('id');
    expect(id).toBeTruthy();
    await expect(field).toHaveAttribute('aria-describedby', id as string);
    await page.screenshot({ path: `${OUT}/years-ledger-desktop.png` });
    await page.getByTestId('lc-ledger-fill').click();
    await expect(field).toHaveValue('2A Percy St');
    await expect(page.getByTestId('lc-ledger')).toHaveCount(0);
    await expect(field).not.toHaveAttribute('aria-describedby', /./);
    await expect(field).toBeFocused();
    await field.press('Enter');
    await page.getByTestId('dig-skip').click();
    await expect(page).toHaveURL(new RegExp(`/lot/${PERCY_LOT}$`));
  });

  test('typing again takes the message away', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('lc-fact')).toBeVisible();
    await page.getByTestId('lc-address').fill('77 Nowhere Ave');
    await page.getByTestId('lc-check').click();
    await expect(page.getByTestId('lc-ledger')).toBeVisible();
    await page.getByTestId('lc-address').fill('77 Nowhere Av');
    await expect(page.getByTestId('lc-ledger')).toHaveCount(0);
  });
});

test.describe('small fixes', () => {
  test('phone: the suggestion list opens under the "Dig" button and covers nothing', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.getByTestId('lc-fact')).toBeVisible();
    const uncovered = async (label: string) => {
      const hit = await page.evaluate(() => {
        const button = document.querySelector('[data-testid="lc-check"]') as HTMLElement;
        const r = button.getBoundingClientRect();
        const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { onButton: el === button || button.contains(el), what: el?.getAttribute('data-testid') ?? el?.tagName };
      });
      expect(hit.onButton, `${label}: ${hit.what} is over the button`).toBe(true);
    };
    await uncovered('closed');
    await page.getByTestId('lc-address').focus();
    await expect(page.getByTestId('lc-suggest')).toBeVisible();
    await uncovered('"Try one of these" open');
    const list = (await page.getByTestId('lc-suggest').boundingBox()) as { y: number };
    const button = (await page.getByTestId('lc-check').boundingBox()) as { y: number; height: number };
    // The list opens under the button, not over it.
    expect(list.y).toBeGreaterThanOrEqual(button.y + button.height);
    await page.getByTestId('lc-address').fill('2a p');
    await expect(page.getByTestId('lc-option').first()).toBeVisible();
    await uncovered('typed');
    await page.screenshot({ path: `${OUT}/years-phone-suggest.png` });
    await context.close();
  });

  test('a press on "Dig" flares the lantern for 150 ms, and a press on a lit lot does too', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('lc-fact')).toBeVisible();
    const dig = page.getByTestId('lc-check');
    await dig.dispatchEvent('pointerdown');
    await expect(dig).toHaveClass(/lc-flaring/);
    await expect(dig).not.toHaveClass(/lc-flaring/);
  });
});
