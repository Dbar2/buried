import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { makeSheetTransform, worldToPixel } from '../block/sheetTransform';
import type { Pt, TileCorners } from '../block/sheetTransform';
import { checkSentence, findBannedWords } from '../evidence';
import type { WorldPolygon } from './compare';
import {
  applyPlacement,
  boundsCorners,
  boundsHoldLot,
  defaultStop,
  frameCaption,
  imaginedLine,
  layerKey,
  lensLabel,
  lensLayerFor,
  onLotFeatureIds,
  parseImagined,
  parsePhotos,
  photoPlacement,
  placementText,
  streetCaption,
  streetViewForSlip,
  tilePlacement,
  viewsOnLot,
  yearStops,
} from './photos';
import type { Bounds, FrameShown, ImaginedView, Photo, PlanLike } from './photos';

const PUBLIC = resolve(__dirname, '../../public/lotcheck');
const readJson = (path: string): unknown => JSON.parse(readFileSync(resolve(PUBLIC, path), 'utf8'));

const CORNERS: TileCorners = {
  top_left: [632312.268258896, 4835087.454831159],
  top_right: [632596.4688413026, 4835177.21913871],
  bottom_right: [632699.789440777, 4834849.898286615],
  bottom_left: [632415.5888583706, 4834760.1339790635],
};
const TRANSFORM = makeSheetTransform(CORNERS, 3626, 4096);

const box = (e: number, n: number, w: number, h: number): WorldPolygon => [[[e, n], [e + w, n], [e + w, n + h], [e, n + h], [e, n]]];

const photo = (over: Partial<Photo> & { id: string; year: number }): Photo => ({
  src: `/lotcheck/aerial/${over.id}.jpg`,
  label: `${over.year} aerial photograph, City of Toronto`,
  bounds: [632295, 4834745, 632715, 4835185],
  widthPx: 1680,
  heightPx: 1760,
  approximate: false,
  licence: '',
  attribution: '',
  dataset: '',
  note: '',
  sourceUrl: '',
  fetched: '',
  metresPerPixel: 0.25,
  ...over,
});
const PHOTOS = [photo({ id: 'today-2025', year: 2025 }), photo({ id: 'aerial-1939', year: 1939, approximate: true })];

const view = (slug: string, featureIds: string[], planName = 'the 1911 plan', about = 'about 1911'): ImaginedView => ({
  slug,
  featureIds,
  planSource: 'fip_v3_1911_229',
  planName,
  about,
  street: { src: `/lotcheck/imagined/${slug}-street.jpg`, widthPx: 1200, heightPx: 800, caption: 'The coal and wood yard.' },
  note: null,
});

const PLANS: PlanLike[] = [
  { sourceId: 'fip_v3_1911_229', planName: 'the 1911 plan', label: '1911 plan', years: '1911' },
  { sourceId: 'fip_v3_1935_229', planName: 'the 1931-35 plan', label: '1931-35 plan', years: '1931-35' },
];
const LOT = box(632500, 4834960, 12, 26);

