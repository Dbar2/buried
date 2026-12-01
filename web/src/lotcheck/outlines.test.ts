import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { findBannedWords } from '../evidence';
import { fixed } from '../report/sentence';
import * as copy from './copy';
import type { LotTag } from './copy';
import type { LotCheck, PlanRow, UseLine } from './lotCheck';
import { LEGEND_NEAR, LEGEND_ON, outlineLegend, recordRelation, todayLotLine } from './outlines';
import { checkLot, realWorld } from './testing/realWorld';

type CheckOf = Extract<LotCheck, { kind: 'check' }>;

const line = (id: string, head: string | null, near: boolean): UseLine => ({
  featureId: id,
  sourceId: 's',
  text: fixed(head ?? 'A plan letters a use here that this page does not quote.'),
  head: head === null ? null : fixed(head),
  quotable: head !== null,
  relation: near ? { kind: 'near', withinM: 9 } : { kind: 'on' },
  relationText: fixed(near ? 'Near this lot (within 9 m)' : 'On this lot'),
  matched: 'coal',
  cropRef: null,
});

const row = (year: string, lines: UseLine[]): PlanRow => ({ kind: 'plan', sourceId: `fip_${year}`, eraId: year, yearLabel: year, planName: `the ${year} plan`, reviewed: true, lines, sentences: [] });

function fake(tag: LotTag, rows: PlanRow[]): CheckOf {
  const triggers = rows.flatMap((r) => r.lines.map((l) => ({ featureId: l.featureId, sourceId: r.sourceId, planName: r.planName, lettering: l.head?.text ?? null, matched: 'coal', relation: l.relation, positionErrorM: 3, cropRef: null })));
  return { kind: 'check', title: fixed('2A Percy St'), verdict: { tag, tagText: copy.TAG_TEXT[tag], triggers, sentences: [], notClearance: null, inscription: { lead: '', name: null, foot: null } }, rows } as unknown as CheckOf;
}

const tags: LotTag[] = ['past_industrial', 'industrial_next', 'past_use', 'no_industrial'];

describe('outlineLegend (P19)', () => {
  it('the sentence always agrees with the record’s relation', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...tags),
        fc.array(fc.tuple(fc.constantFrom('1911', '1931-35'), fc.array(fc.tuple(fc.option(fc.constantFrom('Coal & Wood Yard', 'Machine Shop'), { nil: null }), fc.boolean()), { maxLength: 4 })), { maxLength: 2 }),
        (tag, spec) => {
          const rows = spec.map(([y, ls], ri) => row(y, ls.map(([h, near], i) => line(`f${ri}_${i}`, h, near))));
          const legend = outlineLegend(fake(tag, rows));
          const rel = recordRelation(tag);
          if (legend.sentence === null) {
            expect(legend.stood).toEqual([]);
            return;
          }
          expect(legend.relation).toBe(rel);
          expect(legend.sentence.text).toBe(rel === 'on' ? LEGEND_ON : LEGEND_NEAR);
          expect(legend.sentence.text.includes("'on this lot'")).toBe(rel === 'on');
          expect(legend.sentence.text.includes("'next to this lot'")).toBe(rel === 'near');
          const byId = new Map(rows.flatMap((r) => r.lines.map((l) => [l.featureId, l])));
          for (const g of legend.stood) {
            expect(g.years.length).toBeGreaterThan(0);
            for (const y of g.years) expect(g.chip.text).toContain(y);
            for (const id of g.featureIds) expect(byId.get(id)?.relation.kind).toBe(rel);
            expect(findBannedWords(g.chip.text)).toEqual([]);
          }
        },
      ),
    );
  });

  it('no dashed outline when nothing is lettered on or next to the lot', () => {
    expect(outlineLegend(fake('no_industrial', [row('1911', [])]))).toEqual({ relation: null, stood: [], sentence: null });
  });

  it('2A Percy St: one dashed area, lettered on both plans', async () => {
    const c = checkLot(await realWorld(), '5451729');
    if (c.kind !== 'check') throw new Error('no check');
    const legend = outlineLegend(c);
    expect(legend.relation).toBe('on');
    expect(legend.stood.map((g) => g.chip.text)).toContain('Where the 1911 and 1931-35 plans letter “Coal & Wood Yard”');
    expect(todayLotLine(c.title).text).toBe("Today's lot: 2A, 2B, 2C and 2D Percy St. Today's buildings are in the photograph under step 2.");
  });
});
