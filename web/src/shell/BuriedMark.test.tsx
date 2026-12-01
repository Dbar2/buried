import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BuriedMark, MARK_PATHS } from './BuriedMark';

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

describe('the mark (requirement 19)', () => {
  it('draws the lantern, the strata, the buried square and the flame, the flame in --lantern and nothing else coloured', () => {
    const html = renderToStaticMarkup(<BuriedMark size={28} />);
    for (const d of Object.values(MARK_PATHS)) expect(html).toContain(d);
    expect(html).toContain('fill="var(--lantern)"');
    expect(html.match(/var\(--lantern\)/g)).toHaveLength(1);
    expect(html).not.toMatch(/#[0-9a-f]{3,6}/i);
  });

  it('the favicon and the plain SVG in docs/brand carry the same paths', () => {
    for (const file of ['../../public/favicon.svg', '../../../docs/brand/buried-mark.svg']) {
      const svg = read(file);
      for (const d of Object.values(MARK_PATHS)) expect(svg, file).toContain(d);
    }
  });
});
