/**
 * Small pure helpers for the lantern lens and the watchman's slip (spec 08 requirements 13.5 to 13.8, 14.2). No DOM.
 */

/** The lens radius in px (requirement 13.5), and the least share of the frame's width it may take. */
export const LENS_RADIUS_PX = 120;
export const LENS_MAX_SHARE = 0.32;
/** The lens eases toward the pointer in about this long (requirement 13.8). */
export const LENS_EASE_MS = 80;

/** The lens radius for a frame `frameWidth` px wide: 120 px, less on a narrow frame so the lens never fills it. */
export const lensRadius = (frameWidth: number): number => (frameWidth > 0 ? Math.max(48, Math.min(LENS_RADIUS_PX, Math.round(frameWidth * LENS_MAX_SHARE))) : LENS_RADIUS_PX);

/** A value kept inside `0..size`. Not a number gives 0. */
export const clampToFrame = (value: number, size: number): number => (Number.isFinite(value) ? Math.min(Math.max(value, 0), Math.max(size, 0)) : 0);

/**
 * One step of an exponential ease: `current` moves toward `target`, covering all but `1/e` of the way in `tauMs`.
 * With `tauMs <= 0` (reduced motion) it lands on the target at once. Never overshoots.
 */
export function easeToward(current: number, target: number, dtMs: number, tauMs: number): number {
  if (!(tauMs > 0) || !(dtMs > 0)) return !(tauMs > 0) ? target : current;
  return current + (target - current) * (1 - Math.exp(-dtMs / tauMs));
}

export type Rect = { left: number; top: number; right: number; bottom: number };

/** True when two rectangles share area (touching edges do not count). */
export const overlaps = (a: Rect, b: Rect): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/**
 * How far up (px, zero or more) to move `slip` so that it overlaps none of `controls` (requirement 14.2: the watchman's
 * slip never covers a control; where it would, it sits above it). Each step puts the slip `gap` px above the first
 * control it overlaps; a slip above a control stays above it as it rises, so the loop ends after at most one step per
 * control. An unobstructed slip gives 0.
 */
export function liftAbove(slip: Rect, controls: readonly Rect[], gap = 8): number {
  let lift = 0;
  for (let step = 0; step <= controls.length; step += 1) {
    const moved: Rect = { left: slip.left, right: slip.right, top: slip.top - lift, bottom: slip.bottom - lift };
    const hit = controls.find((c) => overlaps(moved, c));
    if (!hit) return lift;
    lift += moved.bottom - hit.top + gap;
  }
  return lift;
}
