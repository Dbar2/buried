/**
 * Photographs and imagined views in the compare view (spec 08 requirements 11 and 12, session 055). Pure.
 *
 * Two kinds of picture sit beside the plans:
 * - real aerial photographs (today, 1939), placed by their bounds in EPSG:26917;
 * - views imagined from the plans with an image model, offered only where the plans letter a use on the lot.
 *
 * Nothing here decides a finding. The verdict, the tag and every sentence come from the plans' lettering
 * (`buildLotCheck`); a picture changes what the frame shows and what its one caption line says, never the record.
 */
import { worldToPixel } from '../block/sheetTransform';
import type { Pt, SheetTransform, TileCorners } from '../block/sheetTransform';
import { findBannedWords } from '../evidence';
import { num, sentence, words } from '../report/sentence';
import type { Sentence, Slot } from '../report/sentence';
import type { WorldPolygon } from './compare';

/** `[min_e, min_n, max_e, max_n]` in EPSG:26917. */
export type Bounds = readonly [number, number, number, number];

export type Photo = {
  id: string;
  /** Where the browser asks for it. */
  src: string;
  year: number;
  label: string;
  bounds: Bounds;
  widthPx: number;
  heightPx: number;
  /** The City says the photograph is not orthorectified: shown for looking, not for measuring. */
  approximate: boolean;
  licence: string;
  attribution: string;
  dataset: string;
  note: string;
  sourceUrl: string;
  fetched: string;
  metresPerPixel: number;
};

export type ImaginedStreet = { src: string; widthPx: number; heightPx: number; caption: string };

export type ImaginedView = {
  slug: string;
  featureIds: string[];
  planSource: string;
  /** "the 1911 plan". */
  planName: string;
  /** "about 1911". */
  about: string;
  street: ImaginedStreet | null;
  note: string | null;
};

export type PictureIndex = { photos: Photo[]; views: ImaginedView[]; how: string };

export const AERIAL_DIR = '/lotcheck/aerial';
export const IMAGINED_DIR = '/lotcheck/imagined';

// ---------- reading the two indexes (they are the contract; anything malformed is left out) ----------

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);
const pos = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);

