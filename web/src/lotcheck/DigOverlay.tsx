import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BuriedMark } from '../shell/BuriedMark';
import * as copy from './copy';
import { autoDepthAt, autoTotalMs, bottomOf, clampDepth, clampTravel, depthAtTravel, depthState, LAST_REST_MS, stepDepth, SWING_REST, swingStep, TOP, touchTravelPerPx, travelAtDepth, travelTotal, wheelPx } from './digDepth';
import type { DepthState, Swing } from './digDepth';
import { buildDigTimeline, digPlays } from './digTimeline';
import type { DigTimeline } from './digTimeline';
import type { LotCheck } from './lotCheck';
import { ART } from './night';
import { imaginedLine, streetCaption, streetViewForSlip } from './photos';
import type { ImaginedView } from './photos';
import { sound } from './sound';
import { loadImagined } from './usePictures';

/** The imagined thumbnail on a slip (requirement 12.3). */
const THUMB_WIDTH_PX = 96;

/** The art the dig draws (decoration only). */
export type DigArt = { lantern: string; strata: string; skyline: string };

export type DigOverlayProps = {
  /** Builds the lot check for the chosen lot. It is the same function the Result uses. Called once, after the first paint. */
  build: () => LotCheck | null;
  /** The dig is over or skipped: open the Result. */
  onFinish: () => void;
  art: DigArt;
};

/** Where the ground line sits in the strata art (a share of its height), and the ruler's top and bottom (shares of the window). */
const GROUND_SHARE = 0.123;
const RULER_TOP = 0.3;
const RULER_BOTTOM = 0.76;
const LANTERN_FLAME = 0.55;
/** The lantern follows its target with this time constant (ms). None under reduced motion. */
const FOLLOW_MS = 140;
/** Keys move the lantern this much travel a press (about a third of the way between two plans). */
const KEY_PX = 320;
/** At the bottom: the spade's jolt, then the dark beat, then the Result. */
const JOLT_PX = 2;
const JOLT_MS = 140;
const BEAT_MS = 500;
/** Nothing touched for this long at the top: the watchman's line (requirement 16.5). */
export const DIG_IDLE_MS = 6000;
/** Under reduced motion one wheel gesture is one step; a gesture ends after this pause. */
const WHEEL_GESTURE_MS = 250;
/** The slip's `paper` sound follows the `scoop` of arriving at a plan by this much (ms). */
const PAPER_AFTER_SCOOP_MS = 150;

/** A key counts only from a fresh press at least this long after the dig begins (the key that began it never skips or moves it). */
export const SKIP_KEY_DELAY_MS = 600;

/** Whether this key press skips the dig: a fresh Escape (session 060: Enter no longer skips). Pure, so it can be tested. */
export function skipKeyCounts(event: { key: string; repeat: boolean }, startedAt: number, now: number): boolean {
  if (event.key !== 'Escape') return false;
  if (event.repeat) return false;
  return now - startedAt >= SKIP_KEY_DELAY_MS;
}

/** What a key does to the lantern, or null. */
export function moveKeyFor(key: string): 'down' | 'up' | 'next' | 'previous' | null {
  if (key === 'ArrowDown') return 'down';
  if (key === 'ArrowUp') return 'up';
  if (key === 'PageDown' || key === ' ' || key === 'Spacebar') return 'next';
  if (key === 'PageUp') return 'previous';
  return null;
}

/**
 * A test hook: `window.__buriedDigHold = <mark index>` puts the lantern at that mark and keeps it there, with its slip
 * showing, so a test can read the screen without a sleep. Unset, the dig is the visitor's.
 */
export function holdFrom(value: unknown, webdriver: boolean): number | null {
  if (!webdriver) return null;
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null;
}

/** The hook is honoured only in an automated browser (`navigator.webdriver`); for a real visitor it does nothing. */
function heldMark(): number | null {
  const v = (window as unknown as { __buriedDigHold?: unknown }).__buriedDigHold;
  return holdFrom(v, navigator.webdriver === true);
}

const prefersReducedMotion = (): boolean => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The dig (spec 08 requirements 9 and 16): a full-window overlay in which the visitor lowers a lantern on a rope
 * through the layers of earth. The wheel, a touch drag, the keys and the depth rail move it; it catches at each plan,
 * whose slip stays until the visitor moves on; it swings with the movement. "Lower it for me" plays the descent.
 * Every word on a slip is a line of the lot check. At the bottom the spade jolts and the Result opens.
 */
