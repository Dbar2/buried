import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import * as copy from './copy';
import { liftAbove } from './lens';
import type { Rect } from './lens';
import { ART } from './night';
import { sound } from './sound';
import { dismiss, isDismissed, scrollFolds, SLIP_MS, SLIP_START, slipReduce } from './watchman';

const isPhone = (): boolean => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(max-width: 719px)').matches;

/** The height of the page's sticky header: a slip lifted above it would be under the header, so it is not shown instead. */
const HEADER_PX = 56;

/** The one re-check after the slip opens, once the page's data has had time to arrive. */
const SETTLE_MS = 600;

/** He makes his sound once per page (the page's path and query; an in-place navigation is a new page). */
let ghostSoundedFor: string | null = null;
const pageKey = (): string => (typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '');

/** The instruction line and the picture of the compare view, when they are in view: on a phone the slip is never over them. */
function pictureRects(): Rect[] {
  const out: Rect[] = [];
  for (const el of Array.from(document.querySelectorAll('.lc-instruction, .lc-frame'))) {
    const r = el.getBoundingClientRect();
    if (r.width >= 1 && r.height >= 1) out.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
  }
  return out;
}

const storage = (): Storage | null => {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
};

/** Whether he has been sent away for this visit, and the way to send him. */
export function useWatchmanDismissed(): [boolean, () => void] {
  const [gone, setGone] = useState(() => isDismissed(storage()));
  const send = useCallback(() => {
    dismiss(storage());
    setGone(true);
  }, []);
  return [gone, send];
}

const CONTROLS = 'a[href], button, input, select, textarea, summary, [role="button"], [tabindex]:not([tabindex="-1"])';

/** The rectangles of the page's visible controls, outside the watchman himself. */
function controlRects(own: Element | null): Rect[] {
  const out: Rect[] = [];
  for (const el of Array.from(document.querySelectorAll(CONTROLS))) {
    if (own?.contains(el)) continue;
    // A large pan-and-zoom view (the map) is not a control the slip must step over; it would push the slip off the page.
    if (el.closest('[data-watchman-ignore]')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > window.innerHeight) continue;
    out.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
  }
  return out;
}

/**
 * The watchman (requirement 14): a small ghost with a watchman's cap and a lantern at the bottom left of the window,
 * with a paper speech slip beside him. He is decoration: his line says what to do next and never a finding. The
 * slip is real text in a polite live region with a close button that sends him away for the visit. Where the slip
 * would cover a control it is lifted above it (`liftAbove`). The slip folds away by itself after `SLIP_MS`, and at
 * once when a phone visitor starts using the lens or the years; the ghost is a button that unfolds the last line
 * again. On a phone the slip is never over the instruction line or the picture: it sits above them, or is not shown. He is hidden in print (CSS). With no `line` he is not
 * drawn, and he is not drawn once dismissed.
 */