describe('photoPlacement (P11)', () => {
  it('puts the four corners of a picture where worldToPixel puts the four world points, within 1 px', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 632000, max: 633000, noNaN: true }),
        fc.double({ min: 4834000, max: 4835500, noNaN: true }),
        fc.double({ min: 5, max: 600, noNaN: true }),
        fc.double({ min: 5, max: 600, noNaN: true }),
        fc.integer({ min: 100, max: 3000 }),
        fc.integer({ min: 100, max: 3000 }),
        fc.double({ min: -0.6, max: 0.6, noNaN: true }),
        fc.double({ min: 0.02, max: 0.5, noNaN: true }),
        (minE, minN, wM, hM, widthPx, heightPx, angle, pxPerMetre) => {
          // A tile turned by `angle` from north, with its own corners, like a real sidecar.
          const w = 4000;
          const h = 4000;
          const cos = Math.cos(angle) / pxPerMetre;
          const sin = Math.sin(angle) / pxPerMetre;
          const tl: Pt = [632400, 4835100];
          const corners: TileCorners = {
            top_left: tl,
            top_right: [tl[0] + w * cos, tl[1] + w * sin],
            bottom_left: [tl[0] + h * sin, tl[1] - h * cos],
            bottom_right: [tl[0] + w * cos + h * sin, tl[1] + w * sin - h * cos],
          };
          const t = makeSheetTransform(corners, w, h);
          const bounds: Bounds = [minE, minN, minE + wM, minN + hM];
          const p = photoPlacement(bounds, widthPx, heightPx, t);
          const imageCorners: Pt[] = [
            [0, 0],
            [widthPx, 0],
            [widthPx, heightPx],
            [0, heightPx],
          ];
          boundsCorners(bounds).forEach((world, i) => {
            const want = worldToPixel(t, world);
            const got = applyPlacement(p, imageCorners[i] as Pt);
            expect(Math.abs(got[0] - want[0])).toBeLessThan(1);
            expect(Math.abs(got[1] - want[1])).toBeLessThan(1);
          });
        },
      ),
      { numRuns: 200 },
    );
  });

  it('puts the committed photographs on the plan tile: north-west first, so the picture is turned with the tile', () => {
    const p = photoPlacement([632295, 4834745, 632715, 4835185], 1680, 1760, TRANSFORM);
    const nw = applyPlacement(p, [0, 0]);
    expect(nw[0]).toBeCloseTo(worldToPixel(TRANSFORM, [632295, 4835185])[0], 6);
    expect(placementText(p)).toMatch(/^matrix\((-?[\d.e+-]+ ){5}-?[\d.e+-]+\)$/);
  });

  it('places a plan tile in the first tile\'s pixels by its own corners: the same tile lands on itself', () => {
    const p = tilePlacement(CORNERS, 3626, 4096, TRANSFORM);
    for (const px of [[0, 0], [3626, 0], [3626, 4096], [0, 4096], [1000, 2000]] as Pt[]) {
      const got = applyPlacement(p, px);
      expect(got[0]).toBeCloseTo(px[0], 5);
      expect(got[1]).toBeCloseTo(px[1], 5);
    }
  });
});

describe('the committed indexes', () => {
  const photos = parsePhotos(readJson('aerial/aerial.json'));
  const imagined = parseImagined(readJson('imagined/imagined.json'));

  it('hold both photographs and every imagined view, and every file they name is on disk', () => {
    expect(photos.map((p) => p.id)).toEqual(['aerial-1939', 'today-2025']);
    expect(imagined.views.length).toBeGreaterThanOrEqual(9);
    for (const p of photos) expect(existsSync(resolve(PUBLIC, 'aerial', p.src.split('/').pop() as string)), p.src).toBe(true);
    for (const v of imagined.views) {
      expect(v.street, v.slug).not.toBeNull();
      expect(existsSync(resolve(PUBLIC, 'imagined', (v.street?.src as string).split('/').pop() as string)), v.slug).toBe(true);
    }
  });

  it('say 1939 is approximate and 2025 is not, and carry the licence and attribution the Sources page prints', () => {
    expect(photos.find((p) => p.year === 1939)?.approximate).toBe(true);
    expect(photos.find((p) => p.year === 2025)?.approximate).toBe(false);
    for (const p of photos) {
      expect(p.licence).toBe('Open Government Licence - Toronto');
      expect(p.attribution).toBe('Contains information licensed under the Open Government Licence - Toronto.');
    }
  });

  it('hold no banned word in any caption or line this site prints', () => {
    for (const v of imagined.views) {
      expect(findBannedWords(v.street?.caption ?? ''), v.slug).toEqual([]);
      expect(streetCaption(v)).toBe(v.street?.caption);
    }
  });

  it('drop an entry that is malformed, and an index that is not an index', () => {
    expect(parsePhotos(null)).toEqual([]);
    expect(parsePhotos({ photos: [{ id: 'x' }, 3] })).toEqual([]);
    expect(parseImagined({ views: [{ slug: 'a' }] }).views).toEqual([]);
    expect(parseImagined('nope').views).toEqual([]);
    expect(parsePhotos({ photos: [{ id: 'x', file: 'x.jpg', label: 'l', year: 2000, width_px: 1, height_px: 1, bounds: [5, 5, 1, 1] }] })).toEqual([]);
  });

  it('streetCaption never prints a caption with a banned word', () => {
    expect(streetCaption({ street: { src: '', widthPx: 1, heightPx: 1, caption: 'A clean yard' } })).toBe('A view imagined from the plan.');
    expect(streetCaption({ street: null })).toBe('A view imagined from the plan.');
  });
});