export function DigOverlay({ build, onFinish, art }: DigOverlayProps) {
  const [timeline, setTimeline] = useState<DigTimeline | null>(null);
  const [views, setViews] = useState<readonly ImaginedView[]>([]);
  const [view, setView] = useState<DepthState>(() => depthState(TOP, 1));
  const [touched, setTouched] = useState(false);
  const [idle, setIdle] = useState(false);
  const [auto, setAuto] = useState(false);
  const [announce, setAnnounce] = useState<string>(copy.DIG.announceStart);
  const reduced = useMemo(prefersReducedMotion, []);
  const finished = useRef(false);
  const buildRef = useRef(build);
  const finishRef = useRef(onFinish);
  buildRef.current = build;
  finishRef.current = onFinish;
  const root = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const sway = useRef<HTMLDivElement>(null);
  const rope = useRef<HTMLDivElement>(null);
  const lantern = useRef<HTMLImageElement>(null);
  const dark = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const curtain = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLSpanElement>(null);
  // The lantern's place: where the visitor wants it, where it is, how it swings, and when input last came.
  const target = useRef(TOP);
  const current = useRef(TOP);
  /** The visitor's input so far, in wheel pixels (`depthAtTravel` turns it into the target depth). */
  const travel = useRef(0);
  /** When the lantern came to rest at the last plan, or null. */
  const restAt = useRef<number | null>(null);
  const swing = useRef<Swing>(SWING_REST);
  const lastInput = useRef(0);
  const autoFrom = useRef<number | null>(null);
  const endedAt = useRef<number | null>(null);
  const startedAt = useRef(0);
  const earthPlayed = useRef(false);
  const lastMark = useRef<number | 'between'>('between');
  const paperTimers = useRef<number[]>([]);
  useEffect(() => () => paperTimers.current.forEach((t) => window.clearTimeout(t)), []);

  const n = timeline ? Math.max(timeline.marks.length - 1, 0) : 1;
  const nRef = useRef(n);
  nRef.current = n;

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    finishRef.current();
  }, []);

  // The lamp is lit (the check is built) after the first paint. A lot the plans do not cover goes straight to its Result.
  useEffect(() => {
    startedAt.current = performance.now();
    const timer = window.setTimeout(() => {
      const check = buildRef.current();
      if (!check || check.kind !== 'check' || !digPlays(check, false)) {
        finish();
        return;
      }
      setTimeline(buildDigTimeline(check, false));
      sound.play('flare');
      // The small index of imagined views is read now that the visitor has chosen a lot, never on the Landing before that.
      void loadImagined().then((r) => setViews(r.views));
    }, 40);
    return () => window.clearTimeout(timer);
  }, [finish]);

  // Focus goes into the dialog, and Tab reaches the buttons.
  useEffect(() => {
    root.current?.focus({ preventScroll: true });
  }, []);

  /** The visitor moved the lantern: the instruction fades, the automatic descent (if any) stops. */
  const moved = useCallback(() => {
    lastInput.current = performance.now();
    autoFrom.current = null;
    setAuto(false);
    setTouched(true);
    setIdle(false);
  }, []);

  /** The travel input is counted from. During the automatic descent it is where the lantern is. */
  const travelNow = useCallback(() => (autoFrom.current !== null ? travelAtDepth(current.current, nRef.current) : travel.current), []);

  const setTravel = useCallback(
    (t: number) => {
      travel.current = clampTravel(t, nRef.current);
      target.current = depthAtTravel(travel.current, nRef.current);
      moved();
    },
    [moved],
  );
  const moveBy = useCallback((px: number) => setTravel(travelNow() + px), [setTravel, travelNow]);
  const step = useCallback(
    (dir: 1 | -1) => {
      const from = depthAtTravel(travelNow(), nRef.current);
      setTravel(travelAtDepth(stepDepth(Math.round(from * 1000) / 1000, nRef.current, dir), nRef.current));
    },
    [setTravel, travelNow],
  );
  const goTo = useCallback((mark: number) => setTravel(travelAtDepth(clampDepth(mark, nRef.current), nRef.current)), [setTravel]);
  /** The end: straight to the bottom, where the spade jolts and the Result opens. */
  const toBottom = useCallback(() => setTravel(travelTotal(nRef.current)), [setTravel]);

  // The keys: Escape skips; the arrows, Page Up and Down and Space move the lantern. The key that chose the address is
  // still travelling up to the window when this listener is added, so a key counts only after SKIP_KEY_DELAY_MS.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const now = performance.now();
      if (skipKeyCounts(event, startedAt.current, now)) {
        event.preventDefault();
        finish();
        return;
      }
      const move = moveKeyFor(event.key);
      if (!move) return;
      // Space and the arrows on a focused button keep their own meaning there.
      if (event.key === ' ' && event.target instanceof HTMLButtonElement) return;
      event.preventDefault();
      if (now - startedAt.current < SKIP_KEY_DELAY_MS) return;
      if (reduced || move === 'next' || move === 'previous') step(move === 'down' || move === 'next' ? 1 : -1);
      else moveBy(move === 'down' ? KEY_PX : -KEY_PX);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finish, moveBy, step, reduced]);

  // The wheel and a touch drag. Both are taken by the dig (passive: false), so the page behind never scrolls and a
  // downward drag on a phone does not pull to refresh.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let wheelAt = 0;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (!timeline) return;
      if (reduced) {
        const now = performance.now();
        if (now - wheelAt > WHEEL_GESTURE_MS && event.deltaY !== 0) step(event.deltaY > 0 ? 1 : -1);
        wheelAt = now;
        return;
      }
      moveBy(wheelPx(event.deltaY, event.deltaMode));
    };
    let touchY: number | null = null;
    let touchFrom = 0;
    const onStart = (event: TouchEvent) => {
      const t = event.touches[0];
      if (!t || (event.target instanceof Element && event.target.closest('button'))) return;
      touchY = t.clientY;
      touchFrom = travelNow();
    };
    const onMove = (event: TouchEvent) => {
      const t = event.touches[0];
      if (touchY === null || !t) return;
      event.preventDefault();
      if (reduced || !timeline) return;
      setTravel(touchFrom + (touchY - t.clientY) * touchTravelPerPx(window.innerHeight));
    };
    const onEnd = (event: TouchEvent) => {
      const t = event.changedTouches[0];
      if (touchY !== null && t && reduced && timeline && Math.abs(touchY - t.clientY) > 30) step(touchY > t.clientY ? 1 : -1);
      touchY = null;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
    };
  }, [timeline, reduced, moveBy, step, setTravel, travelNow]);

  // Nothing touched for 6 s at the top: the watchman's line beside the instruction.
  useEffect(() => {
    if (!timeline || touched || auto) return;
    const timer = window.setTimeout(() => setIdle(true), DIG_IDLE_MS);
    return () => window.clearTimeout(timer);
  }, [timeline, touched, auto]);

  const draw = useCallback((depth: number, angle: number, darkness: number, jolt: number) => {
    const r = root.current;
    if (!r) return;
    const marks = Math.max(nRef.current, 1);
    const h = r.clientHeight;
    const top = RULER_TOP * h;
    const stepPx = ((RULER_BOTTOM - RULER_TOP) * h) / marks;
    const lanternH = lantern.current?.offsetHeight ?? 0;
    // The flame, not the lantern's top, sits on the mark, so the slip beside it is level with the light.
    // At the start it is held low enough that the whole lantern is on screen.
    const flameY = Math.max(top + stepPx * depth, lanternH * LANTERN_FLAME + 12);
    const lanternY = flameY - lanternH * LANTERN_FLAME;
    if (lantern.current) lantern.current.style.transform = `translate(-50%, ${lanternY}px)`;
    if (rope.current) rope.current.style.transform = `translate(-50%, ${lanternY + 8 - h}px)`;
    const at = `translate(-50%, ${flameY}px) translate(0, -50%)`;
    if (dark.current) dark.current.style.transform = at;
    if (glow.current) glow.current.style.transform = at;
    // The rope swings from the top of the window: one rotation of the whole hanging lantern.
    if (sway.current) sway.current.style.transform = angle !== 0 ? `rotate(${angle.toFixed(2)}deg)` : '';
    // The world pans down with the lantern, a little behind it.
    const cH = world.current?.offsetHeight ?? 0;
    if (world.current && cH > 0) {
      const start = top - GROUND_SHARE * cH;
      const range = Math.max(0, start - (h - cH));
      const progress = Math.min(1, Math.max(0, depth / (marks + 0.45)));
      world.current.style.transform = `translateY(${start - 0.7 * progress * range}px)`;
    }
    if (curtain.current) curtain.current.style.opacity = String(darkness);
    if (rail.current) rail.current.style.setProperty('--d', String(Math.max(0, Math.min(nRef.current, depth))));
    if (stage.current) stage.current.style.transform = jolt > 0 ? `translateY(${jolt.toFixed(2)}px)` : '';
    r.dataset.depth = depth.toFixed(3);
    r.dataset.swing = angle.toFixed(2);
  }, []);

  // The clock: every frame the lantern eases toward its target, swings, and the screen shows `depthState`.
  useEffect(() => {
    if (!timeline) {
      draw(TOP, 0, 0, 0);
      return;
    }
    const total = Math.max(timeline.marks.length - 1, 0);
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(now - last, 100);
      last = now;
      const hold = heldMark();
      const before = current.current;
      if (hold !== null) {
        target.current = clampDepth(hold, total);
        current.current = target.current;
      } else {
        if (autoFrom.current !== null) target.current = autoDepthAt(now - autoFrom.current, total);
        current.current = reduced ? target.current : current.current + (target.current - current.current) * (1 - Math.exp(-dt / FOLLOW_MS));
        if (Math.abs(target.current - current.current) < 0.002) current.current = target.current;
      }
      const speed = dt > 0 ? ((current.current - before) / dt) * 1000 : 0;
      swing.current = reduced || hold !== null ? SWING_REST : swingStep(swing.current, speed, dt);
      const st = depthState(current.current, total);
      // Sound (session 063): `earth` the first time the lantern moves down; `scoop` on arriving at a plan while going
      // down (never on leaving it or coming back up), with `paper` as its slip unfolds. Nothing else moves a sound.
      const down = current.current > before + 1e-6;
      if (down && !earthPlayed.current) {
        earthPlayed.current = true;
        sound.play('earth');
      }
      if (typeof st.current === 'number' && st.current >= 1 && st.current !== lastMark.current && down) {
        sound.play('scoop');
        paperTimers.current.push(window.setTimeout(() => sound.play('paper'), PAPER_AFTER_SCOOP_MS));
      }
      lastMark.current = st.current;
      if (root.current) {
        root.current.dataset.held = String(hold !== null && current.current === target.current);
        root.current.dataset.activeMark = st.current === 'between' ? '' : String(st.current);
        root.current.dataset.phase = st.atBottom ? 'bottom' : st.current === 'between' ? 'lower' : 'pause';
      }
      setView((old) => (old.current === st.current && old.shown.join() === st.shown.join() && old.atBottom === st.atBottom ? old : st));
      // Resting at the last plan with no input for LAST_REST_MS: the dig goes on to the bottom by itself.
      if (hold === null && st.current === total && !st.atBottom && endedAt.current === null) {
        if (restAt.current === null) restAt.current = now;
        if (now - Math.max(restAt.current, lastInput.current) >= LAST_REST_MS) {
          travel.current = travelTotal(total);
          autoFrom.current = null;
          target.current = bottomOf(total);
        }
      } else restAt.current = null;
      // The bottom: the spade jolts, the light dips, the screen goes dark, the Result opens.
      let darkness = 0;
      let jolt = 0;
      if (st.atBottom && hold === null && endedAt.current === null && current.current >= bottomOf(total) - 1e-3) {
        endedAt.current = now;
        sound.play('thud');
        setAnnounce(timeline.verdict);
      }
      if (endedAt.current !== null) {
        const since = now - endedAt.current;
        jolt = since < JOLT_MS ? JOLT_PX * (1 - since / JOLT_MS) : 0;
        darkness = Math.min(1, since / BEAT_MS);
        if (since >= BEAT_MS + 60) {
          draw(current.current, 0, 1, 0);
          finish();
          return;
        }
      }
      draw(current.current, swing.current.angle, darkness, jolt);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [timeline, draw, finish, reduced]);

  const skip = () => {
    if (timeline) setAnnounce(timeline.verdict);
    finish();
  };

  const lowerForMe = () => {
    // The descent starts from where the lantern is.
    let t = 0;
    const total = autoTotalMs(n);
    while (t < total && autoDepthAt(t, n) < current.current) t += 20;
    autoFrom.current = performance.now() - t;
    setAuto(true);
    setTouched(true);
    setIdle(false);
  };

  const marks = useMemo(() => timeline?.marks ?? [], [timeline]);
  const style = { ['--n' as string]: Math.max(n, 1) } as React.CSSProperties;
  const active = view.current === 'between' ? null : view.current;

  return (
    <div className="dg" ref={root} role="dialog" aria-modal="true" aria-label={copy.DIG.overlayLabel} tabIndex={-1} data-testid="dig" data-phase="idle" data-touched={touched} data-auto={auto} data-see={timeline !== null && active !== null && active === n && n > 0} style={style}>
      <div className="dg-stage" ref={stage} aria-hidden="true">
        <div className="dg-world" ref={world}>
          <img className="dg-strata" src={art.strata} alt="" decoding="async" />
          <img className="dg-skyline" src={art.skyline} alt="" decoding="async" />
        </div>
        <div className="dg-col">
          <div className="dg-sway dg-swing" ref={sway}>
            <div className="dg-dark" ref={dark} />
            <div className="dg-glow" ref={glow} />
            <div className="dg-rope" ref={rope} />
            <img className="dg-lantern" ref={lantern} src={art.lantern} alt="" decoding="async" />
          </div>
        </div>
      </div>
      <p className="dg-brand" aria-hidden="true">
        <BuriedMark size={24} />
        <span>Buried</span>
      </p>
      <ol className="dg-ruler" aria-label={copy.DIG.railLabel} data-testid="dig-ruler">
        {marks.map((m) => (
          <li key={m.index} className="dg-mark" style={{ ['--k' as string]: m.index } as React.CSSProperties} data-testid="dig-mark" data-active={active === m.index}>
            <button type="button" className="dg-mark-button" onClick={() => goTo(m.index)} aria-label={copy.digGoTo(m.label)} aria-current={active === m.index ? 'step' : undefined} data-testid="dig-goto">
              <span className="dg-tick" aria-hidden="true" />
              <span className="dg-mark-label">{m.label}</span>
            </button>
          </li>
        ))}
      </ol>
      {timeline ? (
        <span className="dg-rail-lantern" ref={rail} aria-hidden="true" data-testid="dig-rail-lantern" />
      ) : null}
      {timeline
        ? timeline.slips.map((s) => {
            // At the layer where the plan letters a use on the lot, the slip carries a small imagined picture (session 055).
            const pic = streetViewForSlip(s, views);
            return (
              <p
                key={s.markIndex}
                className="dg-slip"
                style={{ ['--k' as string]: s.markIndex } as React.CSSProperties}
                data-testid="dig-slip"
                data-shown={view.shown.includes(s.markIndex)}
                data-active={active === s.markIndex}
                data-muted={s.muted}
                data-mark={s.markIndex}
                data-thumb={pic !== null}
              >
                {pic?.street ? (
                  <span className="dg-thumb" data-label={copy.PICTURES.imagined} data-testid="dig-thumb">
                    <img src={pic.street.src} width={THUMB_WIDTH_PX} height={Math.round((THUMB_WIDTH_PX * pic.street.heightPx) / pic.street.widthPx)} alt={`${streetCaption(pic)} ${imaginedLine(pic.planName).text}`} decoding="async" />
                  </span>
                ) : null}
                <span className="dg-slip-text">
                  {s.prefix}
                  {s.text}
                </span>
              </p>
            );
          })
        : null}
      {timeline && active !== null && active === n && n > 0 ? (
        <button
          type="button"
          className="dg-skip dg-see"
          ref={(el) => {
            // Under the last slip, whatever its height (it may carry a thumbnail).
            const slip = el?.parentElement?.querySelector<HTMLElement>(`.dg-slip[data-mark="${n}"]`);
            if (el && slip) el.style.setProperty('--half', `${Math.round(slip.offsetHeight / 2)}px`);
          }}
          style={{ ['--k' as string]: n } as React.CSSProperties}
          onClick={toBottom}
          data-testid="dig-see"
        >
          {copy.DIG.see}
        </button>
      ) : null}
      {timeline ? (
        <div className="dg-hint" data-testid="dig-hint">
          <p className="dg-instruction" data-testid="dig-instruction">
            {copy.DIG.instruction}
          </p>
          {idle ? (
            <p className="dg-watchman" data-testid="dig-watchman">
              <img src={ART.watchman} alt="" width={353} height={480} decoding="async" />
              <span>{copy.WATCHMAN.digIdle}</span>
            </p>
          ) : null}
        </div>
      ) : null}
      <div className="dg-caption">
        {timeline ? (
          <>
            <p className="dg-title" data-testid="dig-caption">
              {timeline.caption}
            </p>
            <p className="dg-address" data-testid="dig-address">
              {timeline.address}
            </p>
          </>
        ) : (
          <p className="dg-title" data-testid="dig-lighting">
            {copy.DIG.lighting}
          </p>
        )}
      </div>
      <div className="dg-actions">
        {timeline && reduced ? (
          <button type="button" className="dg-skip dg-next" onClick={() => step(1)} data-testid="dig-next">
            {copy.DIG.next}
          </button>
        ) : null}
        {timeline && !reduced ? (
          <button type="button" className="dg-skip dg-auto" onClick={lowerForMe} aria-pressed={auto} data-testid="dig-auto">
            {copy.DIG.auto}
          </button>
        ) : null}
        <button type="button" className="dg-skip" onClick={skip} data-testid="dig-skip">
          {copy.DIG.skip}
        </button>
      </div>
      <div className="dg-curtain" ref={curtain} aria-hidden="true" />
      <p className="visually-hidden" role="status" aria-live="polite" data-testid="dig-announce">
        {announce}
      </p>
    </div>
  );
}
