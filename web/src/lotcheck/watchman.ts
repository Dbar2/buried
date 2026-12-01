/**
 * The watchman (spec 08 requirement 14): which line he says, when, and whether he has been sent away. Pure, so a
 * test can read every rule. He says what to do next and never a finding; the lines are fixed copy (`copy.ts`).
 */
import { lensUsedPlan, WATCHMAN } from './copy';
import type { LotTag } from './copy';

/** After this long with nothing typed on the Landing he suggests an address (requirement 14.3). */
export const IDLE_MS = 12000;

/** What the lens shows when it is first used: today (over a plan or the 1939 photograph), or a plan (over Today), with the plan's year label. */
export type LensShows = { kind: 'today' } | { kind: 'plan'; year: string };

export type Situation =
  | { page: 'landing'; typed: boolean; idle: boolean }
  | { page: 'result'; tag: LotTag; lensUsed: boolean; lensShows?: LensShows }
  | { page: 'not_dug' }
  | { page: 'not_found' }
  | { page: 'quiet' };

/** The line for a situation, or null when he has nothing to say. During the dig and on the other pages he is not shown at all (`quiet`). */
export function watchmanLine(s: Situation): string | null {
  switch (s.page) {
    case 'landing':
      // Once the visitor has typed, he keeps quiet: the field has its own message.
      return s.typed ? null : s.idle ? WATCHMAN.landingIdle : WATCHMAN.landing;
    case 'result':
      // A lot the plans do not cover yet is a "not dug yet" lot, whatever page shows it.
      if (s.tag === 'not_covered') return WATCHMAN.notDug;
      // He names the layer the lens shows: "today" over a plan or the photograph, the plan's year over Today.
      if (s.lensUsed) return s.lensShows?.kind === 'plan' ? lensUsedPlan(s.lensShows.year) : WATCHMAN.lensUsed;
      // "Found something" is said only where the plans letter a use on or next to the lot; a quiet lot gets the plain line.
      return s.tag === 'no_industrial' ? WATCHMAN.resultQuiet : WATCHMAN.result;
    case 'not_dug':
      return WATCHMAN.notDug;
    case 'not_found':
      return WATCHMAN.notFound;
    default:
      return null;
  }
}

/** True once the Landing has waited `IDLE_MS` with nothing typed. */
export const idleDue = (elapsedMs: number, typed: boolean): boolean => !typed && elapsedMs >= IDLE_MS;

export const DISMISSED_KEY = 'buried.watchman.dismissed';

/** The slip folds away by itself this long after it appears (requirement 14.8). */
export const SLIP_MS = 7000;

/** On the Result the slip folds once the visitor has scrolled this far from where it opened (session 061). */
export const SCROLL_FOLD_PX = 200;
/** Whether a scroll from `base` to `now` folds the slip. Pure. */
export const scrollFolds = (base: number, now: number): boolean => Math.abs(now - base) > SCROLL_FOLD_PX;

/**
 * Whether the speech slip is unfolded. `suppressed` is set when the visitor has begun to use the lens or the years on a
 * phone: a new line then waits for a tap on the ghost instead of unfolding by itself. `again` is true once the slip has
 * folded at least once, so its first arrival (which waits for the ghost to drift up) differs from a later unfolding.
 */
export type SlipState = { open: boolean; suppressed: boolean; again: boolean };
export type SlipEvent = 'line' | 'timeout' | 'use' | 'tap' | 'scroll';
export const SLIP_START: SlipState = { open: true, suppressed: false, again: false };

/** A new line unfolds the slip (unless the visitor is busy with the picture on a phone), the timer folds it, using the picture folds it at once, and a tap on the ghost unfolds the last line again. Pure. */
export function slipReduce(s: SlipState, e: SlipEvent): SlipState {
  switch (e) {
    case 'line':
      return s.suppressed || s.open ? s : { ...s, open: true };
    case 'timeout':
      return s.open ? { ...s, open: false, again: true } : s;
    case 'use':
      return { open: false, suppressed: true, again: s.again || s.open };
    case 'tap':
      return { open: true, suppressed: false, again: true };
    case 'scroll':
      // A scroll on the Result folds the slip (session 061) but, unlike using the picture on a phone, does not hold
      // back the next line: a new line (the lens's) unfolds it again.
      return s.open ? { ...s, open: false, again: true } : s;
  }
}

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

/** Whether the visitor has sent him away for this visit. A storage that throws (a private window) counts as not dismissed. */
export function isDismissed(storage: StorageLike | null): boolean {
  try {
    return storage?.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismiss(storage: StorageLike | null): void {
  try {
    storage?.setItem(DISMISSED_KEY, '1');
  } catch {
    // Without storage he comes back on the next page; that is all.
  }
}