describe('which imagined views a lot may show (P13)', () => {
  const coal = view('coal-yard', ['use_a', 'bld_b']);
  const lumber = view('lumber-yard', ['use_c']);
  const rows = (kinds: Array<[string, 'on' | 'near']>) => [
    { kind: 'plan', lines: kinds.map(([featureId, k]) => ({ featureId, relation: { kind: k } })) },
    { kind: 'today' },
  ];

  it('offers a view only for a lettered use on the lot, never for one that is only next to it', () => {
    const on = onLotFeatureIds(rows([['use_a', 'on'], ['use_c', 'near']]));
    expect(viewsOnLot(on, [coal, lumber]).map((v) => v.slug)).toEqual(['coal-yard']);
    expect(viewsOnLot(onLotFeatureIds(rows([['use_a', 'near']])), [coal, lumber])).toEqual([]);
    expect(viewsOnLot(onLotFeatureIds(rows([])), [coal, lumber])).toEqual([]);
  });

  it('property: every offered view has a feature id that is on the lot; a lot with only near lines gets none', () => {
    const id = fc.constantFrom('use_a', 'bld_b', 'use_c', 'use_z');
    fc.assert(
      fc.property(fc.array(fc.tuple(id, fc.constantFrom('on', 'near')), { maxLength: 8 }), (lines) => {
        const on = onLotFeatureIds(rows(lines as Array<[string, 'on' | 'near']>));
        const offered = viewsOnLot(on, [coal, lumber]);
        for (const v of offered) expect(v.featureIds.some((f) => lines.some(([lf, k]) => lf === f && k === 'on'))).toBe(true);
        if (lines.every(([, k]) => k === 'near')) expect(offered).toEqual([]);
      }),
    );
  });

  it('keeps the verdict out of this module: it takes no check and reads no tag', () => {
    const source = readFileSync(resolve(__dirname, 'photos.ts'), 'utf8');
    expect(source).not.toMatch(/from '\.\/(lotCheck|computeLotCheck|lettering)'/);
    expect(source).not.toMatch(/\.tag\b|tagText/);
  });
});

