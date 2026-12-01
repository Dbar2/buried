import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { clampView, contentToWorld, fitView, frameOf, limitsFor, MAX_SCALE, tileMatrix, toMap, toScreen, worldToContent, zoomAbout } from './mapView';
import type { Box, View } from './mapView';

const close = (a: number, b: number, tol = 1e-6) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol * Math.max(1, Math.abs(a), Math.abs(b)));
const viewArb = fc.record({ scale: fc.double({ min: 0.05, max: 4, noNaN: true }), tx: fc.double({ min: -1e4, max: 1e4, noNaN: true }), ty: fc.double({ min: -1e4, max: 1e4, noNaN: true }) });
const ptArb = fc.tuple(fc.double({ min: -2000, max: 4000, noNaN: true }), fc.double({ min: -2000, max: 4000, noNaN: true }));
const sizeArb = fc.record({ width: fc.integer({ min: 200, max: 2400 }), height: fc.integer({ min: 200, max: 1600 }) });
const BLOCK: Box = { minX: 590, minY: 580, maxX: 1010, maxY: 1020 };

describe('the map view (P21)', () => {
  it('screen to map and back is the identity', () => {
    fc.assert(
      fc.property(viewArb, ptArb, (v, p) => {
        const back = toScreen(v, toMap(v, p));
        close(back[0], p[0]);
        close(back[1], p[1]);
      }),
    );
  });

  it('a zoom about a point keeps that point still, and the scale stays inside the limits', () => {
    fc.assert(
      fc.property(viewArb, ptArb, fc.double({ min: 0.1, max: 10, noNaN: true }), (v, p, factor) => {
        const l = { min: 0.05, max: MAX_SCALE };
        const before = toMap(v, p);
        const z = zoomAbout(v, p, factor, l);
        const after = toMap(z, p);
        close(after[0], before[0]);
        close(after[1], before[1]);
        expect(z.scale).toBeGreaterThanOrEqual(l.min);
        expect(z.scale).toBeLessThanOrEqual(l.max);
      }),
    );
  });

  it('the pan is clamped so the block’s centre is on screen, and a view that has it is left alone', () => {
    fc.assert(
      fc.property(viewArb, sizeArb, (v, size) => {
        const c = clampView(v, size, BLOCK);
        const [x, y] = toScreen(c, [800, 800]);
        expect(x).toBeGreaterThanOrEqual(-1e-6);
        expect(x).toBeLessThanOrEqual(size.width + 1e-6);
        expect(y).toBeGreaterThanOrEqual(-1e-6);
        expect(y).toBeLessThanOrEqual(size.height + 1e-6);
        expect(clampView(c, size, BLOCK)).toEqual(c);
        expect(c.scale).toBe(v.scale);
      }),
    );
  });

  it('the widest zoom shows the whole 1.6 km photograph; fitting a box puts it in the middle', () => {
    const l = limitsFor({ width: 1440, height: 700 }, { width: 1600, height: 1600 });
    expect(l.min).toBeCloseTo(700 / 1600);
    expect(l.max).toBe(4);
    const v: View = fitView({ width: 1440, height: 700 }, BLOCK, l);
    const [cx, cy] = toScreen(v, [800, 800]);
    close(cx, 720);
    close(cy, 350);
  });

  it('content and EPSG:26917 convert both ways, and a tile is laid with its corners in place', () => {
    const f = frameOf([631705, 4834165, 633305, 4835765]);
    expect(worldToContent(f, [631705, 4835765])).toEqual([0, 0]);
    expect(contentToWorld(f, [1600, 1600])).toEqual([633305, 4834165]);
    const corners = { top_left: [632300, 4835200] as const, top_right: [632700, 4835180] as const, bottom_right: [632720, 4834780] as const, bottom_left: [632320, 4834800] as const };
    const [a, b, c, d, e, g] = tileMatrix(f, corners, 2000, 2000);
    const at = (px: number, py: number) => [a * px + c * py + e, b * px + d * py + g];
    const tr = worldToContent(f, corners.top_right);
    const bl = worldToContent(f, corners.bottom_left);
    close(at(2000, 0)[0] as number, tr[0]);
    close(at(2000, 0)[1] as number, tr[1]);
    close(at(0, 2000)[0] as number, bl[0]);
    close(at(0, 2000)[1] as number, bl[1]);
  });
});