export function Watchman({ line, action, noLift = false, foldOnScroll = false }: { line: string | null; action?: ReactNode; noLift?: boolean; foldOnScroll?: boolean }) {
  const [gone, send] = useWatchmanDismissed();
  const root = useRef<HTMLElement>(null);
  const slip = useRef<HTMLDivElement>(null);
  const lift = useRef(0);
  const [lifted, setLifted] = useState(0);
  const [blocked, setBlocked] = useState(false);
  // The slip starts unfolded: it folds after SLIP_MS, and a new line or a tap on him unfolds it again.
  const [state, dispatch] = useReducer(slipReduce, SLIP_START);
  const seenLine = useRef(line);

  // The first time he appears on a page, a soft sound (requirement 18.2): once per page, never on a scroll.
  useEffect(() => {
    if (gone || line === null || ghostSoundedFor === pageKey()) return;
    ghostSoundedFor = pageKey();
    sound.play('ghost');
  }, [gone, line]);

  useEffect(() => {
    if (line !== seenLine.current) {
      seenLine.current = line;
      if (line !== null) dispatch('line');
    }
  }, [line]);

  // The slip folds away by itself SLIP_MS after it appears: after it unfolds, and after a new line (the time starts again).
  useEffect(() => {
    if (!state.open || line === null) return;
    const timer = window.setTimeout(() => dispatch('timeout'), SLIP_MS);
    return () => window.clearTimeout(timer);
  }, [state.open, line]);

  // On a phone, starting to use the lens or the years folds the slip at once: it is in the way of the picture.
  useEffect(() => {
    const onUse = (event: Event) => {
      if (!isPhone()) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('.lc-compare')) dispatch('use');
    };
    document.addEventListener('pointerdown', onUse, true);
    document.addEventListener('change', onUse, true);
    return () => {
      document.removeEventListener('pointerdown', onUse, true);
      document.removeEventListener('change', onUse, true);
    };
  }, []);

  // On the Result (session 061): a scroll of more than SCROLL_FOLD_PX from where the slip opened folds it, so it
  // never sits over the legend or the picture. The ghost stays; a tap unfolds it.
  useEffect(() => {
    if (!foldOnScroll || !state.open) return;
    const posOf = (target: EventTarget | null): number => (target instanceof Element ? target.scrollTop : window.scrollY);
    const base = new Map<EventTarget, number>();
    const scroller = document.querySelector('.page-scroll');
    if (scroller) base.set(scroller, scroller.scrollTop);
    base.set(document, window.scrollY);
    const onScroll = (event: Event) => {
      const t = event.target === document || event.target === window ? document : event.target;
      if (!t) return;
      if (!base.has(t)) base.set(t, posOf(t === document ? null : t));
      if (scrollFolds(base.get(t) ?? 0, posOf(t === document ? null : t))) dispatch('scroll');
    };
    document.addEventListener('scroll', onScroll, true);
    return () => document.removeEventListener('scroll', onScroll, true);
  }, [foldOnScroll, state.open]);

  const measure = useCallback(() => {
    const el = slip.current;
    if (!el || noLift) return;
    const r = el.getBoundingClientRect();
    // The slip as it would sit without any lift.
    const rest: Rect = { left: r.left, right: r.right, top: r.top + lift.current, bottom: r.bottom + lift.current };
    const phone = isPhone();
    // On a phone the instruction line and the picture count as well: the slip sits above them, and where there is no room above them it is not shown.
    const next = Math.round(liftAbove(rest, [...controlRects(root.current), ...(phone ? pictureRects() : [])]));
    if (next !== lift.current) {
      lift.current = next;
      setLifted(next);
    }
    setBlocked(phone && rest.top - next < HEADER_PX);
  }, [noLift]);

  // The slip's place, and whether it is shown, are decided when it opens and on a resize, never during a scroll
  // (session 060: re-measuring on every scroll made it jump and flicker as controls passed under it). One more
  // check a moment after it opens lets the page's data arrive first.
  useEffect(() => {
    if (gone || line === null || !state.open) return;
    let frame = 0;
    const soon = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    soon();
    const settle = window.setTimeout(soon, SETTLE_MS);
    window.addEventListener('resize', soon);
    // A focus change opens lists and moves controls; it is not a scroll.
    document.addEventListener('focusin', soon);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      window.removeEventListener('resize', soon);
      document.removeEventListener('focusin', soon);
    };
  }, [gone, line, measure, state.open]);

  if (gone || line === null) return null;
  return (
    <aside ref={root} className="lc-watchman" aria-label={copy.WATCHMAN_UI.name} data-testid="lc-watchman" data-slip={state.open ? 'open' : 'folded'}>
      <button type="button" className="lc-watchman-button" onClick={() => dispatch('tap')} aria-label={copy.WATCHMAN_UI.show} aria-expanded={state.open} data-testid="lc-watchman-ghost">
        <img className="lc-watchman-figure" src={ART.watchman} alt="" width={353} height={480} decoding="async" />
      </button>
      {state.open ? (
        <div className="lc-slip-lift" style={{ transform: lifted > 0 ? `translateY(${-lifted}px)` : undefined }} data-lift={lifted}>
          <div ref={slip} className={`lc-slip${state.again ? ' lc-slip-again' : ''}`} data-blocked={blocked} data-testid="lc-slip">
            <div className="lc-slip-body">
              <p role="status" className="lc-slip-text" data-testid="lc-slip-text">
                {line}
              </p>
              {action}
            </div>
            <button type="button" className="lc-slip-close" onClick={send} aria-label={copy.WATCHMAN_UI.close} data-testid="lc-slip-close">
              <span aria-hidden="true">×</span>
            </button>
          </div>
        </div>
      ) : null}
    </aside>
  );
}