describe('the row of years (P14)', () => {
  it('lists the plans, then 1939, then Today, with the plain labels, and starts on the first plan', () => {
    const { stops, todayPhoto, thenPhotos } = yearStops({ plans: PLANS, lot: LOT, photos: PHOTOS });
    expect(stops.map((s) => [s.year, s.label])).toEqual([
      ['1911', 'fire-insurance plan'],
      ['1931-35', 'fire-insurance plan'],
      ['1939', 'aerial photograph'],
      ['Today', 'aerial photograph'],
    ]);
    expect(todayPhoto?.year).toBe(2025);
    expect(thenPhotos.map((p) => p.year)).toEqual([1939]);
    expect(defaultStop(stops)?.key).toBe('fip_v3_1911_229');
    expect(stops[2]?.announce).toBe('Now showing the 1939 aerial photograph, placed approximately');
  });

  it('ends with Today even with no photograph, and says so in its label; a photograph that does not hold the lot is left out', () => {
    expect(yearStops({ plans: PLANS, lot: LOT, photos: [] }).stops.map((s) => [s.year, s.label]).pop()).toEqual(['Today', 'building outlines']);
    const elsewhere = [photo({ id: 'x', year: 2025, bounds: [600000, 4800000, 600100, 4800100] })];
    expect(boundsHoldLot(elsewhere[0]?.bounds as Bounds, LOT)).toBe(false);
    expect(yearStops({ plans: PLANS, lot: LOT, photos: elsewhere }).stops.map((s) => s.year)).toEqual(['1911', '1931-35', 'Today']);
  });

  it('property: in time order, no duplicate key, ends with Today, and never an imagined view', () => {
    const planArb = fc.record({ year: fc.integer({ min: 1850, max: 1960 }), id: fc.integer({ min: 0, max: 5 }) });
    const photoArb = fc.record({ year: fc.integer({ min: 1900, max: 2030 }), id: fc.integer({ min: 0, max: 5 }), holds: fc.boolean() });
    fc.assert(
      fc.property(fc.array(planArb, { maxLength: 6 }), fc.array(photoArb, { maxLength: 6 }), (plans, photos) => {
        const input = plans.map((p) => ({ sourceId: `plan_${p.id}`, planName: `the ${p.year} plan`, label: `${p.year} plan`, years: String(p.year) }));
        const pics = photos.map((p) => photo({ id: `ph_${p.id}`, year: p.year, bounds: p.holds ? [632295, 4834745, 632715, 4835185] : [600000, 4800000, 600100, 4800100] }));
        const { stops } = yearStops({ plans: input, lot: LOT, photos: pics });
        expect(stops.length).toBeGreaterThanOrEqual(1);
        expect(stops[stops.length - 1]?.key).toBe('today');
        expect(stops.filter((s) => s.key === 'today')).toHaveLength(1);
        expect(new Set(stops.map((s) => s.key)).size).toBe(stops.length);
        for (let i = 1; i < stops.length; i += 1) expect((stops[i] as (typeof stops)[number]).sortYear).toBeGreaterThanOrEqual((stops[i - 1] as (typeof stops)[number]).sortYear);
        // Every layer is a plan, a photograph or today: there is no imagined kind to hold.
        for (const s of stops) expect(['plan', 'photo', 'today']).toContain(s.layer.kind);
        expect(JSON.stringify(stops)).not.toMatch(/imagined/i);
        // The first stop is a plan when the lot has one.
        if (input.length > 0) expect(defaultStop(stops)?.layer.kind).toBe('plan');
      }),
      { numRuns: 200 },
    );
  });

  it('ignores a plan listed twice and the imagined views entirely', () => {
    const { stops } = yearStops({ plans: [...PLANS, ...PLANS], lot: LOT, photos: PHOTOS });
    expect(stops.map((s) => s.key)).toEqual(['fip_v3_1911_229', 'fip_v3_1935_229', 'photo:aerial-1939', 'today']);
  });
});

describe('the lens layer (P15)', () => {
  it('shows today over a plan or the 1939 photograph, and the first plan over Today', () => {
    const { stops } = yearStops({ plans: PLANS, lot: LOT, photos: PHOTOS });
    const byKey = (key: string) => stops.find((s) => s.key === key)?.layer as never;
    expect(lensLayerFor(byKey('fip_v3_1935_229'), stops)).toEqual({ kind: 'today' });
    expect(lensLayerFor(byKey('photo:aerial-1939'), stops)).toEqual({ kind: 'today' });
    expect(lensLayerFor(byKey('today'), stops)).toEqual({ kind: 'plan', sourceId: 'fip_v3_1911_229' });
    expect(lensLabel({ kind: 'today' }, stops)).toBe('today');
    expect(lensLabel({ kind: 'plan', sourceId: 'fip_v3_1911_229' }, stops)).toBe('1911');
  });

  it('gives no lens layer over Today when the lot has no plan', () => {
    const { stops } = yearStops({ plans: [], lot: LOT, photos: PHOTOS });
    expect(lensLayerFor({ kind: 'today' }, stops)).toBeNull();
  });

  it('property: never the chosen layer, never an imagined view, always a layer of the row', () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 1850, max: 1960 }), { minLength: 1, maxLength: 5 }), fc.boolean(), fc.nat(10), (plans, withPhotos, pick) => {
        const input = plans.map((y, i) => ({ sourceId: `plan_${i}`, planName: `the ${y} plan`, label: `${y} plan`, years: String(y) }));
        const { stops } = yearStops({ plans: input, lot: LOT, photos: withPhotos ? PHOTOS : [] });
        const chosen = stops[pick % stops.length] as (typeof stops)[number];
        const lens = lensLayerFor(chosen.layer, stops);
        expect(lens).not.toBeNull();
        if (lens) {
          expect(layerKey(lens)).not.toBe(layerKey(chosen.layer));
          expect(['plan', 'photo', 'today']).toContain(lens.kind);
          expect(stops.some((s) => layerKey(s.layer) === layerKey(lens))).toBe(true);
        }
      }),
      { numRuns: 200 },
    );
  });
});

