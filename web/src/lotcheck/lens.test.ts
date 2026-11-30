import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { clampToFrame, easeToward, LENS_RADIUS_PX, lensRadius, liftAbove, overlaps } from './lens';
import type { Rect } from './lens';

const rect = (left: number, top: number, w: number, h: number): Rect => ({ left, top, right: left + w, bottom: top + h });
const rectArb = fc.record({ left: fc.integer({ min: 0, max: 400 }), top: fc.integer({ min: 0, max: 800 }), w: fc.integer({ min: 20, max: 300 }), h: fc.integer({ min: 20, max: 120 }) }).map((r) => rect(r.left, r.top, r.w, r.h));

describe('the lens', () => {
  it('has a 120 px radius on a wide frame and a smaller one on a narrow frame', () => {
    expect(lensRadius(760)).toBe(LENS_RADIUS_PX);
    expect(lensRadius(330)).toBe(106);
    expect(lensRadius(100)).toBe(48);
    expect(lensRadius(0)).toBe(LENS_RADIUS_PX);
  });

  it('keeps a pointer inside the frame', () => {
    expect(clampToFrame(-5, 100)).toBe(0);
    expect(clampToFrame(140, 100)).toBe(100);
    expect(clampToFrame(Number.NaN, 100)).toBe(0);
    fc.assert(fc.property(fc.double({ min: -1e4, max: 1e4, noNaN: true }), fc.integer({ min: 0, max: 2000 }), (v, s) => {
      const c = clampToFrame(v, s);
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c).toBeLessThanOrEqual(s);
    }));
  });

  it('eases toward the target, never past it, and lands at once with no easing', () => {
    expect(easeToward(0, 100, 16, 0)).toBe(100);
    expect(easeToward(0, 100, 0, 80)).toBe(0);
    expect(easeToward(0, 100, 80, 80)).toBeCloseTo(100 * (1 - Math.exp(-1)), 6);
    fc.assert(
      fc.property(fc.double({ min: -500, max: 500, noNaN: true }), fc.double({ min: -500, max: 500, noNaN: true }), fc.double({ min: 0.1, max: 500, noNaN: true }), (cur, target, dt) => {
        const next = easeToward(cur, target, dt, 80);
        const lo = Math.min(cur, target) - 1e-9;
        const hi = Math.max(cur, target) + 1e-9;
        expect(next).toBeGreaterThanOrEqual(lo);
        expect(next).toBeLessThanOrEqual(hi);
      }),
    );
  });
});

// P16: the watchman's slip sits above any control it would cover.
describe('P16: liftAbove', () => {
  it('does not move a slip that covers nothing, and lifts one that does just clear of the control', () => {
    const slip = rect(60, 700, 280, 60);
    expect(liftAbove(slip, [rect(400, 700, 100, 40)])).toBe(0);
    expect(liftAbove(slip, [rect(0, 760, 300, 40)])).toBe(0);
    const lift = liftAbove(slip, [rect(100, 720, 100, 44)], 8);
    expect(lift).toBe(760 - 720 + 8);
    expect(overlaps({ ...slip, top: slip.top - lift, bottom: slip.bottom - lift }, rect(100, 720, 100, 44))).toBe(false);
  });

  it('property: the lifted slip overlaps no control; a clear slip is not moved; the lift is never negative', () => {
    fc.assert(
      fc.property(rectArb, fc.array(rectArb, { maxLength: 8 }), (slip, controls) => {
        const lift = liftAbove(slip, controls);
        expect(lift).toBeGreaterThanOrEqual(0);
        const moved: Rect = { left: slip.left, right: slip.right, top: slip.top - lift, bottom: slip.bottom - lift };
        for (const c of controls) expect(overlaps(moved, c), JSON.stringify({ slip, c, lift })).toBe(false);
        if (!controls.some((c) => overlaps(slip, c))) expect(lift).toBe(0);
      }),
      { numRuns: 500 },
    );
  });

  it('treats touching edges as clear', () => {
    expect(overlaps(rect(0, 0, 10, 10), rect(10, 0, 10, 10))).toBe(false);
    expect(overlaps(rect(0, 0, 10, 10), rect(9, 9, 10, 10))).toBe(true);
  });
});
