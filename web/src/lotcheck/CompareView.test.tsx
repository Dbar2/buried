import fc from 'fast-check';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { TileCorners } from '../block/sheetTransform';
import { findBannedWords } from '../evidence';
import { CompareView } from './CompareView';
import type { ComparePlan } from './CompareView';
import type { WorldPolygon } from './compare';
import type { Photo } from './photos';
import type { Pictures } from './usePictures';

const CORNERS: TileCorners = {
  top_left: [632312.268258896, 4835087.454831159],
  top_right: [632596.4688413026, 4835177.21913871],
  bottom_right: [632699.789440777, 4834849.898286615],
  bottom_left: [632415.5888583706, 4834760.1339790635],
};
const box = (e: number, n: number, w: number, h: number): WorldPolygon => [[[e, n], [e + w, n], [e + w, n + h], [e, n + h], [e, n]]];
const PLANS: ComparePlan[] = [
  { sourceId: 'fip_v3_1911_229', planName: 'the 1911 plan', label: '1911 plan', years: '1911', tile: { src: '/data/tiles/a.jpg', widthPx: 3626, heightPx: 4096, corners: CORNERS } },
  { sourceId: 'fip_v3_1935_229', planName: 'the 1931-35 plan', label: '1931-35 plan', years: '1931-35', tile: { src: '/data/tiles/b.jpg', widthPx: 3626, heightPx: 4096, corners: CORNERS } },
];
const LOT = box(632500, 4834960, 12, 26);
const render = (over: Partial<Parameters<typeof CompareView>[0]> = {}) =>
  renderToStaticMarkup(<CompareView plans={PLANS} lot={LOT} buildings={[box(632510, 4834970, 8, 8)]} lots={[LOT]} loadPlan={false} {...over} />);

const photo = (id: string, year: number, approximate: boolean): Photo => ({
  id,
  src: `/lotcheck/aerial/${id}.jpg`,
  year,
  label: `${year} aerial photograph, City of Toronto`,
  bounds: [632295, 4834745, 632715, 4835185],
  widthPx: 1680,
  heightPx: 1760,
  approximate,
  licence: '',
  attribution: '',
  dataset: '',
  note: '',
  sourceUrl: '',
  fetched: '',
  metresPerPixel: 0.25,
});
const READY: Pictures = { status: 'ready', photos: [photo('aerial-1939', 1939, true), photo('today-2025', 2025, false)], views: [], how: '' };
const inputOf = (html: string, testId: string): string => new RegExp(`<input[^>]*data-testid="${testId}"[^>]*>`).exec(html)?.[0] ?? '';

describe('the row of years', () => {
  it('is one radio group named Years: the plans, 1939, Today, each with its year and its plain label, the first plan chosen', () => {
    const html = render({ pictures: READY });
    expect(html).toContain('role="radiogroup" aria-label="Years"');
    const years = html.slice(html.indexOf('data-testid="lc-years"'), html.indexOf('lc-underneath'));
    expect(years.match(/type="radio"/g)).toHaveLength(4);
    expect(years).toMatch(/1911<\/span><span class="lc-stop-label">fire-insurance plan[\s\S]*1931-35<\/span><span class="lc-stop-label">fire-insurance plan[\s\S]*1939<\/span><span class="lc-stop-label">aerial photograph[\s\S]*Today<\/span><span class="lc-stop-label">aerial photograph/);
    expect(inputOf(html, 'lc-year-fip_v3_1911_229')).toContain('checked=""');
    expect(inputOf(html, 'lc-year-fip_v3_1935_229')).not.toContain('checked=""');
    expect(inputOf(html, 'lc-year-today')).not.toContain('checked=""');
  });

  it('puts the instruction, the years and the button above the frame and the caption under it, and holds no divider and no imagined choice', () => {
    const html = render({ pictures: READY });
    expect(html).toContain('Step through the years. Hold the lantern over the picture to see what stands there today.');
    expect(html.indexOf('lc-instruction')).toBeLessThan(html.indexOf('data-testid="lc-years"'));
    expect(html.indexOf('data-testid="lc-years"')).toBeLessThan(html.indexOf('data-testid="lc-underneath"'));
    expect(html.indexOf('data-testid="lc-underneath"')).toBeLessThan(html.indexOf('data-testid="lc-frame"'));
    expect(html.indexOf('data-testid="lc-frame"')).toBeLessThan(html.indexOf('data-testid="lc-caption"'));
    expect(html).not.toContain('role="slider"');
    expect(html).not.toMatch(/Imagined,|Today, outlines|Today, photo|lc-divider|lc-chip/);
  });

  it('starts on the stop it is given, and Today gets the other instruction', () => {
    const today = render({ pictures: READY, initialStop: 3 });
    expect(inputOf(today, 'lc-year-today')).toContain('checked=""');
    expect(today).toContain('Hold the lantern over the picture to see what stood here.');
    expect(today).not.toContain('Step through the years');
    expect(inputOf(render({ pictures: READY, initialStop: 1 }), 'lc-year-fip_v3_1935_229')).toContain('checked=""');
  });

  it('keeps the Today stop when there is one plan and no photograph, and says it shows the outlines', () => {
    const html = render({ plans: [PLANS[0] as ComparePlan], pictures: { status: 'ready', photos: [], views: [], how: '' } });
    expect(html.match(/type="radio"/g)).toHaveLength(2);
    expect(html).toContain('building outlines');
  });

  it('names the plan in the caption, offers "Show today underneath" and announces politely', () => {
    const html = render({ pictures: READY });
    expect(html).toContain('The 1911 plan, as digitized.');
    expect(html).toMatch(/<button[^>]*aria-pressed="false"[^>]*data-testid="lc-underneath"[^>]*>Show today underneath<\/button>/);
    expect(html).toContain('Loading the plan.');
    expect(html).toContain('aria-live="polite"');
    expect(findBannedWords(html.replace(/<[^>]+>/g, ' '))).toEqual([]);
  });

  it('does not request the tile or a photograph before the text is on screen', () => {
    const html = render({ loadPlan: false, pictures: READY });
    expect(html).not.toContain('<image');
    expect(html).not.toContain('a.jpg');
    expect(html).not.toContain('today-2025.jpg');
  });
});

