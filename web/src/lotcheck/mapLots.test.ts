import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { findBannedWords } from '../evidence';
import { industrialLots } from './landing';
import { countOf, fogLabelPoints, lotClasses, mapCount, parseMapLots } from './mapLots';
import { computeMapLots } from './mapLotsIndex';
import { realWorld } from './testing/realWorld';

describe('lotClasses (P22)', () => {
  it('every lot is in exactly one class, and the recorded count is the recorded set among the lots', () => {
    const id = fc.integer({ min: 0, max: 30 }).map(String);
    fc.assert(
      fc.property(fc.uniqueArray(id), fc.array(id), fc.array(id), (lots, recorded, next) => {
        const classes = lotClasses(lots, new Set(recorded), new Set(next));
        expect([...classes.keys()].sort()).toEqual([...lots].sort());
        expect(countOf(classes, 'recorded') + countOf(classes, 'next') + countOf(classes, 'none')).toBe(lots.length);
        expect(countOf(classes, 'recorded')).toBe(lots.filter((l) => recorded.includes(l)).length);
        for (const l of lots) if (recorded.includes(l)) expect(classes.get(l)).toBe('recorded');
      }),
    );
  });

  it('the card sentence has no banned word and carries the counts', () => {
    expect(mapCount(11, 168).text).toBe('11 lots with something recorded. 168 lots on this block. One block of Toronto so far.');
    expect(mapCount(1, 2).text).toBe('1 lot with something recorded. 2 lots on this block. One block of Toronto so far.');
    expect(findBannedWords(mapCount(11, 168).text)).toEqual([]);
  });

  it('fog labels sit away from the covered area, inside the frame, and are few', () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 1500, noNaN: true }), fc.double({ min: 0, max: 1500, noNaN: true }), fc.double({ min: 10, max: 600, noNaN: true }), (x, y, s) => {
        const box = { minX: x, minY: y, maxX: x + s, maxY: y + s };
        const pts = fogLabelPoints({ width: 1600, height: 1600 }, box);
        expect(pts.length).toBeLessThanOrEqual(6);
        for (const [px, py] of pts) {
          expect(px).toBeGreaterThan(0);
          expect(py).toBeLessThan(1600);
          const inside = px >= box.minX && px <= box.maxX && py >= box.minY && py <= box.maxY;
          expect(inside).toBe(false);
        }
      }),
    );
  });

  it('a malformed index is an empty set', () => {
    for (const raw of [null, 1, 'x', {}, { next: 'a' }]) expect(parseMapLots(raw).next.size).toBe(0);
    expect([...parseMapLots({ next: ['a', 2, 'b'] }).next]).toEqual(['a', 'b']);
  });
});

describe('the map’s lots on the committed data', () => {
  it('the committed map-lots.json equals a fresh run, and the recorded count equals the Landing’s', async () => {
    const w = await realWorld();
    const committed = JSON.parse(readFileSync(fileURLToPath(new URL('../../public/lotcheck/map-lots.json', import.meta.url)), 'utf8'));
    expect(committed).toEqual(computeMapLots(w.data));
    const recorded = new Set(industrialLots(w.data.evidence, w.lots, w.addresses, w.data.registry).map((t) => t.lotId));
    const index = parseMapLots(committed);
    const classes = lotClasses([...index.covered], recorded, index.next);
    expect(countOf(classes, 'recorded')).toBe(recorded.size);
    expect(recorded.size).toBe(11);
    expect(classes.size).toBe(168);
  }, 120_000);
});
