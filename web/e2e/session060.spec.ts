/**
 * Session 060: the two bugs from the Nov 30 visit (the watchman's slip during a scroll, the suggestion list under
 * the coverage line), the outlines explained, the dig the visitor drives, the map, sound and the new mark. Run after
 * `npm run build`: `npx playwright test -c playwright.lotcheck.config.ts session060`. Screenshots go to
 * e2e/output/outlines-*.png, dig-*.png, map-*.png and mark-*.png.
 */
import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const OUT = 'e2e/output';
mkdirSync(OUT, { recursive: true });

const SIZES = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'phone', width: 390, height: 844 },
] as const;

const PERCY = '5451729';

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
  });
}