describe('the frame', () => {
  it('draws the lot outline last, on top of the pictures, with the "where it stood" outlines under it', () => {
    const html = render({ stood: [box(632503, 4834963, 6, 8), box(632505, 4834970, 4, 4)] });
    expect(html.match(/data-testid="lc-stood"/g)).toHaveLength(2);
    const overlay = html.slice(html.indexOf('lc-overlay'));
    expect(overlay.indexOf('lc-stood')).toBeLessThan(overlay.indexOf('class="lc-outline-casing"'));
    expect(overlay.indexOf('class="lc-outline-casing"')).toBeLessThan(overlay.indexOf('class="lc-outline"'));
    // The pictures hold no outline of their own.
    const pictures = html.slice(html.indexOf('data-testid="lc-pictures"'), html.indexOf('lc-overlay'));
    expect(pictures).not.toContain('lc-outline');
  });

  // P5: the year never moves the outline or the viewBox.
  it('P5: the outline path and the viewBox are the same whichever year is chosen, at either aspect', () => {
    const outline = (html: string) => new RegExp(`d="([^"]+)"[^>]*data-testid="lc-outline"`).exec(html)?.[1];
    const viewBoxes = (html: string) => [...new Set(html.match(/viewBox="([^"]+)"/g))];
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 3 }), fc.constantFrom(1, 4 / 3, 3 / 2), (stop, aspect) => {
        const html = render({ pictures: READY, initialStop: stop, aspect });
        const ref = render({ pictures: READY, initialStop: 0, aspect });
        expect(outline(html)).toBeTruthy();
        expect(outline(html)).toBe(outline(ref));
        expect(viewBoxes(html)).toEqual(viewBoxes(ref));
        expect(viewBoxes(html)).toHaveLength(1);
      }),
      { numRuns: 40 },
    );
  });

  it('is a 4:3 viewBox for a wide frame and a square one for a phone', () => {
    const vb = (h: string) => (/viewBox="([^"]+)"/.exec(h)?.[1] ?? '').split(' ').map(Number);
    const [, , w1, h1] = vb(render());
    const [, , w2, h2] = vb(render({ aspect: 1 }));
    expect((w1 as number) / (h1 as number)).toBeCloseTo(4 / 3, 1);
    expect((w2 as number) / (h2 as number)).toBeCloseTo(1, 1);
  });

  it('is one picture for the whole frame: the lens is absent until the pointer is over it', () => {
    const html = render({ pictures: READY });
    expect(html).not.toContain('lc-lens"');
    expect(html).toContain('data-lens="off"');
    expect(html).toContain('data-layer="fip_v3_1911_229"');
    expect(html).toContain('data-now="outlines"');
  });
});
