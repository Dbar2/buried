import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, MouseEvent as ReactMouseEvent, PointerEvent, ReactNode } from 'react';
import type { Pt } from '../block/sheetTransform';
import { plainYears } from '../evidence';
import type { PolygonalGeometry } from '../evidence';
import { lotLink } from '../place/placeLink';
import { navigate } from '../shell/navigate';
import { PRESENT_SOURCES } from '../report/buildReport';
import { ringsOf } from '../report/cropPlan';
import { listOf } from '../report/sentence';
import { pointInRings } from './compare';
import { computeLotCheck } from './computeLotCheck';
import * as copy from './copy';
import { DigOverlay } from './DigOverlay';
import { industrialLots } from './landing';
import { lensRadius } from './lens';
import { countOf, fogLabelPoints, lotClasses, MAP_LOTS_URL, mapCount, parseMapLots } from './mapLots';
import type { LotClass } from './mapLots';
import { boxInView, boxOfPoints, boxOnScreen, clampView, fitView, frameHeight, frameOf, hitRadius, HOLD_MS, HOLD_SLOP_PX, isDoubleTap, limitsFor, openingView, panBy, tileMatrix, toMap, worldToContent, zoomAbout } from './mapView';
import type { Box, Frame, Limits, View } from './mapView';
import { ART, Fog } from './night';
import type { Photo } from './photos';
import { loadContext, loadPhotos } from './usePictures';
import { sound } from './sound';
import { useLotData } from './useLotData';
import { Watchman } from './WatchmanFigure';
import '../styles/lotcheck.css';
import '../styles/night.css';
import '../styles/map.css';

/** The map's copy (requirement 17). Fixed strings; the count is computed. */
export const MAP_COPY = {
  heading: 'The block by lantern',
  lede: 'Drag to move, scroll or pinch to zoom. The lit lots have something recorded on the old plans; click one to dig there.',
  years: 'Years',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  fog: 'Not dug yet',
  legendRecorded: 'Something recorded on this lot',
  legendNext: 'Next to a recorded site',
  legendNone: 'Nothing recorded',
  legendFog: 'Fog: not dug yet',
  listHeading: 'Lots with something recorded',
  viewLabel: 'Map of the block. Use the arrow keys to move and the plus and minus keys to zoom.',
  approximate: 'The 1939 photograph is placed approximately.',
  dig: 'Dig here.',
  onPlan: 'fire-insurance plan',
  photo: 'aerial photograph',
  showKey: 'Show the key',
  hideKey: 'Hide the key',
  hold: 'Press and hold for the lantern.',
  back: 'Back to the block',
  clickToDig: 'Click to dig here',
  /** In the lens, where the plan has no picture (session 062). */
  offSheet: 'off this sheet',
  ready: 'Map ready',
} as const;

type Stop = { key: string; year: string; label: string; kind: 'plan' | 'photo' | 'today'; sourceIds: string[] };

type Tile = { source: string; src: string; w: number; h: number; matrix: string; area: string | null };

type MapLot = { id: string; d: string; cls: LotClass; centre: Pt; box: Box; addresses: string[]; label: string };

/** Keyboard: how far an arrow press pans, and how much a zoom step zooms. */
const PAN_PX = 80;
const ZOOM_STEP = 1.6;
/** A zoom from a button eases over this long (design.md "Motion"). */
const ZOOM_EASE_MS = 200;
/** A change of year crossfades over this long (design.md "Motion"; at once under reduced motion). */
const FADE_MS = 400;

const pathOf = (rings: ReadonlyArray<ReadonlyArray<Pt>>, f: Frame): string =>
  rings.map((ring) => `M${ring.map((p) => worldToContent(f, p).map((v) => v.toFixed(2)).join(' ')).join('L')}Z`).join('');

const prefersReducedMotion = (): boolean => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isPhone = (): boolean => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(max-width: 719px)').matches;

