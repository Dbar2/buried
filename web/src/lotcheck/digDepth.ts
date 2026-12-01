/**
 * The dig the visitor drives (spec 08 requirement 16). Pure: a depth goes in, what to draw comes out.
 *
 * Depth is measured in marks: 0 is Today, 1 the newest plan, `n` the oldest. The lantern starts above the ground
 * (`TOP`) and the dig ends below the last mark (`bottomOf(n)`). The slips shown depend on the depth alone (P20).
 */

/** The lantern starts this far above the ground line, and ends this far below the last mark. */
export const TOP = -0.5;
export const BELOW_BOTTOM = 0.45;
/** Within this many marks of a mark the lantern is "at" it, and its slip is the current one. */
export const DETENT = 0.15;
/** A target this close to a mark snaps onto it when the visitor stops: the soft catch. */
export const SNAP = 0.3;
/** The swing: never more than this many degrees either way. */
export const MAX_SWING_DEG = 6;
/** The automatic descent ("Lower it for me"): to the ground, then per plan down and a pause, then the bottom. */
export const AUTO_GROUND_MS = 800;
export const AUTO_DOWN_MS = 1300;
export const AUTO_PAUSE_MS = 1200;
export const AUTO_BOTTOM_MS = 800;

export const bottomOf = (n: number): number => Math.max(0, n) + BELOW_BOTTOM;

/** A depth kept inside the dig's range. Not a number is the top. */
export function clampDepth(depth: number, n: number): number {
  if (!Number.isFinite(depth)) return TOP;
  return Math.min(bottomOf(n), Math.max(TOP, depth));
}

export type DepthState = {
  depth: number;
  /** The mark the lantern is at, or "between" marks (or above the ground, or past the last). */
  current: number | 'between';
  /** The marks whose slips are on show: every mark the lantern has reached, by index. */
  shown: number[];
  atBottom: boolean;
};

export function depthState(depth: number, n: number): DepthState {
  const d = clampDepth(depth, n);
  const nearest = Math.round(d);
  const current = nearest >= 0 && nearest <= n && Math.abs(d - nearest) <= DETENT ? nearest : 'between';
  const shown: number[] = [];
  for (let k = 0; k <= n; k++) if (k <= d + DETENT) shown.push(k);
  return { depth: d, current, shown, atBottom: d >= bottomOf(n) - 1e-6 };
}

/** The soft catch: a target near a mark settles on it. Anywhere else it stays put (inside the range). */
export function snapDepth(target: number, n: number): number {
  const t = clampDepth(target, n);
  const nearest = Math.round(t);
  if (nearest >= 0 && nearest <= n && Math.abs(t - nearest) < SNAP) return nearest;
  return t;
}

/** One step for reduced motion and the keys that jump: to the next mark down (or the bottom), or up (or the top). */
export function stepDepth(depth: number, n: number, dir: 1 | -1): number {
  const d = clampDepth(depth, n);
  if (dir > 0) {
    for (let k = 0; k <= n; k++) if (k > d + 1e-6) return k;
    return bottomOf(n);
  }
  for (let k = n; k >= 0; k--) if (k < d - 1e-6) return k;
  return TOP;
}

export type Swing = { angle: number; velocity: number };
export const SWING_REST: Swing = { angle: 0, velocity: 0 };

const STIFFNESS = 60; // per s^2
const DAMPING = 7; // per s
const LEAN_PER_SPEED = 4; // degrees per mark per second

/**
 * A damped pendulum: the lantern leans against the way it moves (`speed` in marks per second, positive going down)
 * and swings back to rest when it stops. Never more than `MAX_SWING_DEG`.
 */
export function swingStep(s: Swing, speed: number, dtMs: number): Swing {
  if (!(dtMs > 0)) return s;
  const lean = Math.max(-MAX_SWING_DEG, Math.min(MAX_SWING_DEG, -speed * LEAN_PER_SPEED));
  let { angle, velocity } = s;
  const steps = Math.max(1, Math.ceil(dtMs / 8));
  const dt = dtMs / 1000 / steps;
  for (let i = 0; i < steps; i++) {
    const acc = -STIFFNESS * (angle - lean) - DAMPING * velocity;
    velocity += acc * dt;
    angle += velocity * dt;
    if (angle > MAX_SWING_DEG) {
      angle = MAX_SWING_DEG;
      velocity = Math.min(0, velocity);
    } else if (angle < -MAX_SWING_DEG) {
      angle = -MAX_SWING_DEG;
      velocity = Math.max(0, velocity);
    }
  }
  return { angle, velocity };
}

/** How long the automatic descent takes with `n` plans. */
export const autoTotalMs = (n: number): number => AUTO_GROUND_MS + Math.max(0, n) * (AUTO_DOWN_MS + AUTO_PAUSE_MS) + AUTO_BOTTOM_MS;

const smooth = (v: number): number => v * v * (3 - 2 * v);

/** The automatic descent's depth at `t` ms. Past the end it is the bottom. */
export function autoDepthAt(t: number, n: number): number {
  const time = Math.max(0, t);
  if (time < AUTO_GROUND_MS) return TOP + (0 - TOP) * smooth(time / AUTO_GROUND_MS);
  let at = AUTO_GROUND_MS;
  for (let k = 1; k <= n; k++) {
    if (time < at + AUTO_DOWN_MS) return k - 1 + smooth((time - at) / AUTO_DOWN_MS);
    at += AUTO_DOWN_MS;
    if (time < at + AUTO_PAUSE_MS) return k;
    at += AUTO_PAUSE_MS;
  }
  if (time < at + AUTO_BOTTOM_MS) return n + BELOW_BOTTOM * smooth((time - at) / AUTO_BOTTOM_MS);
  return bottomOf(n);
}

/** Wheel and touch input, in marks: about four wheel notches, or a third of the window's height, per mark. */
export const WHEEL_PX_PER_MARK = 400;
export const TOUCH_SHARE_PER_MARK = 0.33;
export function wheelMarks(deltaY: number, deltaMode: number): number {
  const px = deltaMode === 1 ? deltaY * 32 : deltaMode === 2 ? deltaY * 800 : deltaY;
  return px / WHEEL_PX_PER_MARK;
}
