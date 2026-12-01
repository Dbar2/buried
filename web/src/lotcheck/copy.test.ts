import { describe, expect, it } from 'vitest';
import { checkSentence, findBannedWords, INDUSTRIAL_ENTRIES } from '../evidence';
import type { SourceRegistry } from '../evidence';
import { makeSource, P1911, P1935 } from '../evidence/testing/fixtures';
import { ALL_FIXED_COPY, countsAsIndustrial, coverageSentences, coverageText, LEDGER_LEAD, ledgerMessage, lensUsedPlan, plansSlot, WATCHMAN, WATCHMAN_EXAMPLE, YEARS } from './copy';

describe('lot check copy', () => {
  it('has no banned word in any fixed string', () => {
    for (const text of ALL_FIXED_COPY) expect(findBannedWords(text), text).toEqual([]);
  });

  it('writes the coverage line from the registry, with its years in the fact pack', () => {
    const registry: SourceRegistry = {
      schema_version: '1.1.0',
      sources: [
        makeSource(P1935, 1931, 1935),
        makeSource(P1911, 1911, 1914),
        makeSource('fip_v3_1911_232', 1911, 1914),
        makeSource('aerial_1947_x', 1947, 1947, { type: 'aerial_photograph' }),
      ],
    };
    expect(coverageText(registry)).toBe('Covered so far: one block of Toronto. Plans of 1911-14 and 1931-35.');
    for (const s of coverageSentences(registry)) expect(checkSentence(s.text, s.pack)).toEqual({ ok: true });
  });

  it('says what a matched use counts as, in words a visitor understands', () => {
    expect(countsAsIndustrial('coal')).toBe('The word "coal" is on our industrial list.');
    expect(countsAsIndustrial('machine shop')).toBe('The words "machine shop" are on our industrial list.');
    for (const entry of INDUSTRIAL_ENTRIES) expect(findBannedWords(countsAsIndustrial(entry)), entry).toEqual([]);
  });

  // P17: the watchman says what to do next. No banned word, at most 90 characters, no finding.
  it('P17: every watchman line is short, has no banned word and states no finding', () => {
    const lines = Object.values(WATCHMAN);
    // Seven from session 057, three from session 060 (the dig at rest, the map, the map's fog), one from session 062
    // (the map unrolling).
    expect(lines.length).toBe(11);
    for (const line of lines) {
      expect(line.length, line).toBeLessThanOrEqual(90);
      expect(findBannedWords(line), line).toEqual([]);
      // No year, no tag word, no lettered use of the evidence.
      expect(line.replace(WATCHMAN_EXAMPLE, ''), line).not.toMatch(/\d/);
      expect(line, line).not.toMatch(/industrial|coal|yard|stood|lettered|recorded|plan\b/i);
    }
    for (const entry of INDUSTRIAL_ENTRIES) for (const line of lines) expect(line.toLowerCase().includes(entry), `${entry} in ${line}`).toBe(false);
  });

  it('P17: the line that names a plan holds only that plan\'s own year label, is short and has no banned word', () => {
    for (const year of ['1911', '1931-35', '1947']) {
      const line = lensUsedPlan(year);
      expect(line.length).toBeLessThanOrEqual(90);
      expect(findBannedWords(line), line).toEqual([]);
      expect(line.match(/\d+(-\d+)?/g)).toEqual([year]);
      expect(line, line).not.toMatch(/industrial|coal|yard|stood|lettered|recorded|plan\b/i);
    }
    expect(lensUsedPlan('1911')).toBe("That's 1911, showing through.");
  });

  it('gives the exact lines the brief asks for', () => {
    expect(WATCHMAN.landing).toBe("Evening. Type an address, or pick a lot that glows. I'll hold the lantern.");
    expect(WATCHMAN.landingIdle).toBe('Not sure? Try 2A Percy St.');
    expect(WATCHMAN.result).toBe('Found something. Step through the years, then hold my lantern over the picture.');
    expect(WATCHMAN.lensUsed).toBe("That's today, showing through.");
    expect(WATCHMAN.notDug).toBe("My spade hasn't reached this far. One block so far, and I'm only one ghost.");
    expect(WATCHMAN.notFound).toBe('Nothing down this hole. Back to the street?');
  });

  it('P18: the ledger message names the example, ends with it, and has no banned word', () => {
    expect(ledgerMessage(WATCHMAN_EXAMPLE)).toBe('Nobody by that name in my ledger. I only haunt one block so far: try 2A Percy St.');
    expect(ledgerMessage(WATCHMAN_EXAMPLE).startsWith(LEDGER_LEAD)).toBe(true);
    expect(findBannedWords(ledgerMessage(WATCHMAN_EXAMPLE))).toEqual([]);
  });

  it('words the years row and the instruction as the brief gives them', () => {
    expect(YEARS.instruction).toBe('Step through the years. Hold the lantern over the picture to see what stands there today.');
    expect(YEARS.instructionToday).toBe('Hold the lantern over the picture to see what stood here.');
    expect(YEARS.showToday).toBe('Show today underneath');
  });

  it('names plans by their plain years, once each', () => {
    const a = makeSource(P1911, 1911, 1914);
    const b = makeSource(P1935, 1931, 1935);
    expect(plansSlot([a, b], true).text).toBe('The 1911 and 1931-35 plans');
    expect(plansSlot([a, a]).text).toBe('the 1911 plan');
  });
});