function useJson<T>(url: string, parse: (raw: unknown) => T): T | null {
  const [value, setValue] = useState<T | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((raw) => {
        if (!cancelled) setValue(parse(raw));
      })
      .catch(() => {
        if (!cancelled) setValue(parse(null));
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);
  return value;
}

/**
 * The map (spec 08 requirement 17): the old plans as a place to move around in. One container moved by a CSS
 * transform holds the pictures and one SVG of lot outlines, in content metres (EPSG:26917 relative to the wider
 * photograph's corner). No WebGL. Fog covers everything the plans do not reach. A lit lot starts the dig.
 */
export function MapPage() {
  const loaded = useLotData('landing');
  const data = loaded.status === 'ready' ? loaded.data : null;
  const index = useJson(MAP_LOTS_URL, parseMapLots);
  const [context, setContext] = useState<Photo[] | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  useEffect(() => {
    void loadContext().then(setContext);
    void loadPhotos().then(setPhotos);
  }, []);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const viewport = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [heightPx, setHeightPx] = useState<{ px: number; stops: number } | null>(null);
  // On a phone the card sits under the map, folded to its count line until opened (session 061).
  const [cardOpen, setCardOpen] = useState(() => !isPhone());
  const [view, setView] = useState<View | null>(null);
  const [easing, setEasing] = useState(false);
  const [stopKey, setStopKey] = useState<string | null>(null);
  const [underneath, setUnderneath] = useState(false);
  const [lens, setLens] = useState<{ x: number; y: number } | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [dig, setDig] = useState<string | null>(null);
  const [fogSeen, setFogSeen] = useState(false);
  const [requested, setRequested] = useState<ReadonlySet<string>>(() => new Set());
  const [ready, setReady] = useState<ReadonlySet<string>>(() => new Set());
  const [announce, setAnnounce] = useState('');
  const pointers = useRef(new Map<number, Pt>());
  const pinch = useRef<{ d: number; view: View } | null>(null);
  const lit = useMemo(() => new URLSearchParams(window.location.search).get('lot'), []);

  const wide = context?.find((p) => p.year >= 2000) ?? null;
  const wide1939 = context?.find((p) => p.year < 2000) ?? null;
  const frame = useMemo(() => (wide ? frameOf(wide.bounds) : null), [wide]);

  // The plan tiles, grouped into one stop per edition, oldest first, then 1939 and Today.
  const tiles: Tile[] = useMemo(() => {
    if (!data || !frame) return [];
    return data.tiles
      .filter((t) => data.sources.get(t.source)?.type === 'fire_insurance_plan')
      .map((t) => ({
        source: t.source,
        src: `/data/tiles/${t.image}`,
        w: t.width_px,
        h: t.height_px,
        matrix: `matrix(${tileMatrix(frame, t.corners, t.width_px, t.height_px).map((v) => Number(v.toPrecision(10))).join(' ')})`,
        area: t.map_area ? pathOf(t.map_area.coordinates as ReadonlyArray<ReadonlyArray<Pt>>, frame) : null,
      }));
  }, [data, frame]);

  const stops: Stop[] = useMemo(() => {
    if (!data) return [];
    const byYears = new Map<string, { from: number; ids: string[] }>();
    for (const t of tiles) {
      const s = data.sources.get(t.source);
      if (!s) continue;
      const y = plainYears(s);
      const g = byYears.get(y) ?? { from: s.year_from ?? 0, ids: [] };
      g.ids.push(t.source);
      byYears.set(y, g);
    }
    const plans = [...byYears.entries()].sort((a, b) => a[1].from - b[1].from).map(([y, g]): Stop => ({ key: `plan:${y}`, year: y, label: MAP_COPY.onPlan, kind: 'plan', sourceIds: g.ids }));
    const out = [...plans];
    if (wide1939) out.push({ key: 'photo:1939', year: String(wide1939.year), label: MAP_COPY.photo, kind: 'photo', sourceIds: [] });
    out.push({ key: 'today', year: 'Today', label: MAP_COPY.photo, kind: 'today', sourceIds: [] });
    return out;
  }, [data, tiles, wide1939]);

  const stop = stops.find((s) => s.key === stopKey) ?? stops[0] ?? null;
  const firstPlan = stops.find((s) => s.kind === 'plan') ?? null;
  const lensStop = stop ? (stop.kind === 'today' ? firstPlan : (stops.find((s) => s.kind === 'today') ?? null)) : null;
  const shownStop = underneath && lensStop ? lensStop : stop;

  // A change of year crossfades (session 061): the last year's pictures stay on top and fade out over 400 ms.
  const [fade, setFade] = useState<Stop | null>(null);
  const lastShown = useRef<Stop | null>(null);
  const shownRef = useRef(shownStop);
  shownRef.current = shownStop;
  const shownKey = shownStop?.key ?? null;
  useEffect(() => {
    const before = lastShown.current;
    const now = shownRef.current;
    lastShown.current = now;
    if (!before || !now || before.key === now.key || prefersReducedMotion()) {
      setFade(null);
      return;
    }
    setFade(before);
    const timer = window.setTimeout(() => setFade(null), FADE_MS);
    return () => window.clearTimeout(timer);
  }, [shownKey]);

  // The covered area: the plans' map areas, the same on every year.
  const covered = useMemo(() => {
    if (!data || !frame) return null;
    const rings: Pt[][][] = [];
    for (const t of data.tiles) if (t.map_area) rings.push((t.map_area.coordinates as Pt[][]).map((r) => r.map((p) => worldToContent(frame, p))));
    if (rings.length === 0) return null;
    return { rings, d: rings.map((poly) => poly.map((r) => `M${r.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}Z`).join('')).join(''), box: boxOfPoints(rings.flat(2)) };
  }, [data, frame]);

  // The lots of the block, each in one class (recorded, next to, none), from the same code as the Landing and the Result.
  const recorded = useMemo(() => (data ? industrialLots(data.evidence, data.presentLayers.get(PRESENT_SOURCES.lots), data.presentLayers.get(PRESENT_SOURCES.addresses), data.registry) : []), [data]);
  const lots: MapLot[] = useMemo(() => {
    if (!data || !frame || !index) return [];
    const layer = data.presentLayers.get(PRESENT_SOURCES.lots);
    const classes = lotClasses([...index.covered], new Set(recorded.map((r) => r.lotId)), index.next);
    const byId = new Map(recorded.map((r) => [r.lotId, r]));
    const out: MapLot[] = [];
    for (const f of layer?.features ?? []) {
      const cls = classes.get(f.id);
      if (!cls || (f.geometry.type !== 'Polygon' && f.geometry.type !== 'MultiPolygon')) continue;
      const rings = ringsOf(f.geometry as PolygonalGeometry);
      const pts = rings.flat().map((p) => worldToContent(frame, p));
      const box = boxOfPoints(pts);
      const r = byId.get(f.id);
      const years = r ? r.sourceIds.flatMap((id) => (data.sources.get(id) ? [plainYears(data.sources.get(id)!)] : [])) : [];
      out.push({
        id: f.id,
        d: pathOf(rings, frame),
        cls,
        centre: [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2],
        box,
        addresses: r ? [...r.addresses] : [],
        label: r ? `${r.head}${years.length > 0 ? `, ${listOf(years.map((y) => ({ text: y }))).text}` : ''}` : '',
      });
    }
    // Recorded lots last, so they are drawn on top.
    const rank: Record<LotClass, number> = { none: 0, next: 1, recorded: 2 };
    return out.sort((a, b) => rank[a.cls] - rank[b.cls] || (a.id < b.id ? -1 : 1));
  }, [data, frame, index, recorded]);
  const block = useMemo(() => (lots.length > 0 ? boxOfPoints(lots.flatMap((l) => [[l.box.minX, l.box.minY] as Pt, [l.box.maxX, l.box.maxY] as Pt])) : (covered?.box ?? null)), [lots, covered]);
  const classes = useMemo(() => new Map(lots.map((l) => [l.id, l.cls])), [lots]);
  const recordedLots = lots.filter((l) => l.cls === 'recorded').sort((a, b) => (a.addresses[0] ?? '').localeCompare(b.addresses[0] ?? '', 'en', { numeric: true }));

  // The view's size, and its limits: from the whole wider photograph to 0.25 m per pixel.
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const measure = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const limits: Limits | null = useMemo(() => (frame && size.width > 0 ? limitsFor(size, frame) : null), [frame, size]);

  // The frame is as tall as the window allows: from under the years to 24 px above the bottom edge (session 061).
  // Measured again once the years row is drawn, since it moves the frame's top.
  const stopCount = stops.length;
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const fit = () => {
      const scroller = el.closest('.page-scroll');
      const top = el.getBoundingClientRect().top + (scroller ? scroller.scrollTop : window.scrollY);
      setHeightPx({ px: frameHeight(window.innerHeight, top, isPhone()), stops: stopCount });
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [stopCount]);
  const sized = heightPx !== null && heightPx.stops === stopCount && stopCount > 0 && Math.abs(size.height - heightPx.px) <= 3;

  // The opening view: the plans' block at about 80 per cent of the frame, clear of the count card on a wide window.
  const reserveRight = (): number => {
    const c = card.current;
    if (!c || isPhone() || getComputedStyle(c).position !== 'absolute') return 0;
    return c.offsetWidth + 24;
  };
  const opening = useCallback((): View | null => {
    const box = covered?.box ?? block;
    if (!limits || !box) return null;
    return openingView(size, box, limits, reserveRight());
  }, [covered, block, limits, size]);

  // The first view: the block, or the lot of a `?lot=` link, lit.
  useEffect(() => {
    if (view || !limits || !block || size.width === 0 || !sized) return;
    const target = lit ? lots.find((l) => l.id === lit) : undefined;
    if (lit && !target && lots.length === 0) return;
    if (target) {
      const pad = 60;
      const box = { minX: target.centre[0] - pad, minY: target.centre[1] - pad, maxX: target.centre[0] + pad, maxY: target.centre[1] + pad };
      setView(fitView(size, box, limits));
    } else setView(opening());
  }, [view, limits, block, size, lit, lots, sized, opening]);

  const apply = useCallback(
    (next: View, ease = false) => {
      if (!block) return;
      setEasing(ease && !prefersReducedMotion());
      setView(clampView(next, size, block));
    },
    [block, size],
  );

  // A zoom that leaves the middle of the view in fog: the watchman says what fog means (requirement 17.10).
  const afterZoom = useCallback(
    (next: View, factor: number) => {
      if (factor <= 1 || !covered || fogSeen) return;
      const mid = toMap(next, [size.width / 2, size.height / 2]);
      if (!covered.rings.some((poly) => pointInRings(mid, poly))) setFogSeen(true);
    },
    [covered, fogSeen, size],
  );

  const zoom = useCallback(
    (factor: number, at?: Pt, ease = false) => {
      if (!view || !limits) return;
      const next = zoomAbout(view, at ?? [size.width / 2, size.height / 2], factor, limits);
      apply(next, ease);
      afterZoom(next, factor);
    },
    [view, limits, size, apply, afterZoom],
  );

  useEffect(() => {
    if (!easing) return;
    const timer = window.setTimeout(() => setEasing(false), ZOOM_EASE_MS);
    return () => window.clearTimeout(timer);
  }, [easing, view]);

  // The wheel zooms about the pointer. Taken by the map (passive: false), so the page does not scroll under it.
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const box = el.getBoundingClientRect();
      zoom(Math.exp(-event.deltaY * 0.0015), [event.clientX - box.left, event.clientY - box.top]);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoom]);

  const local = (event: PointerEvent): Pt => {
    const box = viewport.current?.getBoundingClientRect();
    return box ? [event.clientX - box.left, event.clientY - box.top] : [0, 0];
  };

  // Touch (session 061): a press held 250 ms without moving shows the lens under the finger until release; a
  // drag that moves sooner pans. Two quick taps zoom in about the point.
  const hold = useRef<{ id: number; start: Pt; timer: number; active: boolean } | null>(null);
  const lastTap = useRef<{ t: number; p: Pt } | null>(null);
  const moved = useRef(false);
  const swallowClick = useRef(false);
  const endHold = () => {
    if (hold.current) window.clearTimeout(hold.current.timer);
    hold.current = null;
  };

  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.target instanceof Element && event.target.closest('button, a.map-pinlink, .map-card')) return;
    const p = local(event);
    pointers.current.set(event.pointerId, p);
    moved.current = false;
    if (pointers.current.size === 1 && event.pointerType !== 'mouse' && lensStop && !underneath) {
      const id = event.pointerId;
      const timer = window.setTimeout(() => {
        if (!hold.current || hold.current.id !== id) return;
        hold.current.active = true;
        const at = pointers.current.get(id) ?? p;
        setLens({ x: at[0], y: at[1] });
      }, HOLD_MS);
      hold.current = { id, start: p, timer, active: false };
    } else endHold();
    if (pointers.current.size === 2 && view) {
      const [a, b] = [...pointers.current.values()] as [Pt, Pt];
      pinch.current = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), view };
    }
  };
  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const p = local(event);
    if (event.pointerType === 'mouse' && lensStop && !underneath) setLens({ x: p[0], y: p[1] });
    const h = hold.current;
    if (h && h.id === event.pointerId) {
      if (h.active) {
        pointers.current.set(event.pointerId, p);
        setLens({ x: p[0], y: p[1] });
        return;
      }
      // Still deciding: a small wobble is not a drag; a real move cancels the hold and pans.
      if (Math.hypot(p[0] - h.start[0], p[1] - h.start[1]) <= HOLD_SLOP_PX) return;
      endHold();
    }
    const before = pointers.current.get(event.pointerId);
    if (!before || !view) return;
    pointers.current.set(event.pointerId, p);
    if (pointers.current.size === 2 && pinch.current && limits) {
      const [a, b] = [...pointers.current.values()] as [Pt, Pt];
      const factor = Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(1, pinch.current.d);
      const mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const next = zoomAbout(pinch.current.view, mid, factor, limits);
      apply(next);
      afterZoom(next, factor);
      return;
    }
    const [dx, dy] = [p[0] - before[0], p[1] - before[1]];
    if (Math.hypot(dx, dy) > 0) {
      moved.current = true;
      try {
        if (!viewport.current?.hasPointerCapture(event.pointerId)) viewport.current?.setPointerCapture(event.pointerId);
      } catch {
        // A pointer the browser no longer knows: pan without capture.
      }
      apply(panBy(view, dx, dy));
    }
  };
  const onUp = (event: PointerEvent<HTMLDivElement>) => {
    const p = local(event);
    const wasLens = hold.current?.id === event.pointerId && hold.current.active;
    if (hold.current?.id === event.pointerId) endHold();
    if (wasLens) {
      setLens(null);
      // The release after a hold is not a click on the lot under the finger.
      swallowClick.current = true;
      window.setTimeout(() => (swallowClick.current = false), 400);
    } else if (event.type === 'pointerup' && event.pointerType !== 'mouse' && !moved.current && pointers.current.size === 1) {
      const tap = { t: event.timeStamp, p };
      if (isDoubleTap(lastTap.current, tap)) {
        lastTap.current = null;
        zoom(ZOOM_STEP, p, true);
      } else lastTap.current = tap;
    }
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };
  const onDouble = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.target instanceof Element && event.target.closest('button, .map-card')) return;
    const box = viewport.current?.getBoundingClientRect();
    if (!box) return;
    event.preventDefault();
    zoom(ZOOM_STEP, [event.clientX - box.left, event.clientY - box.top], true);
  };

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!view) return;
    const pan: Record<string, Pt> = { ArrowLeft: [PAN_PX, 0], ArrowRight: [-PAN_PX, 0], ArrowUp: [0, PAN_PX], ArrowDown: [0, -PAN_PX] };
    if (pan[event.key]) {
      event.preventDefault();
      const [dx, dy] = pan[event.key] as Pt;
      apply(panBy(view, dx, dy));
    } else if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      zoom(ZOOM_STEP, undefined, true);
    } else if (event.key === '-' || event.key === '_') {
      event.preventDefault();
      zoom(1 / ZOOM_STEP, undefined, true);
    }
  };

  // Pictures: the chosen year's plates first; the wider photographs and the lens's layer once a plate is in.
  const srcsFor = useCallback(
    (s: Stop | null): string[] => {
      if (!s) return [];
      if (s.kind === 'plan') return [...tiles.filter((t) => s.sourceIds.includes(t.source)).map((t) => t.src), ...(wide ? [wide.src] : [])];
      const blockPhoto = photos.find((p) => (s.kind === 'today' ? p.year >= 2000 : p.year < 2000));
      return [...(s.kind === 'today' ? (wide ? [wide.src] : []) : wide1939 ? [wide1939.src] : []), ...(blockPhoto ? [blockPhoto.src] : [])];
    },
    [tiles, wide, wide1939, photos],
  );
  const planIn = tiles.some((t) => ready.has(t.src));
  // The first picture is in: say so, politely (session 062).
  useEffect(() => {
    if (planIn) setAnnounce(MAP_COPY.ready);
  }, [planIn]);
  useEffect(() => {
    const want = [...srcsFor(shownStop), ...(lens || underneath ? srcsFor(lensStop) : [])];
    const isTile = (src: string) => tiles.some((t) => t.src === src);
    // The first view's plate before anything else; then the rest.
    const next = want.filter((src) => !requested.has(src) && (isTile(src) || planIn || !tiles.length));
    if (next.length === 0) return;
    setRequested((old) => new Set([...old, ...next]));
    for (const src of next) {
      const img = new Image();
      img.onload = () => setReady((old) => new Set(old).add(src));
      img.src = src;
    }
  }, [shownStop, lensStop, lens, underneath, srcsFor, requested, planIn, tiles]);

  const choose = (s: Stop) => {
    setStopKey(s.key);
    setUnderneath(false);
    setAnnounce(s.kind === 'plan' ? `Now showing the ${s.year} plan` : s.kind === 'photo' ? `Now showing the ${s.year} aerial photograph` : 'Now showing today');
  };

  const buildDig = useCallback(() => (data && dig ? computeLotCheck(data, dig, undefined, window.location.origin) : null), [data, dig]);
  const finishDig = useCallback(() => {
    if (dig) navigate(lotLink(dig));
  }, [dig]);
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) setDig(null);
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  /** The pictures of one year, in content metres. In the lens a plan lies on bare parchment, with no photograph under it. */
  const layer = (s: Stop | null, where: string, inLens = false): ReactNode => {
    if (!s || !frame) return null;
    const img = (p: Photo | null, cls: string) =>
      p && ready.has(p.src) ? (() => {
        const [x, y] = worldToContent(frame, [p.bounds[0], p.bounds[3]]);
        return <image key={`${where}-${p.id}`} className={cls} href={p.src} x={x} y={y} width={p.bounds[2] - p.bounds[0]} height={p.bounds[3] - p.bounds[1]} preserveAspectRatio="none" />;
      })() : null;
    if (s.kind === 'plan') {
      const plates = tiles.filter((t) => s.sourceIds.includes(t.source));
      return (
        <>
          {inLens ? null : img(wide, 'map-wide map-wide-dim')}
          {/* The sheet lying on the dark ground: a soft shadow and a soft paper edge (session 062). */}
          {plates.map((t) => (t.area ? <path key={`${where}-shadow-${t.source}`} d={t.area} className="map-sheet-shadow" transform="translate(2 3)" filter={`url(#${uid}-${where}-shadow)`} /> : null))}
          <defs>
            <filter id={`${uid}-${where}-shadow`} x="-10%" y="-10%" width="120%" height="120%">
              <feGaussianBlur stdDeviation="5" />
            </filter>
            <filter id={`${uid}-${where}-edge`} x="-5%" y="-5%" width="110%" height="110%">
              <feGaussianBlur stdDeviation="0.8" />
            </filter>
          </defs>
          {plates.map((t, i) => (
            <g key={`${where}-${t.source}`}>
              {t.area ? (
                <defs>
                  <clipPath id={`${uid}-${where}-clip-${i}`}>
                    <path d={t.area} />
                  </clipPath>
                </defs>
              ) : null}
              {/* The parchment is inside the clipped group, so the scan multiplies onto it: white becomes paper. */}
              <g clipPath={t.area ? `url(#${uid}-${where}-clip-${i})` : undefined} className="map-sheet">
                {t.area ? <path d={t.area} className="map-parchment" /> : null}
                {ready.has(t.src) ? <image href={t.src} width={t.w} height={t.h} transform={t.matrix} className="map-plate" data-testid={`map-plate-${where}`} /> : null}
              </g>
              {t.area ? <path d={t.area} className="map-sheet-edge" filter={`url(#${uid}-${where}-edge)`} /> : null}
            </g>
          ))}
        </>
      );
    }
    const blockPhoto = photos.find((p) => (s.kind === 'today' ? p.year >= 2000 : p.year < 2000)) ?? null;
    return (
      <>
        {img(s.kind === 'today' ? wide : wide1939, 'map-wide')}
        {img(blockPhoto, 'map-blockphoto')}
      </>
    );
  };

  const transform = view ? `translate(${view.tx}px, ${view.ty}px) scale(${view.scale})` : undefined;
  const contentStyle: CSSProperties = { width: frame?.width ?? 0, height: frame?.height ?? 0, transform };
  const toScreenPt = (p: Pt): Pt => (view ? [p[0] * view.scale + view.tx, p[1] * view.scale + view.ty] : [0, 0]);
  const fogLabels = covered && frame ? fogLabelPoints(frame, covered.box) : [];
  // When none of the fixed labels is in the view (a phone at the opening view), one goes on a spot of the view that is
  // fog: tried at points inset from the view's edges, each checked against the plans' map areas.
  const onScreen = ([x, y]: Pt): boolean => {
    const [sx, sy] = view ? [x * view.scale + view.tx, y * view.scale + view.ty] : [-1, -1];
    return sx >= 0 && sy >= 0 && sx <= size.width && sy <= size.height;
  };
  const extraFog: Pt | null = (() => {
    if (!view || !covered || fogLabels.some(onScreen)) return null;
    const ix = Math.min(80, size.width / 2);
    const iy = Math.min(40, size.height / 2);
    const tries: Pt[] = [
      [size.width / 2, iy],
      [size.width / 2, size.height - iy],
      [size.width - ix, size.height / 2],
      [ix, size.height / 2],
      [size.width - ix, iy],
      [ix, size.height - iy],
    ];
    for (const s of tries) {
      const m = toMap(view, s);
      if (!covered.rings.some((poly) => pointInRings(m, poly))) return m;
    }
    return null;
  })();
  const fogShown = extraFog ? [...fogLabels, extraFog] : fogLabels;
  const lensR = lensRadius(size.width);
  // Over Today the lens shows the first plan; where its centre is off the plates, it says so on the bare paper.
  const lensOff = (() => {
    if (!view || !lens || !lensStop || lensStop.kind !== 'plan' || !covered) return false;
    const m = toMap(view, [lens.x, lens.y]);
    return !covered.rings.some((poly) => pointInRings(m, poly));
  })();
  const shownLot = hover ? lots.find((l) => l.id === hover) : undefined;
  const count = lots.length > 0 ? mapCount(countOf(classes, 'recorded'), lots.length) : null;
  const caption = shownStop?.kind === 'photo' ? MAP_COPY.approximate : null;
  const line = fogSeen ? copy.WATCHMAN.mapFog : copy.WATCHMAN.map;

  return (
    <>
      <main className="map-page" data-testid="map-page" aria-hidden={dig !== null ? true : undefined} {...(dig !== null ? ({ inert: '' } as object) : {})}>
        <Fog />
        <header className="map-head">
          <h1 className="lc-headline map-title">{MAP_COPY.heading}</h1>
          <p className="lc-lede map-lede">
            {MAP_COPY.lede}
            <span className="map-lede-touch" data-testid="map-lede-touch">
              {' '}
              {MAP_COPY.hold}
            </span>
          </p>
        </header>
        <div className="map-bar">
          <div className="lc-years map-years" role="radiogroup" aria-label={MAP_COPY.years} data-testid="map-years">
            {stops.map((s) => (
              <label key={s.key} className="lc-stop" data-checked={s.key === stop?.key}>
                <input type="radio" name={`${uid}-years`} checked={s.key === stop?.key} onChange={() => choose(s)} data-testid={`map-year-${s.key.replace(':', '-')}`} />
                <span className="lc-stop-mark" aria-hidden="true" />
                <span className="lc-stop-year">{s.year}</span>
                <span className="lc-stop-label">{s.label}</span>
              </label>
            ))}
          </div>
          {lensStop ? (
            <button type="button" className="lc-underneath map-underneath" aria-pressed={underneath} onClick={() => setUnderneath((u) => !u)} data-testid="map-underneath">
              {lensStop.kind === 'today' ? copy.YEARS.showToday : copy.YEARS.showPlan}
            </button>
          ) : null}
        </div>
        <div className="map-stage">
        <div
          ref={viewport}
          className="map-view"
          tabIndex={0}
          role="region"
          aria-label={MAP_COPY.viewLabel}
          onKeyDown={onKey}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onDoubleClick={onDouble}
          onContextMenu={(e) => {
            // A long press shows the lens, not the browser's menu.
            if (hold.current?.active || lens) e.preventDefault();
          }}
          onPointerLeave={() => setLens(null)}
          data-testid="map-view"
          data-year={shownStop?.key ?? ''}
          data-scale={view ? view.scale.toFixed(4) : ''}
          data-ready={planIn}
          data-block-px={view && covered ? (() => { const s = boxOnScreen(view, covered.box); return [s.minX, s.minY, s.maxX, s.maxY].map((v) => v.toFixed(1)).join(' '); })() : ''}
          style={heightPx ? { height: heightPx.px } : undefined}
          data-watchman-ignore=""
        >
          {frame && view ? (
            <div className={easing ? 'map-content map-easing' : 'map-content'} style={contentStyle} data-testid="map-content">
              <svg className="map-svg" width={frame.width} height={frame.height} viewBox={`0 0 ${frame.width} ${frame.height}`} aria-hidden="true">
                <rect className="map-ground" width={frame.width} height={frame.height} />
                {layer(shownStop, 'main')}
              </svg>
              {fade ? (
                <svg key={fade.key} className="map-svg map-fade-out" width={frame.width} height={frame.height} viewBox={`0 0 ${frame.width} ${frame.height}`} aria-hidden="true" data-testid="map-fade">
                  <rect className="map-ground" width={frame.width} height={frame.height} />
                  {layer(fade, 'fade')}
                </svg>
              ) : null}
              <svg className="map-svg map-over" width={frame.width} height={frame.height} viewBox={`0 0 ${frame.width} ${frame.height}`}>
                {covered ? (
                  <>
                    <defs>
                      <filter id={`${uid}-soft`} x="-10%" y="-10%" width="120%" height="120%">
                        <feGaussianBlur stdDeviation="14" />
                      </filter>
                      <radialGradient id={`${uid}-puff`}>
                        <stop offset="0" className="map-puff-in" />
                        <stop offset="1" className="map-puff-out" />
                      </radialGradient>
                      <mask id={`${uid}-fog`} maskUnits="userSpaceOnUse" x={-frame.width} y={-frame.height} width={frame.width * 3} height={frame.height * 3}>
                        <rect x={-frame.width} y={-frame.height} width={frame.width * 3} height={frame.height * 3} fill="white" />
                        <path d={covered.d} fill="black" filter={`url(#${uid}-soft)`} />
                      </mask>
                    </defs>
                    <g mask={`url(#${uid}-fog)`} className="map-fog" data-testid="map-fog" aria-hidden="true">
                      <rect x={-frame.width} y={-frame.height} width={frame.width * 3} height={frame.height * 3} className="map-fog-base" />
                      <g className="map-fog-drift">
                        <ellipse cx={frame.width * 0.3} cy={frame.height * 0.3} rx={frame.width * 0.35} ry={frame.height * 0.2} className="map-fog-puff" fill={`url(#${uid}-puff)`} />
                        <ellipse cx={frame.width * 0.75} cy={frame.height * 0.7} rx={frame.width * 0.4} ry={frame.height * 0.22} className="map-fog-puff" fill={`url(#${uid}-puff)`} />
                      </g>
                    </g>
                  </>
                ) : null}
                <g className="map-lots" role="group" aria-label="Lots">
                  {lots.map((l) => (
                    <a
                      key={l.id}
                      href={lotLink(l.id)}
                      className={`map-lot map-lot-${l.cls}`}
                      tabIndex={l.cls === 'recorded' ? 0 : -1}
                      aria-label={l.cls === 'recorded' ? `${l.addresses.join(', ')}: ${l.label}. ${MAP_COPY.dig}` : undefined}
                      aria-hidden={l.cls === 'recorded' ? undefined : true}
                      data-testid={`map-lot-${l.cls}`}
                      data-lot={l.id}
                      data-lit={lit === l.id}
                      data-active={hover === l.id}
                      onClick={(e) => {
                        if (swallowClick.current) {
                          e.preventDefault();
                          return;
                        }
                        if (l.cls !== 'recorded') return;
                        e.preventDefault();
                        setDig(l.id);
                      }}
                      onPointerEnter={() => {
                        if (l.cls !== 'recorded') return;
                        setHover(l.id);
                        sound.hover();
                      }}
                      onPointerLeave={() => setHover(null)}
                      onFocus={() => l.cls === 'recorded' && setHover(l.id)}
                      onBlur={() => setHover(null)}
                    >
                      {l.cls === 'recorded' && view && hitRadius(l.box, view.scale) > 0 ? <circle cx={l.centre[0]} cy={l.centre[1]} r={hitRadius(l.box, view.scale)} className="map-lot-hit" data-testid="map-lot-hit" /> : null}
                      {l.cls === 'recorded' ? <path d={l.d} className="map-lot-casing" /> : null}
                      <path d={l.d} className="map-lot-line" />
                    </a>
                  ))}
                </g>
              </svg>
            </div>
          ) : null}
          {!planIn ? (
            <div className="map-unrolling" data-testid="map-unrolling">
              <Fog />
              <p className="map-unrolling-slip">
                <img src={ART.watchman} alt="" width={353} height={480} decoding="async" />
                <span>{copy.WATCHMAN.mapLoading}</span>
              </p>
            </div>
          ) : null}
          {view && lens && lensStop && !underneath && frame ? (
            <div className="lc-lens map-lens" aria-hidden="true" style={{ transform: `translate(${lens.x - lensR}px, ${lens.y - lensR}px)`, ['--lens-r' as string]: `${lensR}px` } as CSSProperties} data-testid="map-lens">
              <div className="lc-lens-disc">
                <div className="map-lens-inner" style={{ transform: `translate(${-(lens.x - lensR)}px, ${-(lens.y - lensR)}px)` }}>
                  <div className="map-content" style={contentStyle}>
                    <svg className="map-svg" width={frame.width} height={frame.height} viewBox={`0 0 ${frame.width} ${frame.height}`}>
                      <rect className={lensStop.kind === 'plan' ? 'map-ground map-ground-paper' : 'map-ground'} width={frame.width} height={frame.height} />
                      {layer(lensStop, 'lens', true)}
                    </svg>
                  </div>
                </div>
              </div>
              {lensOff ? (
                <span className="map-lens-off" data-testid="map-lens-off">
                  {MAP_COPY.offSheet}
                </span>
              ) : null}
              <span className="lc-lens-label">{lensStop.kind === 'today' ? 'today' : lensStop.year}</span>
            </div>
          ) : null}
          {view
            ? fogShown.map(([x, y], i) => {
                const [sx, sy] = toScreenPt([x, y]);
                if (sx < 0 || sy < 0 || sx > size.width || sy > size.height) return null;
                return (
                  <span key={i} className="map-fog-label" style={{ left: sx, top: sy }} data-testid="map-fog-label" aria-hidden="true">
                    {MAP_COPY.fog}
                  </span>
                );
              })
            : null}
          {view
            ? recordedLots.map((l) => {
                const [sx, sy] = toScreenPt(l.centre);
                if (sx < -20 || sy < -20 || sx > size.width + 20 || sy > size.height + 20) return null;
                return <img key={l.id} className="map-pin" src={ART.lantern} alt="" width={14} height={29} style={{ left: sx, top: sy }} aria-hidden="true" data-testid="map-pin" />;
              })
            : null}
          {view && shownLot ? (
            <p className="lc-lot-tag map-chip" style={{ left: toScreenPt([shownLot.centre[0], shownLot.box.minY])[0], top: toScreenPt([shownLot.centre[0], shownLot.box.minY])[1] }} data-testid="map-chip" role="presentation">
              <span className="map-chip-addr">{shownLot.addresses.join(', ')}</span>
              <span className="map-chip-use">{shownLot.label}</span>
              <span className="map-chip-dig" data-testid="map-chip-dig">{MAP_COPY.clickToDig}</span>
            </p>
          ) : null}
          <div className="map-zoom">
            <button type="button" onClick={() => zoom(ZOOM_STEP, undefined, true)} aria-label={MAP_COPY.zoomIn} data-testid="map-zoom-in">
              +
            </button>
            <button type="button" onClick={() => zoom(1 / ZOOM_STEP, undefined, true)} aria-label={MAP_COPY.zoomOut} data-testid="map-zoom-out">
              −
            </button>
          </div>
          {view && covered && !boxInView(view, size, covered.box) ? (
            <button
              type="button"
              className="map-back"
              onClick={() => {
                const v = opening();
                if (v) apply(v, true);
              }}
              data-testid="map-back"
            >
              {MAP_COPY.back}
            </button>
          ) : null}
          {caption ? (
            <p className="lc-photo-note map-note" data-testid="map-approximate">
              {caption}
            </p>
          ) : null}
        </div>
          <aside ref={card} className="map-card lc-on-paper" data-testid="map-card" data-open={cardOpen}>
            {count ? (
              <p className="map-count" data-testid="map-count">
                {count.text}
              </p>
            ) : null}
            <button type="button" className="map-card-fold" aria-expanded={cardOpen} aria-controls={`${uid}-legend`} onClick={() => setCardOpen((o) => !o)} data-testid="map-card-fold">
              {cardOpen ? MAP_COPY.hideKey : MAP_COPY.showKey}
            </button>
            <ul className="map-legend" id={`${uid}-legend`}>
              <li>
                <svg width="34" height="14" aria-hidden="true">
                  <path d="M2 7h30" className="map-legend-recorded-casing" />
                  <path d="M2 7h30" className="map-legend-recorded" />
                </svg>
                {MAP_COPY.legendRecorded}
              </li>
              <li>
                <svg width="34" height="14" aria-hidden="true">
                  <path d="M2 7h30" className="map-legend-next" />
                </svg>
                {MAP_COPY.legendNext}
              </li>
              <li>
                <svg width="34" height="14" aria-hidden="true">
                  <path d="M2 7h30" className="map-legend-none" />
                </svg>
                {MAP_COPY.legendNone}
              </li>
              <li>
                <span className="map-legend-fog" aria-hidden="true" />
                {MAP_COPY.legendFog}
              </li>
            </ul>
          </aside>
        </div>
        <section className="map-list" aria-labelledby="map-list-heading" data-testid="map-list">
          <h2 id="map-list-heading" className="lc-section-heading">
            {MAP_COPY.listHeading}
          </h2>
          <ul>
            {recordedLots.map((l) => (
              <li key={l.id}>
                <a href={lotLink(l.id)} data-testid="map-list-link">
                  {l.addresses.join(', ')}
                </a>
                <span className="map-list-use"> {l.label}</span>
              </li>
            ))}
          </ul>
        </section>
        <p className="visually-hidden" role="status" aria-live="polite">
          {announce}
        </p>
      </main>
      {dig !== null && data ? <DigOverlay build={buildDig} onFinish={finishDig} art={ART} /> : null}
      {/* On the map he stays at the corner: the map itself is not a control he must step over. */}
      {dig === null ? <Watchman line={line} noLift /> : null}
    </>
  );
}
