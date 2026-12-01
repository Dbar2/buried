/**
 * The map's lots (spec 08 requirement 17.4, 17.6). Pure.
 *
 * A lot's class on the map comes from the same code as the Landing and the Result: "recorded" is the Landing's own
 * `industrialLots` (tag "Past industrial use recorded"), "next" the lots whose lot check says "Industrial use
 * recorded next to this lot" (written to `public/lotcheck/map-lots.json` by `npm run gen:map-lots`, from
 * `computeLotCheck`, and checked against a fresh run by a test). Every other lot is "none". The wider photographs
 * never decide a class (product.md rule 18).
 */
import { num, sentence } from '../report/sentence';
import type { Sentence } from '../report/sentence';

export type LotClass = 'recorded' | 'next' | 'none';

/** Every lot in exactly one class; recorded wins over next. */
export function lotClasses(lotIds: readonly string[], recorded: ReadonlySet<string>, next: ReadonlySet<string>): Map<string, LotClass> {
  const out = new Map<string, LotClass>();
  for (const id of lotIds) out.set(id, recorded.has(id) ? 'recorded' : next.has(id) ? 'next' : 'none');
  return out;
}

export const countOf = (classes: ReadonlyMap<string, LotClass>, c: LotClass): number => [...classes.values()].filter((v) => v === c).length;

/** "11 lots with something recorded. 168 lots on this block. One block of Toronto so far." */
export function mapCount(recorded: number, total: number): Sentence {
  return sentence`${num(recorded)} ${{ text: recorded === 1 ? 'lot' : 'lots' }} with something recorded. ${num(total)} lots on this block. One block of Toronto so far.`;
}

export const MAP_LOTS_URL = '/lotcheck/map-lots.json';

/**
 * Where the quiet "Not dug yet" labels sit on the fog: beside each side of the covered area's bounding box, `clearM`
 * and then three times that beyond it, those inside the frame, at most `max`. Pure.
 */
export function fogLabelPoints(frame: { width: number; height: number }, covered: { minX: number; minY: number; maxX: number; maxY: number }, clearM = 120, max = 6): Array<[number, number]> {
  // Close round the covered area first (so a label is on screen when the block is), then further out.
  const cx = (covered.minX + covered.maxX) / 2;
  const cy = (covered.minY + covered.maxY) / 2;
  const candidates: Array<[number, number]> = [];
  for (const k of [1, 3]) {
    const d = clearM * k;
    candidates.push([cx, covered.minY - d], [covered.maxX + d, cy], [cx, covered.maxY + d], [covered.minX - d, cy]);
  }
  const inside = ([x, y]: [number, number]) => x > 0 && y > 0 && x < frame.width && y < frame.height;
  return candidates.filter(inside).slice(0, max);
}

/** The committed index: the block's lots and those next to a recorded site. Anything malformed is an empty set. */
export function parseMapLots(raw: unknown): { covered: Set<string>; next: Set<string> } {
  const list = (v: unknown): Set<string> => new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  if (typeof raw !== 'object' || raw === null) return { covered: new Set(), next: new Set() };
  const r = raw as { covered?: unknown; next?: unknown };
  return { covered: list(r.covered), next: list(r.next) };
}
