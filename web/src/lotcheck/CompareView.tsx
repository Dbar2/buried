import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import { makeSheetTransform, ringsToPath, worldToPixel } from '../block/sheetTransform';
import { anchorPct, compareModel } from './compare';
import type { CompareTile, WorldPolygon } from './compare';
import * as copy from './copy';
import { clampToFrame, easeToward, LENS_EASE_MS, LENS_RADIUS_PX, lensRadius } from './lens';
import { APPROXIMATE_NOTE, defaultStop, frameCaption, layerKey, lensLabel, lensLayerFor, photoPlacement, placementText, tilePlacement, yearStops } from './photos';
import type { FrameShown, StopLayer } from './photos';
import { LEGEND_LOT, LOT_CHIP } from './outlines';
import type { Pictures } from './usePictures';
import type { LensShows } from './watchman';

export type ComparePlan = {
  sourceId: string;
  /** "the 1911 plan", for the announcement. */
  planName: string;
  /** "1911 plan". */
  label: string;
  /** "1911", "1931-35": the year the stop shows large. Taken from `label` when not given. */
  years?: string;
  tile: CompareTile & { src: string };
};

export type CompareViewProps = {
  plans: readonly ComparePlan[];
  lot: WorldPolygon;
  buildings: readonly WorldPolygon[];
  lots: readonly WorldPolygon[];
  /** The outlines of the lettered uses on the lot, drawn faint and dashed on top of every picture ("where it stood"). */
  stood?: readonly WorldPolygon[];
  /** False until the page's text is on screen: the plan is requested only after that (requirement 1.4). */
  loadPlan: boolean;
  /** Frame width over height. Wide screens 4 to 3, phones 1 (design.md "Compare view"). */
  aspect?: number;
  /** The aerial photographs (session 055). Without them there is the plans and today's outlines. */
  pictures?: Pictures;
  /** Called once when the first plan's tile has loaded (or failed): the pictures after it may be requested. */
  onPlanReady?: () => void;
  /** Called when the lens (or "Show today underneath") is shown, with what it shows: the watchman names that layer. */
  onLensUsed?: (shows: LensShows) => void;
  /** For tests: the stop the row starts on, by its place in the row. Default: the first plan. */
  initialStop?: number;
  /**
   * What the two outlines are (requirement 15): the chip on each "where it stood" outline and the legend's sentence.
   * With it, the dashed outlines are drawn from these groups instead of `stood`.
   */
  outlines?: { stood: ReadonlyArray<{ key: string; chip: string; polygons: readonly WorldPolygon[] }>; sentence: string | null };
};

/** A chip fades out of the lens's way when the lens's edge comes within this many px of it. */
const CHIP_CLEAR_PX = 28;

/** A frame that is less than this share past the sheet's map area gets no "edge of sheet" note. */
const EDGE_NOTE_MIN_SHARE = 0.02;
/** Choosing a year crossfades the frame in this long (requirement 13.4). */
export const CROSSFADE_MS = 400;
const clampTo = (v: number, low: number, high: number): number => Math.min(high, Math.max(low, v));
const edgeNote = (sourceId: string): string => copy.edgeOfSheet(sourceId.split('_').pop() ?? '');
const prefersReducedMotion = (): boolean => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type StackItem = { id: number; key: string; fade: boolean };

/**
 * The then-and-now frame (spec 08 requirements 5.3, 11, 13): one picture at a time, chosen by a row of years under
 * it. All pictures are drawn in the pixel frame of the first plan's tile from one `compareModel` viewBox, with the lot
 * outline and "where it stood" in a separate layer on top, so the year (and the lens) can never move the outline or
 * the viewBox. A lantern lens that follows the pointer shows the other layer in register: today over any plan or
 * photograph, the first plan over Today. A picture is requested only after the first plan tile has loaded.
 */
