/**
 * Session 060: the two bugs from the Nov 30 visit (the watchman's slip during a scroll, the suggestion list under
 * the coverage line), the outlines explained, the dig the visitor drives, the map, sound and the new mark. Run after
 * `npm run build`: `npx playwright test -c playwright.lotcheck.config.ts session060`. Screenshots go to
 * e2e/output/outlines-*.png, dig-*.png, map-*.png and mark-*.png.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { brotliCompressSync, constants } from 'node:zlib';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const OUT = 'e2e/output';
mkdirSync(OUT, { recursive: true });

const SIZES = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'phone', width: 390, height: 844 },
] as const;

const PERCY = '5451729';

/** The map's first view may transfer this much, every picture included (requirement 17.9). */
const MAP_LIMIT = 4_500_000;

const sizes: Record<string, unknown> = {};
test.afterAll(() => {
  writeFileSync(`${OUT}/map-sizes.json`, `${JSON.stringify(sizes, null, 2)}\n`);
});

/** What a compressing host would send: text Brotli-compressed (quality 5), images and fonts as they are. */
function recordBytes(page: Page) {
  const done: number[] = [];
  page.on('response', async (r) => {
    try {
      const body = await r.body();
      const text = /json|javascript|css|html|svg|text/.test(r.headers()['content-type'] ?? '');
      done.push(text ? brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }).length : body.length);
    } catch {
      // No body.
    }
  });
  return { total: () => done.reduce((s, b) => s + b, 0) };
}

/** Every animation that ends has ended. */
async function finite(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const all = document.getAnimations().filter((a) => (a.effect?.getComputedTiming().iterations ?? 1) !== Infinity);
    await Promise.all(all.map((a) => a.finished.catch(() => undefined)));
  });
}

/** Starts a dig for 2A Percy St from the Landing's field. */
async function startDig(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByTestId('lc-fact')).toBeVisible();
  await page.getByTestId('lc-address').fill('2A Percy St');
  await page.getByTestId('lc-address').press('Enter');
  await expect(page.getByTestId('dig')).toBeVisible();
  await expect(page.getByTestId('dig-slip').first()).toBeAttached();
}