function boundsOf(v: unknown): Bounds | null {
  if (!Array.isArray(v) || v.length !== 4 || !v.every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
  const [a, b, c, d] = v as number[];
  return (a as number) < (c as number) && (b as number) < (d as number) ? [a as number, b as number, c as number, d as number] : null;
}

export function parsePhotos(raw: unknown): Photo[] {
  if (!isRec(raw) || !Array.isArray(raw['photos'])) return [];
  return parsePhotoList(raw['photos']);
}

/** The map's wider photographs (session 060): the index's `context` list, read the same way. For looking, never evidence. */
export function parseContext(raw: unknown): Photo[] {
  if (!isRec(raw) || !Array.isArray(raw['context'])) return [];
  return parsePhotoList(raw['context']);
}

function parsePhotoList(list: readonly unknown[]): Photo[] {
  const out: Photo[] = [];
  for (const p of list) {
    if (!isRec(p)) continue;
    const id = str(p['id']);
    const file = str(p['file']);
    const label = str(p['label']);
    const bounds = boundsOf(p['bounds']);
    const year = pos(p['year']);
    const widthPx = pos(p['width_px']);
    const heightPx = pos(p['height_px']);
    if (!id || !file || !label || !bounds || !year || !widthPx || !heightPx) continue;
    out.push({
      id,
      src: `${AERIAL_DIR}/${file}`,
      year,
      label,
      bounds,
      widthPx,
      heightPx,
      // The City's historic photographs are not orthorectified (sources.md): one from its historic service is placed approximately.
      approximate: p['approximate'] === true || /cot_historic_/.test(str(p['source_url']) ?? ''),
      licence: str(p['licence']) ?? '',
      attribution: str(p['attribution']) ?? '',
      dataset: str(p['dataset']) ?? '',
      note: str(p['note']) ?? '',
      sourceUrl: str(p['source_url']) ?? '',
      fetched: str(p['fetched']) ?? '',
      metresPerPixel: pos(p['metres_per_pixel']) ?? 0,
    });
  }
  return out.sort((a, b) => a.year - b.year);
}

export function parseImagined(raw: unknown): { views: ImaginedView[]; how: string } {
  if (!isRec(raw) || !Array.isArray(raw['views'])) return { views: [], how: '' };
  const views: ImaginedView[] = [];
  for (const v of raw['views']) {
    if (!isRec(v)) continue;
    const slug = str(v['slug']);
    const planSource = str(v['plan_source']);
    const planName = str(v['plan_name']);
    const about = str(v['about']);
    const ids = v['feature_ids'];
    if (!slug || !planSource || !planName || !about || !Array.isArray(ids) || !ids.every((i) => typeof i === 'string')) continue;
    let street: ImaginedStreet | null = null;
    const st = v['street'];
    if (isRec(st)) {
      const file = str(st['file']);
      const caption = str(st['caption']);
      const w = pos(st['width_px']);
      const h = pos(st['height_px']);
      if (file && caption && w && h) street = { src: `${IMAGINED_DIR}/${file}`, widthPx: w, heightPx: h, caption };
    }
    // The top-down pictures in the index are not read (session 057): an imagined view is its street picture only.
    if (!street) continue;
    views.push({ slug, featureIds: ids as string[], planSource, planName, about, street, note: str(v['note']) });
  }
  return { views, how: str(raw['how']) ?? '' };
}

// ---------- placement ----------

/**
 * An SVG `matrix(a b c d e f)`: x' = a x + c y + e, y' = b x + d y + f, from an image's own pixels to the plan
 * tile's pixels. The plan tile is turned a little from north, so a north-up picture lands rotated.
 */
export type Placement = { a: number; b: number; c: number; d: number; e: number; f: number };

/**
 * Where a north-up picture with `bounds` and `widthPx` by `heightPx` sits in the tile's pixel frame. Pixel (0, 0) is the
 * picture's north-west corner and (width, height) its south-east corner. The three corners that fix the matrix go
 * through `worldToPixel`, the one transform everything else uses.
 */
export function photoPlacement(bounds: Bounds, widthPx: number, heightPx: number, t: SheetTransform): Placement {
  const [minE, minN, maxE, maxN] = bounds;
  const nw = worldToPixel(t, [minE, maxN]);
  const ne = worldToPixel(t, [maxE, maxN]);
  const sw = worldToPixel(t, [minE, minN]);
  return {
    a: (ne[0] - nw[0]) / widthPx,
    b: (ne[1] - nw[1]) / widthPx,
    c: (sw[0] - nw[0]) / heightPx,
    d: (sw[1] - nw[1]) / heightPx,
    e: nw[0],
    f: nw[1],
  };
}

export const applyPlacement = (p: Placement, [x, y]: Pt): Pt => [p.a * x + p.c * y + p.e, p.b * x + p.d * y + p.f];

/**
 * Where another plan's tile sits in the pixel frame of `t` (the first plan's tile): its own three corners go through
 * `worldToPixel`, so every plan's picture lands on the same ground whatever its own pixel size.
 */
export function tilePlacement(corners: TileCorners, widthPx: number, heightPx: number, t: SheetTransform): Placement {
  const nw = worldToPixel(t, corners.top_left);
  const ne = worldToPixel(t, corners.top_right);
  const sw = worldToPixel(t, corners.bottom_left);
  return { a: (ne[0] - nw[0]) / widthPx, b: (ne[1] - nw[1]) / widthPx, c: (sw[0] - nw[0]) / heightPx, d: (sw[1] - nw[1]) / heightPx, e: nw[0], f: nw[1] };
}

export const placementText = (p: Placement): string => `matrix(${[p.a, p.b, p.c, p.d, p.e, p.f].map((n) => Number(n.toPrecision(10))).join(' ')})`;

/** The four world corners of a bounds box, north-west first, clockwise. */
export const boundsCorners = (b: Bounds): Pt[] => [
  [b[0], b[3]],
  [b[2], b[3]],
  [b[2], b[1]],
  [b[0], b[1]],
];

function lotBox(lot: WorldPolygon): Bounds | null {
  const pts = lot.flat();
  if (pts.length === 0) return null;
  return [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
}

/** True when the lot's whole bounding box is inside `bounds`. */
export function boundsHoldLot(bounds: Bounds, lot: WorldPolygon): boolean {
  const box = lotBox(lot);
  return box !== null && box[0] >= bounds[0] && box[1] >= bounds[1] && box[2] <= bounds[2] && box[3] <= bounds[3];
}

// ---------- which imagined views a lot may show (rule 4) ----------

/** The minimal shape of a plan row's line that this module reads. */
export type LineLike = { featureId: string; relation: { kind: string } };
export type RowLike = { kind: string; lines?: readonly LineLike[] };

/** The ids of the lettered uses ON the lot (never "near"), from the view model's rows. */
export function onLotFeatureIds(rows: readonly RowLike[]): Set<string> {
  const ids = new Set<string>();
  for (const row of rows) {
    if (row.kind !== 'plan') continue;
    for (const line of row.lines ?? []) if (line.relation.kind === 'on') ids.add(line.featureId);
  }
  return ids;
}

/** The imagined views about a lettered use on the lot: one of the view's `feature_ids` is on it. */
export function viewsOnLot(onIds: ReadonlySet<string>, views: readonly ImaginedView[]): ImaginedView[] {
  return views.filter((v) => v.featureIds.some((id) => onIds.has(id)));
}

/** The imagined view whose street picture a dig slip may carry: the slip's line is a use ON the lot (never "near") that the view is about. */
export function streetViewForSlip(slip: { kind: string; featureId: string | null }, views: readonly ImaginedView[]): ImaginedView | null {
  if (slip.kind !== 'use' || slip.featureId === null) return null;
  const id = slip.featureId;
  return views.find((v) => v.street !== null && v.featureIds.includes(id)) ?? null;
}

// ---------- the years (session 057) ----------

/** What a stop of the years row shows. An imagined view is not a layer of the frame (requirement 11.1). */
export type StopLayer = { kind: 'plan'; sourceId: string } | { kind: 'photo'; photoId: string } | { kind: 'today' };

export type YearStop = {
  /** A stable key: the plan's source id, `photo:<id>`, `today`. */
  key: string;
  layer: StopLayer;
  /** The year, large: "1911", "1931-35", "1939", "Today". */
  year: string;
  /** The plain label under it: "fire-insurance plan", "aerial photograph". */
  label: string;
  /** What the polite live region says. */
  announce: string;
  /** Where the stop sits in time. Today is last. */
  sortYear: number;
};

export type PlanLike = { sourceId: string; planName: string; label: string; years?: string };

export type Years = { stops: YearStop[]; todayPhoto: Photo | null; thenPhotos: Photo[] };

export const PLAN_LABEL = 'fire-insurance plan';
export const PHOTO_LABEL = 'aerial photograph';
export const OUTLINES_LABEL = 'building outlines';
export const TODAY_YEAR = 'Today';

export const layerKey = (layer: StopLayer): string => (layer.kind === 'plan' ? layer.sourceId : layer.kind === 'photo' ? `photo:${layer.photoId}` : 'today');

const firstYear = (text: string): number => {
  const m = /\d{4}/.exec(text);
  return m ? Number(m[0]) : 0;
};

/**
 * The stops of the years row for a lot (requirement 13.2): one for each plan covering the lot, the older photographs
 * that hold the lot, then Today. In time order (a plan by its first year, a plan before a photograph of the same year),
 * no duplicate key, Today always last. The newest photograph that holds the lot is today's. Nothing here reads an
 * imagined view.
 */
export function yearStops(input: { plans: readonly PlanLike[]; lot: WorldPolygon; photos: readonly Photo[] }): Years {
  const covering = input.photos.filter((p) => boundsHoldLot(p.bounds, input.lot));
  const newest = covering.reduce<Photo | null>((best, p) => (best === null || p.year > best.year ? p : best), null);
  const thenPhotos = covering.filter((p) => p !== newest).sort((a, b) => a.year - b.year);
  const seen = new Set<string>();
  const stops: YearStop[] = [];
  const add = (stop: YearStop): void => {
    if (seen.has(stop.key)) return;
    seen.add(stop.key);
    stops.push(stop);
  };
  input.plans.forEach((p, i) => {
    const year = p.years ?? p.label.replace(/ plan$/, '');
    add({ key: p.sourceId, layer: { kind: 'plan', sourceId: p.sourceId }, year, label: PLAN_LABEL, announce: `Now showing ${p.planName}`, sortYear: firstYear(year) + i * 1e-6 });
  });
  for (const p of thenPhotos) {
    add({
      key: `photo:${p.id}`,
      layer: { kind: 'photo', photoId: p.id },
      year: String(p.year),
      label: PHOTO_LABEL,
      announce: `Now showing the ${p.year} aerial photograph${p.approximate ? ', placed approximately' : ''}`,
      sortYear: p.year + 0.5,
    });
  }
  stops.sort((a, b) => a.sortYear - b.sortYear);
  add({
    key: 'today',
    layer: { kind: 'today' },
    year: TODAY_YEAR,
    label: newest ? PHOTO_LABEL : OUTLINES_LABEL,
    announce: newest ? `Now showing the ${newest.year} aerial photograph of today` : "Now showing today's building outlines and lot lines",
    sortYear: Number.POSITIVE_INFINITY,
  });
  return { stops, todayPhoto: newest, thenPhotos };
}

/** The stop the row starts on: the first plan, or the first stop when the lot has no plan. */
export const defaultStop = (stops: readonly YearStop[]): YearStop | undefined => stops.find((s) => s.layer.kind === 'plan') ?? stops[0];

/**
 * The layer the lantern lens shows over the chosen year (requirement 13.5): today's picture for a plan or the 1939
 * photograph, the first plan when Today is chosen. Never the chosen layer itself. Null when Today is chosen and
 * the lot has no plan. It is a layer of the years row, so it is never an imagined view.
 */
export function lensLayerFor(chosen: StopLayer, stops: readonly YearStop[]): StopLayer | null {
  if (chosen.kind !== 'today') return { kind: 'today' };
  return stops.find((s) => s.layer.kind === 'plan')?.layer ?? null;
}

/** The label on the lens rim: "today", or the plan's or photograph's year. */
export function lensLabel(layer: StopLayer, stops: readonly YearStop[]): string {
  if (layer.kind === 'today') return 'today';
  return stops.find((s) => layerKey(s.layer) === layerKey(layer))?.year ?? '';
}

// ---------- the caption under the view ----------

const textSlot = (text: string): Slot => ({ text, numbers: text.match(/\d+/g) ?? [] });

export type FrameShown = { kind: 'plan'; years: string } | { kind: 'photo'; year: number; approximate: boolean } | { kind: 'today'; photoYear: number | null };

/**
 * The one line under the frame (requirement 11.3, 13.7): what is on screen, in plain words. "The 1911 plan, as
 * digitized." "1939 aerial photograph, City of Toronto, placed approximately." "2025 aerial photograph, City of
 * Toronto." "Today's building outlines and lot lines, City of Toronto." With `underneath` ("Show today underneath"
 * or, from Today, "Show the plan underneath" is on) it begins "Showing today underneath." or "Showing the plan
 * underneath." Built with the sentence builder so the years are in its pack.
 */
export function frameCaption(shown: FrameShown, underneath: false | 'today' | 'plan' = false): Sentence {
  const lead: Slot = underneath === 'today' ? words('Showing today underneath. ') : underneath === 'plan' ? words('Showing the plan underneath. ') : words('');
  if (shown.kind === 'plan') return sentence`${lead}The ${textSlot(shown.years)} plan, as digitized.`;
  if (shown.kind === 'photo') {
    return shown.approximate
      ? sentence`${lead}${num(shown.year)} aerial photograph, City of Toronto, placed approximately.`
      : sentence`${lead}${num(shown.year)} aerial photograph, City of Toronto.`;
  }
  return shown.photoYear === null ? sentence`${lead}Today's building outlines and lot lines, City of Toronto.` : sentence`${lead}${num(shown.photoYear)} aerial photograph, City of Toronto.`;
}

/** The sentence that goes with an imagined picture wherever it is on screen (rule 1). */
export const imaginedLine = (planName: string): Sentence => sentence`Imagined from ${textSlot(planName)}. Not a photograph.`;

/** The City's caveat for the 1939 photograph, written on the frame beside the lot outline. */
export const APPROXIMATE_NOTE = 'The 1939 photograph is placed approximately.';

/** The street caption from the index, or a plain line when it holds a word this site does not print. */
export function streetCaption(view: Pick<ImaginedView, 'street'>): string {
  const c = view.street?.caption ?? '';
  return c !== '' && findBannedWords(c).length === 0 ? c : 'A view imagined from the plan.';
}
