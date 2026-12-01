import fc from 'fast-check';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { findBannedWords } from '../evidence';
import { TAG_TEXT, WATCHMAN } from './copy';
import type { LotTag } from './copy';
import { dismiss, DISMISSED_KEY, idleDue, IDLE_MS, isDismissed, SCROLL_FOLD_PX, scrollFolds, SLIP_MS, SLIP_START, slipReduce, watchmanLine } from './watchman';
import type { Situation } from './watchman';
import { Watchman } from './WatchmanFigure';
import { NotFoundPage } from './NotFoundPage';

describe('the slip folds on a scroll on the Result (session 061)', () => {
  it('folds only past 200 px from where it opened, either way', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 5000 }), fc.integer({ min: -3000, max: 3000 }), (base, d) => {
        expect(scrollFolds(base, base + d)).toBe(Math.abs(d) > SCROLL_FOLD_PX);
      }),
    );
  });

  it('a scroll folds an open slip without holding back the next line', () => {
    const folded = slipReduce(SLIP_START, 'scroll');
    expect(folded.open).toBe(false);
    expect(folded.suppressed).toBe(false);
    expect(slipReduce(folded, 'line').open).toBe(true);
    expect(slipReduce(folded, 'scroll')).toBe(folded);
  });
});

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

describe('the speech slip folding and unfolding', () => {
  it('starts unfolded, folds on the timer, and a tap unfolds the last line again', () => {
    let s = SLIP_START;
    expect(s.open).toBe(true);
    expect(SLIP_MS).toBe(7000);
    s = slipReduce(s, 'timeout');
    expect(s).toEqual({ open: false, suppressed: false, again: true });
    s = slipReduce(s, 'tap');
    expect(s).toEqual({ open: true, suppressed: false, again: true });
  });

  it('a new line unfolds a folded slip', () => {
    const folded = slipReduce(SLIP_START, 'timeout');
    expect(slipReduce(folded, 'line').open).toBe(true);
  });

  it('using the picture on a phone folds it at once, and a new line then waits for a tap', () => {
    let s = slipReduce(SLIP_START, 'use');
    expect(s.open).toBe(false);
    expect(s.suppressed).toBe(true);
    s = slipReduce(s, 'line');
    expect(s.open).toBe(false);
    s = slipReduce(s, 'tap');
    expect(s.open).toBe(true);
    expect(s.suppressed).toBe(false);
    // And after the tap a new line unfolds by itself again.
    expect(slipReduce(slipReduce(s, 'timeout'), 'line').open).toBe(true);
  });

  it('a timeout while it is already folded changes nothing', () => {
    const folded = slipReduce(SLIP_START, 'timeout');
    expect(slipReduce(folded, 'timeout')).toBe(folded);
  });
});

describe('the unknown-route page', () => {
  it('has the watchman large above the heading, his line under it and the button, and no corner watchman', () => {
    const html = renderToStaticMarkup(<NotFoundPage />);
    expect(html).not.toContain('data-testid="lc-watchman"');
    expect(html).not.toContain('lc-slip');
    const at = (needle: string) => html.indexOf(needle);
    expect(at('lc-lost-figure')).toBeGreaterThan(-1);
    expect(at('lc-lost-figure')).toBeLessThan(at('<h1>'));
    expect(at('<h1>')).toBeLessThan(at('lc-lost-line'));
    expect(at('lc-lost-line')).toBeLessThan(at('lc-notfound-home'));
    expect(html).toContain('This address leads nowhere.');
    expect(html).toContain('Nothing down this hole. Back to the street?');
    expect(html).toContain('Back to the street');
    expect(findBannedWords(html.replace(/<[^>]+>/g, ' '))).toEqual([]);
  });
});

describe('the watchman on screen', () => {
  it('is the ghost as a button named "The watchman: show the hint", beside a slip that is a polite status line with a 44 px close button', () => {
    const html = renderToStaticMarkup(<Watchman line={WATCHMAN.landing} />);
    expect(html).toMatch(/<button[^>]*aria-label="The watchman: show the hint"[^>]*>\s*<img/);
    expect(html).toContain('aria-expanded="true"');
  });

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

  it('carries the link he is given (a page that has one)', () => {
    const html = renderToStaticMarkup(<Watchman line={WATCHMAN.notFound} action={<a href="/">Back to the street</a>} />);
    expect(html).toContain('<a href="/">Back to the street</a>');
  });
});