for (const size of SIZES) {
  test.describe(`${size.name} ${size.width} by ${size.height}`, () => {
    test.use({ viewport: { width: size.width, height: size.height }, hasTouch: size.name === 'phone' });

    test('the watchman slip keeps its place and visibility while the Result scrolls', async ({ page }) => {
      await page.goto(`/lot/${PERCY}`);
      await expect(page.getByTestId('lc-slip')).toBeVisible();
      await page.waitForTimeout(800);
      const result = await page.evaluate(async () => {
        const scroller = document.querySelector('.page-scroll') as HTMLElement;
        const samples: string[] = [];
        let running = true;
        const sample = () => {
          const slip = document.querySelector('[data-testid="lc-slip"]');
          const lift = document.querySelector('.lc-slip-lift')?.getAttribute('data-lift') ?? '';
          const visible = slip !== null && slip.getAttribute('data-blocked') !== 'true';
          samples.push(`${visible}|${visible ? lift : ''}`);
          if (running) requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
        const max = scroller.scrollHeight - scroller.clientHeight;
        for (let i = 0; i <= 20; i++) {
          scroller.scrollTop = (max * i) / 20;
          scroller.dispatchEvent(new Event('scroll'));
          await new Promise((r) => setTimeout(r, 40));
        }
        for (let i = 20; i >= 0; i--) {
          scroller.scrollTop = (max * i) / 20;
          await new Promise((r) => setTimeout(r, 40));
        }
        running = false;
        const changes = samples.filter((s, i) => i > 0 && s !== samples[i - 1]).length;
        return { changes, first: samples[0], last: samples[samples.length - 1] };
      });
      expect(result.changes, `slip states ${result.first} to ${result.last}`).toBeLessThanOrEqual(1);
    });

    test('the suggestion list is on top of everything on the Landing', async ({ page }) => {
      await page.goto('/');
      await expect(page.getByTestId('lc-coverage')).not.toHaveText('');
      await page.getByTestId('lc-address').focus();
      const list = page.getByTestId('lc-suggest');
      await expect(list).toBeVisible();
      await finite(page);
      const box = await list.boundingBox();
      expect(box).not.toBeNull();
      const b = box as { x: number; y: number; width: number; height: number };
      const hits = await page.evaluate((r) => {
        const out: Array<{ x: number; y: number; inside: boolean; what: string }> = [];
        const list = document.querySelector('[data-testid="lc-suggest"]');
        for (const fx of [0.1, 0.5, 0.9]) {
          for (const fy of [0.05, 0.3, 0.55, 0.8, 0.97]) {
            const x = r.x + fx * r.width;
            const y = r.y + fy * r.height;
            if (y >= window.innerHeight) continue;
            const el = document.elementFromPoint(x, y);
            out.push({ x, y, inside: !!el && !!list && list.contains(el), what: el ? `${el.tagName}.${el.className}` : 'none' });
          }
        }
        return out;
      }, b);
      for (const h of hits) expect(h.inside, `${h.what} at ${Math.round(h.x)}, ${Math.round(h.y)}`).toBe(true);
      await page.screenshot({ path: `${OUT}/outlines-suggest-${size.name}.png` });
    });

    test('the two outlines are named on the picture and in a legend', async ({ page }) => {
      await page.goto(`/lot/${PERCY}`);
      const frame = page.getByTestId('lc-frame');
      await expect(frame).toHaveAttribute('data-ready', 'true');
      await expect(page.getByTestId('lc-chip-lot')).toHaveText('Your lot today');
      await expect(page.getByTestId('lc-chip-stood')).toHaveText('Where the 1911 and 1931-35 plans letter “Coal & Wood Yard”');
      await expect(page.getByTestId('lc-legend-sentence')).toHaveText("The dashed area is where the plan shows it. It overlaps your lot, so the record says 'on this lot'.");
      await expect(page.getByTestId('lc-today-lot')).toHaveText("Today's lot: 2A, 2B, 2C and 2D Percy St. Today's buildings are in the photograph under step 2.");
      await page.getByTestId('lc-legend-stood').focus();
      await expect(page.locator('.lc-overlay .lc-stood[data-emph="true"]')).toHaveCount(1);
      await page.getByTestId('lc-legend-lot').focus();
      await expect(page.getByTestId('lc-outline')).toHaveAttribute('data-emph', 'true');
      await page.getByTestId('lc-legend-lot').blur();
      await finite(page);
      await page.getByTestId('lc-step-then').scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${OUT}/outlines-result-${size.name}.png` });
      // A lot with the yard only next to it: the sentence says so.
      await page.goto('/lot/10645253');
      await expect(page.getByTestId('lc-legend-sentence')).toHaveText("The dashed area is where the plan shows it. It does not reach your lot, so the record says 'next to this lot'.");
      await page.getByTestId('lc-step-then').scrollIntoViewIfNeeded();
      await finite(page);
      await page.screenshot({ path: `${OUT}/outlines-next-${size.name}.png` });
    });

    test('the dig follows the wheel and the keys, catches at each plan, and waits there', async ({ page }) => {
      await startDig(page);
      const dig = page.getByTestId('dig');
      // The Enter that started it does not move it.
      await page.waitForTimeout(300);
      expect(Number(await dig.getAttribute('data-depth'))).toBeLessThan(0);
      await expect(page.getByTestId('dig-instruction')).toHaveText('Scroll down to lower the lantern.');
      await page.screenshot({ path: `${OUT}/dig-start-${size.name}.png` });
      await page.waitForTimeout(400);
      const before = await page.evaluate(() => (document.querySelector('.page-scroll') as HTMLElement).scrollTop);
      await page.mouse.move(size.width / 2, size.height / 2);
      await page.mouse.wheel(0, 300);
      await expect(dig).toHaveAttribute('data-active-mark', '0');
      await expect(dig).toHaveAttribute('data-touched', 'true');
      // While it moves it swings; at rest it settles.
      const swings = page.evaluate(async () => {
        const el = document.querySelector('[data-testid="dig"]') as HTMLElement;
        let most = 0;
        const end = performance.now() + 700;
        while (performance.now() < end) {
          most = Math.max(most, Math.abs(Number(el.dataset.swing)));
          await new Promise((r) => requestAnimationFrame(r));
        }
        return most;
      });
      // Session 062: a plan is 720 px of travel and a 240 px hold.
      await page.mouse.wheel(0, 800);
      expect(await swings).toBeGreaterThan(0.3);
      await expect(dig).toHaveAttribute('data-active-mark', '1');
      await expect(page.getByTestId('dig-slip').nth(1)).toHaveAttribute('data-shown', 'true');
      await expect(page.getByTestId('dig-slip').nth(2)).toHaveAttribute('data-shown', 'false');
      // The slip stays: nothing advances by itself.
      await page.waitForTimeout(1500);
      await expect(dig).toHaveAttribute('data-active-mark', '1');
      await expect(page).toHaveURL(/\/$/);
      expect(await page.evaluate(() => (document.querySelector('.page-scroll') as HTMLElement).scrollTop)).toBe(before);
      await finite(page);
      await page.screenshot({ path: `${OUT}/dig-wheel-${size.name}.png` });
      // Up goes up.
      await page.mouse.wheel(0, -800);
      await expect(dig).toHaveAttribute('data-active-mark', '0');
      // The rail: a click lowers it to that mark.
      await page.getByTestId('dig-goto').nth(2).click();
      await expect(dig).toHaveAttribute('data-active-mark', '2');
      // Page Down past the last plan: the spade, then the Result.
      await page.keyboard.press('PageDown');
      await expect(page).toHaveURL(/\/lot\/5451729$/);
    });

    test('a touch drag lowers the lantern and the page does not move', async ({ page }) => {
      test.skip(size.name !== 'phone', 'touch on the phone');
      await startDig(page);
      const dig = page.getByTestId('dig');
      await page.waitForTimeout(700);
      const prevented = await page.evaluate(async () => {
        const el = document.querySelector('[data-testid="dig"]') as HTMLElement;
        const at = (y: number) => new Touch({ identifier: 1, target: el, clientX: 200, clientY: y });
        el.dispatchEvent(new TouchEvent('touchstart', { touches: [at(780)], changedTouches: [at(780)], bubbles: true, cancelable: true }));
        let blocked = true;
        // Session 062: one plan is 60 per cent of the window's height of drag; 0.75 of it rests on the first plan.
        for (let y = 780; y >= 780 - 0.75 * window.innerHeight; y -= 20) {
          const move = new TouchEvent('touchmove', { touches: [at(y)], changedTouches: [at(y)], bubbles: true, cancelable: true });
          el.dispatchEvent(move);
          blocked = blocked && move.defaultPrevented;
          await new Promise((r) => requestAnimationFrame(r));
        }
        el.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [at(300)], bubbles: true, cancelable: true }));
        return blocked;
      });
      expect(prevented, 'every touchmove is taken by the dig (no pull to refresh)').toBe(true);
      await expect(dig).toHaveAttribute('data-active-mark', '1');
      await finite(page);
      await page.screenshot({ path: `${OUT}/dig-touch-${size.name}.png` });
    });

    test('left alone at the top, the watchman says what to do', async ({ page }) => {
      test.skip(size.name !== 'desktop', 'once is enough');
      await startDig(page);
      await expect(page.getByTestId('dig-watchman')).toHaveText("Go on. Scroll down. I'll hold the rope.", { timeout: 9000 });
      await finite(page);
      await page.screenshot({ path: `${OUT}/dig-idle-${size.name}.png` });
      await page.keyboard.press('ArrowDown');
      await expect(page.getByTestId('dig-watchman')).toHaveCount(0);
    });

    test('the map: the block by lantern, lit lots, fog, years, zoom and pan, and a dig from a lot', async ({ page }) => {
      const bytes = recordBytes(page);
      await page.goto('/map');
      const view = page.getByTestId('map-view');
      await expect(view).toHaveAttribute('data-ready', 'true');
      await expect(page.getByTestId('nav-map')).toHaveAttribute('aria-current', 'page');
      await expect(page.getByTestId('map-count')).toHaveText('11 lots with something recorded. 168 lots on this block. One block of Toronto so far.');
      await expect(page.getByTestId('map-lot-recorded')).toHaveCount(11);
      await expect(page.getByTestId('map-list-link')).toHaveCount(11);
      await expect(page.getByTestId('map-fog-label').first()).toHaveText('Not dug yet');
      await expect(page.getByTestId('lc-slip-text')).toHaveText('Drag to wander. The lit lots have something under them.');
      await expect.poll(async () => (await page.locator('image.map-wide').count()) > 0).toBe(true);
      await finite(page);
      await page.screenshot({ path: `${OUT}/map-1911-${size.name}.png` });
      sizes[`map-${size.name}`] = { total: bytes.total() };
      expect(bytes.total(), 'the map’s first view, every picture included').toBeLessThan(MAP_LIMIT);

      // Zoom: the buttons, the keys and the wheel; the scale grows and shrinks.
      const scale = async () => Number(await view.getAttribute('data-scale'));
      const s0 = await scale();
      await page.getByTestId('map-zoom-in').click();
      await expect.poll(scale).toBeGreaterThan(s0);
      await view.focus();
      await page.keyboard.press('-');
      await page.keyboard.press('-');
      await expect.poll(scale).toBeLessThan(s0 * 1.6);
      // A long drag far away: the block can always be brought back (its centre stays in the view).
      const box = (await view.boundingBox()) as { x: number; y: number; width: number; height: number };
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 4000, box.y + box.height / 2 + 4000, { steps: 8 });
      await page.mouse.up();
      const pin = page.getByTestId('map-lot-recorded').first();
      const pinBox = await pin.boundingBox();
      expect(pinBox, 'a recorded lot is still drawn on screen').not.toBeNull();

      // The years.
      await page.getByTestId('map-year-today').check({ force: true });
      await expect(view).toHaveAttribute('data-year', 'today');
      await page.getByTestId('map-year-photo-1939').check({ force: true });
      await expect(page.getByTestId('map-approximate')).toHaveText('The 1939 photograph is placed approximately.');
      await finite(page);
      await page.screenshot({ path: `${OUT}/map-1939-${size.name}.png` });
      await page.getByTestId('map-year-today').check({ force: true });
      await expect.poll(async () => page.locator('image.map-blockphoto').count()).toBeGreaterThan(0);
      await page.screenshot({ path: `${OUT}/map-today-${size.name}.png` });
    });

    test('the map from a Result: the lot is lit, and a lit lot digs', async ({ page }) => {
      await page.goto(`/lot/${PERCY}`);
      await expect(page.getByTestId('lc-on-map')).toHaveAttribute('href', `/map?lot=${PERCY}`);
      await page.goto(`/map?lot=${PERCY}`);
      await expect(page.getByTestId('map-view')).toHaveAttribute('data-ready', 'true');
      const lot = page.locator(`[data-lot="${PERCY}"]`);
      await expect(lot).toHaveAttribute('data-lit', 'true');
      await lot.focus();
      await expect(page.getByTestId('map-chip')).toContainText('2A Percy St');
      await expect(page.getByTestId('map-chip')).toContainText('Coal & Wood Yard, 1911 and 1931-35');
      await finite(page);
      await page.screenshot({ path: `${OUT}/map-lit-${size.name}.png` });
      await lot.press('Enter');
      await expect(page.getByTestId('dig')).toBeVisible();
      await page.getByTestId('dig-skip').click();
      await expect(page).toHaveURL(new RegExp(`/lot/${PERCY}$`));
    });

    test('sound: a header toggle, remembered, and the dig asks for its sounds', async ({ page }) => {
      await page.goto('/');
      const toggle = page.getByTestId('sound-toggle');
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');
      await expect(toggle).toHaveAccessibleName('Sound on');
      await finite(page);
      await page.locator('.site-header').screenshot({ path: `${OUT}/mark-header-${size.name}.png` });
      const asked = () => page.evaluate(() => (window as unknown as { __buriedSounds?: string[] }).__buriedSounds ?? []);
      await expect(page.getByTestId('lc-fact')).toBeVisible();
      await page.getByTestId('lc-address').fill('2A Percy St');
      await page.getByTestId('lc-address').press('Enter');
      await expect(page.getByTestId('dig-slip').first()).toBeAttached();
      await expect.poll(asked).toContain('flare');
      await page.waitForTimeout(700);
      await page.keyboard.press('PageDown');
      await expect.poll(asked).toContain('earth');
      for (let i = 0; i < 3; i++) await page.keyboard.press('PageDown');
      await expect(page).toHaveURL(/\/lot\/5451729$/);
      // Session 063: the rope's loop is retired; each plan scoops and its slip rustles.
      expect(await asked()).toContain('scoop');
      expect(await asked()).toContain('paper');
      expect(await asked()).not.toContain('rope');
      // The Result: off, and the choice is remembered.
      await page.getByTestId('sound-toggle').click();
      await expect(page.getByTestId('sound-toggle')).toHaveAttribute('aria-pressed', 'false');
      await page.reload();
      await expect(page.getByTestId('sound-toggle')).toHaveAttribute('aria-pressed', 'false');
      expect(await page.evaluate(() => localStorage.getItem('buried.sound'))).toBe('off');
      await page.goto('/sources');
      await expect(page.getByTestId('sources-sound')).toContainText('Sound effects: generated with ElevenLabs. Decoration.');
      await expect(page.getByTestId('sources-context')).toBeVisible();
    });

    test('the ways into the map from the Landing', async ({ page }) => {
      await page.goto('/');
      await expect(page.getByTestId('lc-map-button')).toHaveText('Explore the map');
      await expect(page.getByTestId('lc-map-button')).toHaveAttribute('href', '/map');
      // Session 062: the "Open the map" chip on the paper is gone (it sat under the lantern, unreadable); the
      // paper's margin still opens the map.
      await expect(page.getByTestId('lc-open-map')).toHaveCount(0);
      await finite(page);
      await page.screenshot({ path: `${OUT}/map-landing-${size.name}.png` });
      await page.getByTestId('lc-paper').click({ position: { x: 16, y: 16 } });
      await expect(page).toHaveURL(/\/map$/);
    });
  });
}

test('the mark reads at 16, 28 and 96 px', async ({ page }) => {
  await page.setViewportSize({ width: 220, height: 120 });
  await page.goto('/favicon.svg');
  const svg = await page.locator('svg').evaluate((el) => el.outerHTML);
  await page.goto('/how');
  await page.setContent(
    `<body style="margin:0;background:#121715;display:flex;gap:24px;align-items:end;padding:10px">${[16, 28, 96].map((s) => svg.replace('<svg ', `<svg width="${s}" height="${s}" `)).join('')}</body>`,
  );
  await page.screenshot({ path: `${OUT}/mark-sizes.png` });
});
