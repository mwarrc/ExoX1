import { describe, expect, it } from 'vitest';
import { personas } from '../../../src/behavior/personas';
import { createRng } from '../../../src/behavior/rng';
import { compileScript } from '../../../src/script/compiler';
import { parseScript } from '../../../src/script/loader';

const script = parseScript(
  '{"version":1,"seed":7,"actions":[{"op":"type","text":"ab\\n"},{"op":"think","ms":[100,200]}]}',
);

function compile(): ReturnType<typeof compileScript> {
  return compileScript({ script, persona: personas.careful, rng: createRng(script.seed ?? 7) });
}

describe('compileScript', () => {
  it('emits keys, punctuation pauses, and think waits in order', () => {
    expect(compile().map((step) => step.kind)).toEqual(['key', 'key', 'key', 'wait', 'wait']);
  });

  it('is deterministic for the same script and seed', () => {
    expect(compile()).toEqual(compile());
  });

  it('honours per-action persona and seed overrides', () => {
    const overridden = parseScript(
      '{"version":1,"actions":[{"op":"type","text":"hi","persona":"fast-sloppy","seed":99}]}',
    );

    const steps = compileScript({
      script: overridden,
      persona: personas.careful,
      rng: createRng(1),
    });

    expect(steps).toHaveLength(2);
    expect(steps[0]).toMatchObject({ kind: 'key', char: 'h' });
  });

  it('compiles split opens and editor switches in order', () => {
    const switching = parseScript(
      '{"version":1,"actions":[' +
        '{"op":"openFile","path":"a.ts"},' +
        '{"op":"openFile","path":"b.ts","split":true},' +
        '{"op":"focusEditor","path":"a.ts"}' +
        ']}',
    );

    const steps = compileScript({
      script: switching,
      persona: personas.careful,
      rng: createRng(1),
    });

    expect(steps).toEqual([
      { kind: 'openFile', path: 'a.ts', create: true, split: false },
      { kind: 'openFile', path: 'b.ts', create: true, split: true },
      { kind: 'focusEditor', path: 'a.ts' },
    ]);
  });
});
