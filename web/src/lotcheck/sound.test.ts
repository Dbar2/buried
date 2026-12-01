import { describe, expect, it } from 'vitest';
import { soundDefault } from './sound';

describe('soundDefault', () => {
  it('is on by default, off under reduced motion, and a stored choice wins', () => {
    expect(soundDefault(null, false)).toBe(true);
    expect(soundDefault(null, true)).toBe(false);
    expect(soundDefault('on', true)).toBe(true);
    expect(soundDefault('off', false)).toBe(false);
    expect(soundDefault('nonsense', false)).toBe(true);
  });
});
