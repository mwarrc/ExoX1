import type { Persona } from './personas';
import type { Rng } from './rng';

const FAST_DIGRAPHS = new Set(['th', 'er', 'in', 're', 'on', 'an', 'he', 'it', 'at']);
const FAST_DIGRAPH_MULTIPLIER = 0.82;
const PUNCTUATION_CHARACTERS = new Set([';', '{', '}', ')', ',']);
const PAUSE_SPREAD = 0.4;

/** Computes the delay before typing one character, in milliseconds. */
export function computeKeystrokeDelay(
  previousChar: string | undefined,
  nextChar: string,
  persona: Persona,
  rng: Rng,
): number {
  let delayMs =
    Math.exp(persona.delayMu + persona.delaySigma * rng.normal()) * persona.speedMultiplier;

  if (previousChar !== undefined && FAST_DIGRAPHS.has(previousChar + nextChar)) {
    delayMs *= FAST_DIGRAPH_MULTIPLIER;
  }
  if (isSymbolCharacter(nextChar)) {
    delayMs *= persona.symbolMultiplier;
  }

  return clampDelay(delayMs, persona.minDelayMs, persona.maxDelayMs);
}

/** Computes an optional thinking pause after a character, in milliseconds. */
export function computePauseAfterChar(char: string, persona: Persona, rng: Rng): number {
  if (char === '\n') {
    return scaledPause(persona.newlinePauseMs, rng);
  }
  if (PUNCTUATION_CHARACTERS.has(char)) {
    return scaledPause(persona.punctuationPauseMs, rng);
  }
  return 0;
}

function isSymbolCharacter(char: string): boolean {
  return /[^\p{L}\p{N}\s]/u.test(char);
}

function scaledPause(baseMs: number, rng: Rng): number {
  const spread = baseMs * PAUSE_SPREAD;
  return Math.round(rng.between(baseMs - spread, baseMs + spread));
}

function clampDelay(delayMs: number, minDelayMs: number, maxDelayMs: number): number {
  return Math.round(Math.min(maxDelayMs, Math.max(minDelayMs, delayMs)));
}
