import { describe, expect, it } from 'vitest';
import { createRng } from '../../../src/behavior/rng';

describe('createRng', () => {
  it('produces the same stream for the same seed', () => {
    const first = createRng(1337);
    const second = createRng(1337);

    const firstStream = Array.from({ length: 12 }, () => first.next());
    const secondStream = Array.from({ length: 12 }, () => second.next());

    expect(firstStream).toEqual(secondStream);
  });

  it('keeps values inside [0, 1)', () => {
    const rng = createRng(7);
    for (let index = 0; index < 100; index += 1) {
      expect(rng.next()).toBeGreaterThanOrEqual(0);
      expect(rng.next()).toBeLessThan(1);
    }
  });

  it('returns inclusive integers between the requested bounds', () => {
    const rng = createRng(11);
    for (let index = 0; index < 100; index += 1) {
      const value = rng.intBetween(3, 5);
      expect(value).toBeGreaterThanOrEqual(3);
      expect(value).toBeLessThanOrEqual(5);
    }
  });
});
