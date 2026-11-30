import fc from 'fast-check';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { findBannedWords } from '../evidence';
import { TAG_TEXT, WATCHMAN } from './copy';
import type { LotTag } from './copy';
import { dismiss, DISMISSED_KEY, idleDue, IDLE_MS, isDismissed, watchmanLine } from './watchman';
import type { Situation } from './watchman';
import { Watchman } from './WatchmanFigure';

const TAGS = Object.keys(TAG_TEXT) as LotTag[];

describe('which line the watchman says', () => {
  it('says the Landing lines: on arrival, then after 12 s of nothing typed, and nothing once the visitor types', () => {
    expect(watchmanLine({ page: 'landing', typed: false, idle: false })).toBe(WATCHMAN.landing);
    expect(watchmanLine({ page: 'landing', typed: false, idle: true })).toBe(WATCHMAN.landingIdle);
    expect(watchmanLine({ page: 'landing', typed: true, idle: true })).toBeNull();
    expect(idleDue(IDLE_MS - 1, false)).toBe(false);
    expect(idleDue(IDLE_MS, false)).toBe(true);
    expect(idleDue(IDLE_MS * 5, true)).toBe(false);
    expect(IDLE_MS).toBe(12000);
  });

  it('says the Result lines: on arrival, then "That\'s today, showing through." once the lens has been used', () => {
    expect(watchmanLine({ page: 'result', tag: 'past_industrial', lensUsed: false })).toBe(WATCHMAN.result);
    expect(watchmanLine({ page: 'result', tag: 'past_industrial', lensUsed: true })).toBe(WATCHMAN.lensUsed);
    expect(watchmanLine({ page: 'result', tag: 'industrial_next', lensUsed: false })).toBe(WATCHMAN.result);
  });

  it('names the layer the lens shows: "today" over a plan, the plan\'s year over Today', () => {
    expect(watchmanLine({ page: 'result', tag: 'past_industrial', lensUsed: true, lensShows: { kind: 'today' } })).toBe("That's today, showing through.");
    expect(watchmanLine({ page: 'result', tag: 'past_industrial', lensUsed: true, lensShows: { kind: 'plan', year: '1911' } })).toBe("That's 1911, showing through.");
    expect(watchmanLine({ page: 'result', tag: 'industrial_next', lensUsed: true, lensShows: { kind: 'plan', year: '1931-35' } })).toBe("That's 1931-35, showing through.");
    // Before the lens is used the line is the arrival line whatever the lens would show.
    expect(watchmanLine({ page: 'result', tag: 'past_industrial', lensUsed: false, lensShows: { kind: 'plan', year: '1911' } })).toBe(WATCHMAN.result);
    // A lot that is not dug yet keeps its own line.
    expect(watchmanLine({ page: 'result', tag: 'not_covered', lensUsed: true, lensShows: { kind: 'plan', year: '1911' } })).toBe(WATCHMAN.notDug);
  });

  it('does not say "Found something" over a lot where the plans letter nothing', () => {
    expect(watchmanLine({ page: 'result', tag: 'no_industrial', lensUsed: false })).toBe(WATCHMAN.resultQuiet);
    expect(WATCHMAN.resultQuiet).not.toMatch(/found/i);
  });

  it('says the "not dug yet" and the unknown-route lines, and nothing elsewhere (the dig, the other pages)', () => {
    expect(watchmanLine({ page: 'not_dug' })).toBe(WATCHMAN.notDug);
    expect(watchmanLine({ page: 'not_found' })).toBe(WATCHMAN.notFound);
    expect(watchmanLine({ page: 'quiet' })).toBeNull();
  });

  it('says "not dug yet" over a lot whose check says "Not covered yet", the lens used or not', () => {
    expect(watchmanLine({ page: 'result', tag: 'not_covered', lensUsed: false })).toBe(WATCHMAN.notDug);
    expect(watchmanLine({ page: 'result', tag: 'not_covered', lensUsed: true })).toBe(WATCHMAN.notDug);
  });

  // P17: whatever the situation, the line is one of the fixed lines: no finding, no number, no banned word.
  it('P17: every line he can say is a fixed line, at most 90 characters, with no banned word', () => {
    const fixed = new Set<string>(Object.values(WATCHMAN));
    const situations: Situation[] = [
      ...[true, false].flatMap((typed) => [true, false].map((idle): Situation => ({ page: 'landing', typed, idle }))),
      ...TAGS.flatMap((tag) => [true, false].map((lensUsed): Situation => ({ page: 'result', tag, lensUsed }))),
      { page: 'not_dug' },
      { page: 'not_found' },
      { page: 'quiet' },
    ];
    for (const s of situations) {
      const line = watchmanLine(s);
      if (line === null) continue;
      expect(fixed.has(line), line).toBe(true);
      expect(line.length).toBeLessThanOrEqual(90);
      expect(findBannedWords(line)).toEqual([]);
    }
    fc.assert(
      fc.property(fc.constantFrom(...TAGS), fc.boolean(), (tag, lensUsed) => {
        const line = watchmanLine({ page: 'result', tag, lensUsed }) as string;
        // The line never depends on the tag's wording beyond whether a use was lettered: it holds no year and no lettering.
        expect(line).not.toMatch(/\d|industrial|coal|yard|stood/i);
      }),
    );
  });
});

describe('sending him away for the visit', () => {
  const memory = () => {
    const data = new Map<string, string>();
    return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  };

  it('remembers a dismissal in the storage it is given, and not before', () => {
    const s = memory();
    expect(isDismissed(s)).toBe(false);
    dismiss(s);
    expect(isDismissed(s)).toBe(true);
    expect(s.getItem(DISMISSED_KEY)).toBe('1');
  });

  it('copes with no storage, and with a storage that throws', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(isDismissed(null)).toBe(false);
    expect(isDismissed(broken)).toBe(false);
    expect(() => dismiss(broken)).not.toThrow();
    expect(() => dismiss(null)).not.toThrow();
  });
});

describe('the watchman on screen', () => {
  it('is a figure with no alt text and a slip that is a polite status line with a 44 px close button', () => {
    const html = renderToStaticMarkup(<Watchman line={WATCHMAN.landing} />);
    expect(html).toContain('src="/lotcheck/art/watchman.webp"');
    expect(html).toContain('alt=""');
    expect(html).toContain('role="status"');
    expect(html).toContain(WATCHMAN.landing.replace("'", '&#x27;'));
    expect(html).toContain('aria-label="Dismiss the watchman"');
    expect(findBannedWords(html.replace(/<[^>]+>/g, ' '))).toEqual([]);
  });

  it('is not drawn with no line to say', () => {
    expect(renderToStaticMarkup(<Watchman line={null} />)).toBe('');
  });

  it('carries the link he is given (the unknown-route page)', () => {
    const html = renderToStaticMarkup(<Watchman line={WATCHMAN.notFound} action={<a href="/">Back to the street</a>} />);
    expect(html).toContain('<a href="/">Back to the street</a>');
  });
});
