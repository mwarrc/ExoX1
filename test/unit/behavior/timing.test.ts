import { describe, expect, it } from 'vitest';
import { personas } from '../../../src/behavior/personas';
import type { Rng } from '../../../src/behavior/rng';
import { computeKeystrokeDelay, computePauseAfterChar } from '../../../src/behavior/timing';

const fixedRng: Rng = {
  next: () => 0.5,
  between: (min, max) => (min + max) / 2,
  intBetween: (min, max) => Math.floor((min + max) / 2),
  normal: () => 0,
};

describe('computeKeystrokeDelay', () => {
  it('clamps delays to the persona bounds', () => {
    const persona = {
      ...personas.careful,
      delayMu: Math.log(100000),
      minDelayMs: 20,
      maxDelayMs: 100,
    };

    const delayMs = computeKeystrokeDelay(undefined, 'a', persona, fixedRng);

    expect(delayMs).toBe(100);
  });

  it('types common digraphs faster than uncommon pairs', () => {
    const fastDelayMs = computeKeystrokeDelay('e', 'r', personas.careful, fixedRng);
    const slowDelayMs = computeKeystrokeDelay('z', 'x', personas.careful, fixedRng);

    expect(fastDelayMs).toBeLessThan(slowDelayMs);
  });

  it('slows symbol characters', () => {
    const letterDelayMs = computeKeystrokeDelay(undefined, 'a', personas.careful, fixedRng);
    const symbolDelayMs = computeKeystrokeDelay(undefined, '{', personas.careful, fixedRng);

    expect(symbolDelayMs).toBeGreaterThan(letterDelayMs);
  });
});

describe('computePauseAfterChar', () => {
  it('pauses after a newline', () => {
    expect(computePauseAfterChar('\n', personas.careful, fixedRng)).toBeGreaterThan(0);
  });

  it('does not pause after an ordinary letter', () => {
    expect(computePauseAfterChar('a', personas.careful, fixedRng)).toBe(0);
  });
});
