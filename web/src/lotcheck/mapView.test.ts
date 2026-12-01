import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { boxInView, boxOnScreen, clampView, contentToWorld, fitView, frameHeight, frameOf, hitRadius, isDoubleTap, limitsFor, MAX_SCALE, MIN_HIT_PX, OPENING_FILL, openingView, panBy, tileMatrix, toMap, toScreen, worldToContent, zoomAbout } from './mapView';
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

describe('the opening view, the frame and the touch rules (session 061)', () => {
  const l = { min: 0.05, max: MAX_SCALE };
  it('the block nearly fills its room (a 6 per cent margin), centred clear of the reserved strip', () => {
    expect(OPENING_FILL).toBeCloseTo(0.88, 12);
    fc.assert(
      fc.property(sizeArb, fc.integer({ min: 0, max: 150 }), (size, reserve) => {
        const v = openingView(size, BLOCK, l, reserve);
        const s = boxOnScreen(v, BLOCK);
        const room = { width: size.width - reserve, height: size.height };
        const fillW = (s.maxX - s.minX) / room.width;
        const fillH = (s.maxY - s.minY) / room.height;
        if (v.scale > l.min && v.scale < l.max) close(Math.max(fillW, fillH), OPENING_FILL, 1e-9);
        expect(s.maxX).toBeLessThanOrEqual(room.width + 1e-6);
        expect(boxInView(v, size, BLOCK)).toBe(true);
      }),
    );
  });

  it('a view that leaves part of the block off screen is not "in view"', () => {
    const v = openingView({ width: 1000, height: 600 }, BLOCK, l);
    expect(boxInView(panBy(v, 400, 0), { width: 1000, height: 600 }, BLOCK)).toBe(false);
    expect(boxInView(zoomAbout(v, [500, 300], 3, l), { width: 1000, height: 600 }, BLOCK)).toBe(false);
  });

  it('the frame reaches 24 px above the bottom, with a floor of 520 px, or 60 per cent of a phone', () => {
    expect(frameHeight(900, 300, false)).toBe(576);
    expect(frameHeight(700, 300, false)).toBe(520);
    expect(frameHeight(844, 400, true)).toBe(506);
    expect(frameHeight(844, 200, true)).toBe(620);
  });

  it('a double tap is two taps close in time and place', () => {
    expect(isDoubleTap(null, { t: 100, p: [0, 0] })).toBe(false);
    expect(isDoubleTap({ t: 0, p: [0, 0] }, { t: 250, p: [10, 10] })).toBe(true);
    expect(isDoubleTap({ t: 0, p: [0, 0] }, { t: 400, p: [0, 0] })).toBe(false);
    expect(isDoubleTap({ t: 0, p: [0, 0] }, { t: 100, p: [50, 0] })).toBe(false);
  });

  it('a lot smaller than 44 px on screen gets a target 44 px across; a larger one none', () => {
    fc.assert(
      fc.property(fc.double({ min: 0.05, max: 4, noNaN: true }), fc.double({ min: 0.5, max: 200, noNaN: true }), (scale, side) => {
        const box = { minX: 0, minY: 0, maxX: side, maxY: side };
        const r = hitRadius(box, scale);
        const across = Math.max(side * scale, 2 * r * scale);
        expect(across).toBeGreaterThanOrEqual(MIN_HIT_PX - 1e-9);
        if (side * scale >= MIN_HIT_PX) expect(r).toBe(0);
      }),
    );
  });
});
