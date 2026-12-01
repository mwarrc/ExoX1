import { type Persona, getPersona, withSpeedMultiplier } from '../behavior/personas';
import { type Rng, createRng } from '../behavior/rng';
import { computeKeystrokeDelay, computePauseAfterChar } from '../behavior/timing';
import type { MicroStep } from './micro-step';
import type { GhostScript } from './schema';

/** Inputs required to compile a validated script into micro-steps. */
export interface CompileOptions {
  /** Validated script. */
  readonly script: GhostScript;
  /** Active persona parameters. */
  readonly persona: Persona;
  /** Seeded random source. */
  readonly rng: Rng;
}

/** Expands a script into a deterministic sequence of micro-steps. */
export function compileScript(options: CompileOptions): readonly MicroStep[] {
  const steps: MicroStep[] = [];
  let previousChar: string | undefined;

  for (const action of options.script.actions) {
    const persona =
      action.persona === undefined
        ? options.persona
        : withSpeedMultiplier(getPersona(action.persona), options.persona.speedMultiplier);
    const rng = action.seed === undefined ? options.rng : createRng(action.seed);

    switch (action.op) {
      case 'openFile':
        steps.push({
          kind: 'openFile',
          path: action.path,
          create: action.create,
          split: action.split,
        });
        previousChar = undefined;
        break;
      case 'focusEditor':
        steps.push({ kind: 'focusEditor', path: action.path });
        previousChar = undefined;
        break;
      case 'type':
        for (const char of action.text) {
          steps.push({
            kind: 'key',
            char,
            delayMs: computeKeystrokeDelay(previousChar, char, persona, rng),
          });
          const pauseMs = computePauseAfterChar(char, persona, rng);
          if (pauseMs > 0) {
            steps.push({ kind: 'wait', durationMs: pauseMs });
          }
          previousChar = char;
        }
        break;
      case 'think': {
        const [minMs, maxMs] = action.ms;
        steps.push({ kind: 'wait', durationMs: rng.intBetween(minMs, maxMs) });
        break;
      }
      default:
        assertNever(action);
    }
  }

  return steps;
}

function assertNever(value: never): never {
  throw new Error(`Unhandled action: ${JSON.stringify(value)}`);
}
