/** Deterministic pseudo-random source used by every behavior decision. */
export interface Rng {
  /** Returns the next value in `[0, 1)`. */
  next(): number;

  /** Returns a value in `[min, max)`. */
  between(min: number, max: number): number;

  /** Returns an integer in `[min, max]`. */
  intBetween(min: number, max: number): number;

  /** Returns a standard-normal value via the Box–Muller transform. */
  normal(): number;
}

/**
 * Creates a seeded mulberry32 random source.
 *
 * The same seed always produces the same stream; no behavior code may use
 * `Math.random`.
 */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  let spareNormal: number | undefined;

  const next = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    between: (min: number, max: number): number => min + next() * (max - min),
    intBetween: (min: number, max: number): number => min + Math.floor(next() * (max - min + 1)),
    normal: (): number => {
      if (spareNormal !== undefined) {
        const value = spareNormal;
        spareNormal = undefined;
        return value;
      }
      const first = Math.max(next(), Number.EPSILON);
      const second = next();
      const magnitude = Math.sqrt(-2 * Math.log(first));
      spareNormal = magnitude * Math.sin(2 * Math.PI * second);
      return magnitude * Math.cos(2 * Math.PI * second);
    },
  };
}
