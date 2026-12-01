import { describe, expect, it } from 'vitest';
import { isSoft } from './navigate';

const at = (url: string) => {
  const u = new URL(url, 'https://buried.example');
  return { pathname: u.pathname, search: u.search };
};

describe('in-place navigation between the lot check pages (session 061)', () => {
  it('moves in place between the Landing, the map and the Result', () => {
    expect(isSoft(at('/'), at('/lot/5451729'))).toBe(true);
    expect(isSoft(at('/map'), at('/lot/5451729'))).toBe(true);
    expect(isSoft(at('/lot/5451729'), at('/#dig'))).toBe(true);
    expect(isSoft(at('/lot/5451729'), at('/map?lot=5451729'))).toBe(true);
    expect(isSoft(at('/place?lot=5451729'), at('/map'))).toBe(true);
  });

  it('loads every other page in full', () => {
    expect(isSoft(at('/'), at('/sources'))).toBe(false);
    expect(isSoft(at('/lot/1'), at('/report?lot=1&print=1'))).toBe(false);
    expect(isSoft(at('/how'), at('/'))).toBe(false);
    expect(isSoft(at('/'), at('/block'))).toBe(false);
    expect(isSoft(at('/'), at('/?era=1911'))).toBe(false);
    expect(isSoft(at('/map'), at('/studio'))).toBe(false);
  });
});
