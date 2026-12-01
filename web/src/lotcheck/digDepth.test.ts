import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { autoDepthAt, autoTotalMs, bottomOf, clampDepth, DETENT, depthState, MAX_SWING_DEG, snapDepth, stepDepth, SWING_REST, swingStep, TOP } from './digDepth';

const nArb = fc.integer({ min: 0, max: 6 });
const depthArb = fc.oneof(fc.double({ min: -5, max: 12, noNaN: true }), fc.constantFrom(Number.NaN, Infinity, -Infinity));

describe('depthState (P20)', () => {
  it('the depth stays in range; one current mark or "between"; the slips shown depend on the depth alone', () => {
    fc.assert(
      fc.property(nArb, depthArb, (n, depth) => {
        const s = depthState(depth, n);
        expect(s.depth).toBeGreaterThanOrEqual(TOP);
        expect(s.depth).toBeLessThanOrEqual(bottomOf(n));
        if (s.current !== 'between') {
          expect(Number.isInteger(s.current)).toBe(true);
          expect(s.current).toBeGreaterThanOrEqual(0);
          expect(s.current).toBeLessThanOrEqual(n);
          expect(Math.abs(s.depth - s.current)).toBeLessThanOrEqual(DETENT);
          expect(s.shown).toContain(s.current);
        }
        // Every mark above the lantern is shown, and none below it past the catch.
        for (let k = 0; k <= n; k++) expect(s.shown.includes(k)).toBe(k <= s.depth + DETENT);
        // A function of depth only: the same clamped depth gives the same state.
        expect(depthState(s.depth, n)).toEqual(s);
      }),
    );
  });

  it('snapping and stepping never leave the range, and a step lands on a mark or an end', () => {
    fc.assert(
      fc.property(nArb, depthArb, fc.constantFrom(1 as const, -1 as const), (n, depth, dir) => {
        const snapped = snapDepth(depth, n);
        expect(snapped).toBe(clampDepth(snapped, n));
        const stepped = stepDepth(depth, n, dir);
        expect(stepped).toBe(clampDepth(stepped, n));
        expect(Number.isInteger(stepped) || stepped === TOP || stepped === bottomOf(n)).toBe(true);
        if (dir > 0) expect(stepped).toBeGreaterThanOrEqual(clampDepth(depth, n));
        else expect(stepped).toBeLessThanOrEqual(clampDepth(depth, n));
      }),
    );
  });

  it('stepping down from the top visits every mark, then the bottom', () => {
    let d = TOP;
    const seen: number[] = [];
    for (let i = 0; i < 5; i++) {
      d = stepDepth(d, 2, 1);
      seen.push(d);
    }
    expect(seen).toEqual([0, 1, 2, bottomOf(2), bottomOf(2)]);
  });
});

describe('swingStep', () => {
  it('never passes the limit, and settles to rest when nothing moves', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.double({ min: -50, max: 50, noNaN: true }), fc.double({ min: 0, max: 100, noNaN: true })), { maxLength: 60 }), (inputs) => {
        let s = SWING_REST;
        for (const [speed, dt] of inputs) {
          s = swingStep(s, speed, dt);
          expect(Math.abs(s.angle)).toBeLessThanOrEqual(MAX_SWING_DEG + 1e-9);
        }
        for (let i = 0; i < 400; i++) s = swingStep(s, 0, 16);
        expect(Math.abs(s.angle)).toBeLessThan(0.05);
      }),
    );
  });
});

describe('autoDepthAt', () => {
  it('runs from the top to the bottom in about 2.5 s per plan, never backwards', () => {
    fc.assert(
      fc.property(nArb, (n) => {
        expect(autoDepthAt(0, n)).toBe(TOP);
        expect(autoDepthAt(autoTotalMs(n), n)).toBe(bottomOf(n));
        let last = -Infinity;
        for (let t = 0; t <= autoTotalMs(n); t += 50) {
          const d = autoDepthAt(t, n);
          expect(d).toBeGreaterThanOrEqual(last - 1e-9);
          last = d;
        }
      }),
    );
    expect(autoTotalMs(2)).toBe(800 + 2 * 2500 + 800);
  });
});
