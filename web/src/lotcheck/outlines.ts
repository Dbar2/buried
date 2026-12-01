/**
 * What the two outlines in the then-and-now frame are (spec 08 requirement 15). Pure.
 *
 * The solid outline is the lot today. The dashed one is where a plan letters the use the record sheet is about:
 * the uses on the lot for "HERE STOOD", the near use the verdict names for "NEXT DOOR STOOD". The legend sentence
 * is chosen from that same relation, so the picture and the record cannot disagree (P19).
 */
import { listOf, sentence, words } from '../report/sentence';
import type { Sentence, Slot } from '../report/sentence';
import type { LotCheck, PlanRow } from './lotCheck';

type CheckOf = Extract<LotCheck, { kind: 'check' }>;

export const LOT_CHIP = 'Your lot today';
export const LEGEND_LOT = 'Your lot today, from the City of Toronto’s property lines';
export const LEGEND_ON = "The dashed area is where the plan shows it. It overlaps your lot, so the record says 'on this lot'.";
export const LEGEND_NEAR = "The dashed area is where the plan shows it. It does not reach your lot, so the record says 'next to this lot'.";
export const TODAY_BUILDINGS = "Today's buildings are in the photograph under step 2.";

export type StoodGroup = {
  /** A stable key: the lettering it quotes, or "" when it is not quoted. */
  key: string;
  featureIds: string[];
  /** The plans that letter it, earliest first ("1911", "1931-35"). */
  years: string[];
  /** "Where the 1911 plan letters “Coal & Wood Yard”". */
  chip: Sentence;
};

export type OutlineLegend = {
  /** The record's relation for the dashed outline, or null when there is none to draw. */
  relation: 'on' | 'near' | null;
  stood: StoodGroup[];
  /** The legend's sentence, or null when there is no dashed outline. */
  sentence: Sentence | null;
};

const yearSlot = (y: string): Slot => ({ text: y, numbers: y.match(/\d+/g) ?? [] });

/** The relation the record sheet states, from its tag. */
export function recordRelation(tag: CheckOf['verdict']['tag']): 'on' | 'near' | null {
  if (tag === 'past_industrial' || tag === 'past_use') return 'on';
  if (tag === 'industrial_next') return 'near';
  return null;
}

export function outlineLegend(check: CheckOf): OutlineLegend {
  const relation = recordRelation(check.verdict.tag);
  if (relation === null) return { relation: null, stood: [], sentence: null };
  const nearIds = new Set(check.verdict.triggers.filter((t) => t.relation.kind === 'near').map((t) => t.featureId));
  const rows = check.rows.filter((r): r is PlanRow => r.kind === 'plan');
  const groups = new Map<string, { head: Sentence | null; featureIds: string[]; years: string[] }>();
  for (const row of rows) {
    for (const line of row.lines) {
      const wanted = relation === 'on' ? line.relation.kind === 'on' : line.relation.kind === 'near' && nearIds.has(line.featureId);
      if (!wanted) continue;
      const key = line.head?.text ?? '';
      const g = groups.get(key) ?? { head: line.head, featureIds: [], years: [] };
      if (!g.featureIds.includes(line.featureId)) g.featureIds.push(line.featureId);
      if (!g.years.includes(row.yearLabel)) g.years.push(row.yearLabel);
      groups.set(key, g);
    }
  }
  const stood: StoodGroup[] = [...groups.entries()]
    .filter(([, g]) => g.years.length > 0)
    .map(([key, g]) => {
      const plans = g.years.length === 1 ? 'plan letters' : 'plans letter';
      const what: Slot = g.head ? { text: `“${g.head.text}”`, verbatim: g.head.pack.verbatim, numbers: g.head.pack.numbers } : words('a use');
      return { key, featureIds: g.featureIds, years: g.years, chip: sentence`Where the ${listOf(g.years.map(yearSlot))} ${words(plans)} ${what}` };
    });
  if (stood.length === 0) return { relation: null, stood: [], sentence: null };
  // One dashed area: the use the record sheet is about (its inscription's lettering), so the picture shows one thing.
  const leadKey = check.verdict.inscription.name?.text;
  const lead = stood.find((g) => g.key === leadKey) ?? (stood[0] as StoodGroup);
  return { relation, stood: [lead], sentence: sentence`${words(relation === 'on' ? LEGEND_ON : LEGEND_NEAR)}` };
}

/** Step 1's line under the verdict: "Today's lot: 2A, 2B, 2C and 2D Percy St. Today's buildings are in the photograph under step 2." */
export function todayLotLine(title: Sentence): Sentence {
  const address: Slot = { text: title.text, numbers: title.pack.numbers, ids: title.pack.ids, verbatim: title.pack.verbatim };
  return sentence`Today's lot: ${address}. ${words(TODAY_BUILDINGS)}`;
}