describe("the dig slip's thumbnail (requirement 12.3)", () => {
  const coal = view('coal-yard', ['use_a']);
  it('goes only to a slip whose line is a use on the lot that a view is about', () => {
    expect(streetViewForSlip({ kind: 'use', featureId: 'use_a' }, [coal])?.slug).toBe('coal-yard');
    expect(streetViewForSlip({ kind: 'near', featureId: 'use_a' }, [coal])).toBeNull();
    expect(streetViewForSlip({ kind: 'nothing', featureId: null }, [coal])).toBeNull();
    expect(streetViewForSlip({ kind: 'today', featureId: null }, [coal])).toBeNull();
    expect(streetViewForSlip({ kind: 'use', featureId: 'use_other' }, [coal])).toBeNull();
    expect(streetViewForSlip({ kind: 'use', featureId: 'use_a' }, [{ ...coal, street: null }])).toBeNull();
  });
});

describe('the caption under the frame (P12)', () => {
  const shown: FrameShown[] = [
    { kind: 'plan', years: '1911' },
    { kind: 'plan', years: '1931-35' },
    { kind: 'photo', year: 1939, approximate: true },
    { kind: 'today', photoYear: 2025 },
    { kind: 'today', photoYear: null },
  ];

  it('names what is on screen, in plain words', () => {
    expect(frameCaption(shown[0] as FrameShown).text).toBe('The 1911 plan, as digitized.');
    expect(frameCaption(shown[1] as FrameShown).text).toBe('The 1931-35 plan, as digitized.');
    expect(frameCaption(shown[2] as FrameShown).text).toBe('1939 aerial photograph, City of Toronto, placed approximately.');
    expect(frameCaption(shown[3] as FrameShown).text).toBe('2025 aerial photograph, City of Toronto.');
    expect(frameCaption(shown[4] as FrameShown).text).toBe("Today's building outlines and lot lines, City of Toronto.");
    expect(frameCaption(shown[3] as FrameShown, 'today').text).toBe('Showing today underneath. 2025 aerial photograph, City of Toronto.');
    expect(frameCaption(shown[0] as FrameShown, 'plan').text).toBe('Showing the plan underneath. The 1911 plan, as digitized.');
    expect(imaginedLine('the 1911 plan').text).toBe('Imagined from the 1911 plan. Not a photograph.');
  });

  it('never says imagined, passes the sentence check and has no banned word; only the 1939 photograph says it is approximate', () => {
    for (const s of shown) {
      for (const underneath of [false, 'today', 'plan'] as const) {
        const c = frameCaption(s, underneath);
        expect(findBannedWords(c.text), c.text).toEqual([]);
        expect(checkSentence(c.text, c.pack).ok, c.text).toBe(true);
        expect(c.text).not.toMatch(/imagined|not a photograph/i);
        expect(c.text.includes('placed approximately')).toBe(s.kind === 'photo' && s.approximate);
        expect(c.text.startsWith('Showing')).toBe(underneath !== false);
      }
    }
  });

  it('property: for any years the caption holds them in its pack, and an imagined caption names its plan', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1800, max: 2030 }), fc.integer({ min: 1800, max: 2030 }), fc.boolean(), (a, b, approximate) => {
        const real = frameCaption({ kind: 'photo', year: a, approximate });
        expect(real.text).toContain(String(a));
        expect(checkSentence(real.text, real.pack).ok).toBe(true);
        expect(real.text).not.toMatch(/imagined/i);
        expect(real.text.includes('placed approximately')).toBe(approximate);
        expect(imaginedLine(`the ${b} plan`).text).toContain(`Imagined from the ${b} plan. Not a photograph.`);
      }),
    );
  });
});