export function CompareView({ plans, lot, buildings, lots, stood = [], loadPlan, aspect = 4 / 3, pictures, onPlanReady, onLensUsed, initialStop, outlines }: CompareViewProps) {
  const groupId = useId();
  const clipId = groupId.replace(/[^a-zA-Z0-9]/g, '');
  const years = useMemo(() => yearStops({ plans, lot, photos: pictures?.photos ?? [] }), [plans, lot, pictures?.photos]);
  const { stops, todayPhoto, thenPhotos } = years;
  const startKey = (initialStop !== undefined ? stops[initialStop] : undefined)?.key ?? defaultStop(stops)?.key ?? '';
  const [yearKey, setYearKey] = useState(startKey);
  const [underneath, setUnderneath] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(() => new Set());
  const [lensVisible, setLensVisible] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const lensEl = useRef<HTMLDivElement>(null);
  const innerEl = useRef<HTMLDivElement>(null);
  const requested = useRef(new Set<string>());
  const readyTold = useRef(false);
  const target = useRef({ x: 0, y: 0 });
  const current = useRef({ x: 0, y: 0 });
  const size = useRef({ r: LENS_RADIUS_PX });
  const raf = useRef(0);

  const stop = stops.find((s) => s.key === yearKey) ?? defaultStop(stops);
  const lensLayer = stop ? lensLayerFor(stop.layer, stops) : null;
  const frameLayer: StopLayer | null = stop ? (underneath && lensLayer ? lensLayer : stop.layer) : null;
  const frameKey = frameLayer ? layerKey(frameLayer) : '';

  // One model per plan; the first plan's frame is the frame of every picture.
  const models = useMemo(() => plans.map((p) => compareModel({ lot, tile: p.tile, buildings, lots, stood, aspect })), [plans, lot, buildings, lots, stood, aspect]);
  const base = models[0];
  const baseTransform = useMemo(() => (plans[0] ? makeSheetTransform(plans[0].tile.corners, plans[0].tile.widthPx, plans[0].tile.heightPx) : null), [plans]);
  const [emph, setEmph] = useState<string | null>(null);
  const chipsEl = useRef<HTMLDivElement>(null);

  // The outlines' chips and paths (requirement 15): the lot's chip hangs under it, each dashed outline's sits above it.
  const drawn = useMemo(() => {
    if (!base || !baseTransform) return null;
    const px = (polys: readonly WorldPolygon[]) => polys.flatMap((p) => p.flat().map((q) => worldToPixel(baseTransform, q)));
    const groups = (outlines?.stood ?? []).map((g) => ({ key: g.key, chip: g.chip, d: g.polygons.map((p) => ringsToPath(baseTransform, p)).join(' '), at: anchorPct(base.viewBox, px(g.polygons), 'top') }));
    return { lotAt: anchorPct(base.viewBox, px([lot]), 'bottom'), groups };
  }, [base, baseTransform, outlines, lot]);

  const photoById = (id: string) => thenPhotos.find((p) => p.id === id) ?? (todayPhoto?.id === id ? todayPhoto : null);
  const srcOf = (layer: StopLayer | null): string | null => {
    if (!layer) return null;
    if (layer.kind === 'plan') return plans.find((p) => p.sourceId === layer.sourceId)?.tile.src ?? null;
    if (layer.kind === 'photo') return photoById(layer.photoId)?.src ?? null;
    return todayPhoto?.src ?? null;
  };
  const isLoaded = (src: string | null): boolean => src === null || loaded.has(src);

  const firstReady = plans[0] !== undefined && loaded.has(plans[0].tile.src);

  // The pictures the frame and the lens need are requested once the text is up (the plan) and the first plan is in (the rest).
  const frameSrc = srcOf(frameLayer);
  const lensSrc = srcOf(lensLayer);
  useEffect(() => {
    for (const src of [frameSrc, lensSrc]) {
      if (!src || requested.current.has(src)) continue;
      const isTile = plans.some((p) => p.tile.src === src);
      if (isTile ? !loadPlan : !firstReady) continue;
      requested.current.add(src);
      const image = new Image();
      image.onload = () => setLoaded((old) => new Set(old).add(src));
      image.src = src;
    }
  }, [loadPlan, firstReady, frameSrc, lensSrc, plans]);

  // Tell the page once that the first plan is in, so the pictures that follow it may be requested.
  useEffect(() => {
    if (firstReady && !readyTold.current) {
      readyTold.current = true;
      onPlanReady?.();
    }
  }, [firstReady, onPlanReady]);

  // The crossfade: a new picture is put over the old one and fades in; the old one is dropped when it has finished.
  const [stack, setStack] = useState<StackItem[]>(() => [{ id: 0, key: frameKey, fade: false }]);
  useEffect(() => {
    setStack((old) => {
      const top = old[old.length - 1];
      if (top && top.key === frameKey) return old;
      return [...old, { id: (top?.id ?? 0) + 1, key: frameKey, fade: !prefersReducedMotion() }];
    });
  }, [frameKey]);
  useEffect(() => {
    if (stack.length < 2) return;
    const timer = window.setTimeout(() => setStack((old) => old.slice(-1)), prefersReducedMotion() ? 0 : CROSSFADE_MS + 60);
    return () => window.clearTimeout(timer);
  }, [stack]);

  // The frame's size sets the lens: its radius, and the size of the picture inside it (which must match the frame's).
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const r = lensRadius(w);
      size.current = { r };
      el.style.setProperty('--fw', `${w}px`);
      el.style.setProperty('--fh', `${el.clientHeight}px`);
      el.style.setProperty('--lens-r', `${r}px`);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const applyLens = () => {
    const r = size.current.r;
    const tx = current.current.x - r;
    const ty = current.current.y - r;
    if (lensEl.current) lensEl.current.style.transform = `translate(${tx}px, ${ty}px)`;
    if (innerEl.current) innerEl.current.style.transform = `translate(${-tx}px, ${-ty}px)`;
    // The chips step out of the lens's way (requirement 15.2): opacity only, by a data attribute the CSS fades.
    const box = frame.current;
    if (chipsEl.current && box) {
      const [cx, cy] = [current.current.x, current.current.y];
      for (const chip of Array.from(chipsEl.current.children) as HTMLElement[]) {
        const x = (parseFloat(chip.style.left) / 100) * box.clientWidth;
        const y = (parseFloat(chip.style.top) / 100) * box.clientHeight;
        const clear = Math.hypot(x - cx, y - cy) > r + CHIP_CLEAR_PX + chip.offsetWidth / 2;
        chip.dataset.away = clear ? 'false' : 'true';
      }
    }
  };

  // The lens eases toward the pointer (about 80 ms) from a requestAnimationFrame loop; under reduced motion it lands at once.
  const lensOn = lensVisible && !underneath && lensLayer !== null;
  // With the lens gone, every chip is back.
  useEffect(() => {
    if (lensOn || !chipsEl.current) return;
    for (const chip of Array.from(chipsEl.current.children) as HTMLElement[]) chip.dataset.away = 'false';
  }, [lensOn]);
  useEffect(() => {
    if (!lensOn) return;
    const tau = prefersReducedMotion() ? 0 : LENS_EASE_MS;
    current.current = { ...target.current };
    applyLens();
    let last = performance.now();
    const step = (now: number) => {
      const dt = now - last;
      last = now;
      current.current = { x: easeToward(current.current.x, target.current.x, dt, tau), y: easeToward(current.current.y, target.current.y, dt, tau) };
      applyLens();
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lensOn]);

  // The watchman is told when the lens (or the button) is shown, and what it shows: today, or the first plan over Today.
  const lensShows: LensShows | null = lensLayer ? (lensLayer.kind === 'plan' ? { kind: 'plan', year: stops.find((s) => s.key === lensLayer.sourceId)?.year ?? '' } : { kind: 'today' }) : null;
  const lensShowsText = lensShows ? (lensShows.kind === 'plan' ? lensShows.year : 'today') : '';
  useEffect(() => {
    if ((lensOn || underneath) && lensShows && (lensShows.kind === 'today' || lensShows.year !== '')) {
      onLensUsed?.(lensShows);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lensOn, underneath, lensShowsText, onLensUsed]);

  if (!base || !baseTransform || !stop || !frameLayer) return <p className="lc-compare-note">No plan picture is loaded for this lot.</p>;

  const point = (event: PointerEvent) => {
    const box = frame.current?.getBoundingClientRect();
    if (!box) return;
    target.current = { x: clampToFrame(event.clientX - box.left, box.width), y: clampToFrame(event.clientY - box.top, box.height) };
  };

  const choose = (s: (typeof stops)[number]) => {
    setYearKey(s.key);
    setUnderneath(false);
    setAnnouncement(s.announce);
  };

  const toggleUnderneath = () => {
    const next = !underneath;
    setUnderneath(next);
    setLensVisible(false);
    // The words do not wait for a picture: "Showing today underneath." or "Showing the plan underneath."
    setAnnouncement(next && lensLayer ? (lensLayer.kind === 'today' ? copy.YEARS.underneathToday : copy.YEARS.underneathPlan) : stop.announce);
  };

  /** What a layer shows, for the caption and the label. */
  function shownFor(layer: StopLayer): FrameShown {
    if (layer.kind === 'plan') return { kind: 'plan', years: stops.find((s) => s.key === layer.sourceId)?.year ?? '' };
    if (layer.kind === 'photo') {
      const p = photoById(layer.photoId);
      return { kind: 'photo', year: p?.year ?? 0, approximate: p?.approximate ?? false };
    }
    return { kind: 'today', photoYear: todayPhoto && loaded.has(todayPhoto.src) ? todayPhoto.year : null };
  }

  const shown = shownFor(frameLayer);
  const caption = frameCaption(shown, underneath ? (frameLayer.kind === 'today' ? 'today' : 'plan') : false).text;
  const frameReady = isLoaded(frameSrc);
  const framePhoto = frameLayer.kind === 'photo' || (frameLayer.kind === 'today' && todayPhoto !== null && loaded.has(todayPhoto.src));
  const framePlanIndex = frameLayer.kind === 'plan' ? plans.findIndex((p) => p.sourceId === frameLayer.sourceId) : -1;
  const edge = framePlanIndex >= 0 ? models[framePlanIndex]?.uncovered : null;
  const approximate = frameLayer.kind === 'photo' && photoById(frameLayer.photoId)?.approximate === true && frameReady;
  const frameAria =
    frameLayer.kind === 'plan'
      ? `${plans[framePlanIndex]?.label ?? 'The plan'}, the untouched scan, with this lot outlined`
      : frameLayer.kind === 'photo'
        ? `${photoById(frameLayer.photoId)?.year ?? ''} aerial photograph, City of Toronto, placed approximately, with this lot outlined`
        : shown.kind === 'today' && shown.photoYear !== null
          ? `Today, from the City of Toronto's ${shown.photoYear} aerial photograph, with this lot outlined`
          : "Today, from the City of Toronto's building outlines and lot lines, with this lot outlined";

  /** One picture of the frame (or the lens), all in the first plan's pixel frame. */
  const picture = (layer: StopLayer, className: string, key: string | number, where: string) => {
    let content: ReactNode = null;
    if (layer.kind === 'plan') {
      const i = plans.findIndex((p) => p.sourceId === layer.sourceId);
      const p = plans[i];
      const m = models[i];
      if (p && m && loaded.has(p.tile.src)) {
        const clip = `lc-sheet-${clipId}-${where}-${i}`;
        content = (
          <>
            {m.mapAreaPath ? (
              <defs>
                <clipPath id={clip}>
                  <path d={m.mapAreaPath} fillRule="evenodd" />
                </clipPath>
              </defs>
            ) : null}
            <g transform={i === 0 ? undefined : placementText(tilePlacement(p.tile.corners, p.tile.widthPx, p.tile.heightPx, baseTransform))}>
              <image className="lc-scan" href={p.tile.src} width={p.tile.widthPx} height={p.tile.heightPx} clipPath={m.mapAreaPath ? `url(#${clip})` : undefined} />
            </g>
          </>
        );
      }
    } else if (layer.kind === 'photo') {
      const p = photoById(layer.photoId);
      if (p && loaded.has(p.src)) {
        content = <image className="lc-photo" href={p.src} width={p.widthPx} height={p.heightPx} transform={placementText(photoPlacement(p.bounds, p.widthPx, p.heightPx, baseTransform))} preserveAspectRatio="none" data-testid={`lc-image-${where}`} />;
      }
    } else {
      content = (
        <>
          {base.lotLinePaths.map((d, i) => (
            <path key={`l${i}`} d={d} className="lc-today-lot" fillRule="evenodd" />
          ))}
          {base.presentPaths.map((d, i) => (
            <path key={`b${i}`} d={d} className="lc-today-building" fillRule="evenodd" />
          ))}
          {todayPhoto && loaded.has(todayPhoto.src) ? (
            <image className="lc-photo lc-today-photo" href={todayPhoto.src} width={todayPhoto.widthPx} height={todayPhoto.heightPx} transform={placementText(photoPlacement(todayPhoto.bounds, todayPhoto.widthPx, todayPhoto.heightPx, baseTransform))} preserveAspectRatio="none" data-testid={`lc-image-${where}`} />
          ) : null}
        </>
      );
    }
    return (
      <svg key={key} className={`lc-layer lc-picture ${className}`} viewBox={base.viewBoxText} aria-hidden="true" data-layer={layerKey(layer)}>
        {content}
      </svg>
    );
  };

  const lensStop = lensLayer ? lensLabel(lensLayer, stops) : '';
  const showToday = lensLayer?.kind === 'today';

  return (
    <div className="lc-compare" data-testid="lc-compare">
      <p className="lc-instruction" data-testid="lc-instruction">
        {stop.layer.kind === 'today' ? copy.YEARS.instructionToday : copy.YEARS.instruction}
      </p>
      <div className="lc-yearsbar">
        <div className="lc-years" role="radiogroup" aria-label={copy.YEARS.groupLabel} data-testid="lc-years">
          {stops.map((s) => (
            <label key={s.key} className="lc-stop" data-checked={s.key === stop.key}>
              <input type="radio" name={`${groupId}-years`} checked={s.key === stop.key} onChange={() => choose(s)} data-testid={`lc-year-${s.key.replace(':', '-')}`} />
              <span className="lc-stop-mark" aria-hidden="true" />
              <span className="lc-stop-year">{s.year}</span>
              <span className="lc-stop-label">{s.label}</span>
            </label>
          ))}
        </div>
        {lensLayer ? (
          <button type="button" className="lc-underneath" aria-pressed={underneath} onClick={toggleUnderneath} data-testid="lc-underneath">
            {showToday ? copy.YEARS.showToday : copy.YEARS.showPlan}
          </button>
        ) : null}
      </div>
      <div
        ref={frame}
        className="lc-frame"
        style={{ aspectRatio: String(aspect), '--frame-aspect': String(aspect) } as CSSProperties}
        data-testid="lc-frame"
        data-plan={plans[0]?.sourceId}
        data-ready={firstReady}
        data-layer={frameKey}
        data-year={stop.key}
        data-layer-ready={frameReady}
        data-now={framePhoto && frameReady ? 'photo' : 'outlines'}
        data-lens={lensOn ? 'on' : 'off'}
        onPointerEnter={(e) => {
          point(e);
          setLensVisible(true);
        }}
        onPointerMove={(e) => {
          point(e);
          if (!lensVisible && (e.pointerType !== 'touch' || e.buttons > 0)) setLensVisible(true);
        }}
        onPointerLeave={() => setLensVisible(false)}
        onPointerCancel={() => setLensVisible(false)}
        onPointerUp={(e) => {
          if (e.pointerType === 'touch') setLensVisible(false);
        }}
      >
        <div className="lc-pictures" role="img" aria-label={frameAria} data-testid="lc-pictures">
          {stack.map((item, i) => {
            const layer = stops.find((s) => s.key === item.key)?.layer ?? stop.layer;
            const top = i === stack.length - 1;
            return picture(layer, top && item.fade ? 'lc-fade-in' : '', item.id, 'frame');
          })}
        </div>
        {lensLayer && lensOn ? (
          <div ref={lensEl} className="lc-lens" aria-hidden="true" data-testid="lc-lens" data-layer={layerKey(lensLayer)}>
            <div className="lc-lens-disc">
              <div ref={innerEl} className="lc-lens-inner">
                {picture(lensLayer, '', 'lens', 'lens')}
              </div>
            </div>
            <span className="lc-lens-label" data-testid="lc-lens-label">
              {lensStop}
            </span>
          </div>
        ) : null}
        <svg className="lc-layer lc-overlay" viewBox={base.viewBoxText} aria-hidden="true" data-emph={emph ?? ''}>
          {drawn && drawn.groups.length > 0 ? (
            <>
              {drawn.groups.map((g) => (
                <path key={`c${g.key}`} d={g.d} className="lc-stood-casing" fillRule="evenodd" data-group={g.key} />
              ))}
              {drawn.groups.map((g) => (
                <path key={`s${g.key}`} d={g.d} className="lc-stood" fillRule="evenodd" data-testid="lc-stood" data-group={g.key} data-emph={emph === `stood:${g.key}`} />
              ))}
            </>
          ) : (
            <>
              {base.stoodPaths.map((d, i) => (
                <path key={`c${i}`} d={d} className="lc-stood-casing" fillRule="evenodd" />
              ))}
              {base.stoodPaths.map((d, i) => (
                <path key={`s${i}`} d={d} className="lc-stood" fillRule="evenodd" data-testid="lc-stood" />
              ))}
            </>
          )}
          <path d={base.lotPath} className="lc-outline-casing" fillRule="evenodd" data-emph={emph === 'lot'} />
          <path d={base.lotPath} className="lc-outline" fillRule="evenodd" data-testid="lc-outline" data-emph={emph === 'lot'} />
        </svg>
        {outlines && drawn ? (
          <div className="lc-chips" ref={chipsEl} aria-hidden="true">
            <span className="lc-chip lc-chip-below" style={{ left: `${drawn.lotAt[0]}%`, top: `${drawn.lotAt[1]}%` }} data-testid="lc-chip-lot" data-away="false">
              {LOT_CHIP}
            </span>
            {drawn.groups.map((g) => (
              <span key={g.key} className="lc-chip lc-chip-above lc-chip-stood" style={{ left: `${g.at[0]}%`, top: `${g.at[1]}%` }} data-testid="lc-chip-stood" data-away="false">
                {g.chip}
              </span>
            ))}
          </div>
        ) : null}
        {edge && edge.share > EDGE_NOTE_MIN_SHARE && frameLayer.kind === 'plan' ? (
          <span className="lc-edge-note" style={{ left: `${clampTo(edge.atX, 14, 86)}%`, top: `${clampTo(edge.atY, 10, 90)}%` }} data-testid="lc-edge-note">
            {edgeNote(frameLayer.sourceId)}
          </span>
        ) : null}
        {approximate ? (
          <span className="lc-photo-note" data-testid="lc-approximate">
            {APPROXIMATE_NOTE}
          </span>
        ) : null}
        {!frameReady ? <span className="lc-loading">{frameLayer.kind === 'plan' ? copy.LOADING_PLAN : copy.LOADING_PICTURE}</span> : null}
      </div>
      <p className="lc-compare-note lc-caption" data-testid="lc-caption">
        {caption}
      </p>
      {outlines && drawn ? (
        <div className="lc-legend" data-testid="lc-legend">
          <ul className="lc-legend-rows">
            <li tabIndex={0} className="lc-legend-row" onPointerEnter={() => setEmph('lot')} onPointerLeave={() => setEmph(null)} onFocus={() => setEmph('lot')} onBlur={() => setEmph(null)} data-testid="lc-legend-lot">
              <svg className="lc-legend-line" width="40" height="14" viewBox="0 0 40 14" aria-hidden="true">
                <path d="M2 7h36" className="lc-outline-casing" />
                <path d="M2 7h36" className="lc-outline" />
              </svg>
              <span>{LEGEND_LOT}</span>
            </li>
            {drawn.groups.map((g) => (
              <li key={g.key} tabIndex={0} className="lc-legend-row" onPointerEnter={() => setEmph(`stood:${g.key}`)} onPointerLeave={() => setEmph(null)} onFocus={() => setEmph(`stood:${g.key}`)} onBlur={() => setEmph(null)} data-testid="lc-legend-stood">
                <svg className="lc-legend-line" width="40" height="14" viewBox="0 0 40 14" aria-hidden="true">
                  <path d="M2 7h36" className="lc-stood-casing" />
                  <path d="M2 7h36" className="lc-stood lc-stood-still" />
                </svg>
                <span>{g.chip}</span>
              </li>
            ))}
          </ul>
          {outlines.sentence ? (
            <p className="lc-legend-sentence" data-testid="lc-legend-sentence">
              {outlines.sentence}
            </p>
          ) : null}
        </div>
      ) : null}
      <p className="visually-hidden" role="status" aria-live="polite" data-testid="lc-announce">
        {announcement}
      </p>
    </div>
  );
}
