/** Parameter set controlling typing rhythm and realism for one persona. */
export interface Persona {
  /** Human-readable persona name. */
  readonly name: string;
  /** Mean of the log-normal inter-key delay distribution. */
  readonly delayMu: number;
  /** Standard deviation of the log-normal inter-key delay distribution. */
  readonly delaySigma: number;
  /** Lower bound for a single inter-key delay in milliseconds. */
  readonly minDelayMs: number;
  /** Upper bound for a single inter-key delay in milliseconds. */
  readonly maxDelayMs: number;
  /** Multiplier applied to all delays; 1 is the persona's natural speed. */
  readonly speedMultiplier: number;
  /** Delay multiplier for symbol, bracket, and shifted keys. */
  readonly symbolMultiplier: number;
  /** Base pause after a newline, in milliseconds. */
  readonly newlinePauseMs: number;
  /** Base pause after statement punctuation, in milliseconds. */
  readonly punctuationPauseMs: number;
  /** Probability of introducing a typo; consumed by the M2 typo engine. */
  readonly typoRate: number;
}

/** Built-in persona presets. */
export const personas = {
  careful: {
    name: 'careful',
    delayMu: Math.log(115),
    delaySigma: 0.38,
    minDelayMs: 35,
    maxDelayMs: 900,
    speedMultiplier: 1,
    symbolMultiplier: 1.25,
    newlinePauseMs: 420,
    punctuationPauseMs: 210,
    typoRate: 0.01,
  },
  'fast-sloppy': {
    name: 'fast-sloppy',
    delayMu: Math.log(62),
    delaySigma: 0.5,
    minDelayMs: 18,
    maxDelayMs: 700,
    speedMultiplier: 1,
    symbolMultiplier: 1.15,
    newlinePauseMs: 170,
    punctuationPauseMs: 80,
    typoRate: 0.09,
  },
  'live-coding-demo': {
    name: 'live-coding-demo',
    delayMu: Math.log(95),
    delaySigma: 0.55,
    minDelayMs: 30,
    maxDelayMs: 1400,
    speedMultiplier: 1,
    symbolMultiplier: 1.3,
    newlinePauseMs: 600,
    punctuationPauseMs: 300,
    typoRate: 0.03,
  },
} as const satisfies Record<string, Persona>;

/** Names of the built-in personas. */
export type PersonaName = keyof typeof personas;

/** Resolves a persona by name, falling back to `careful` for unknown values. */
export function getPersona(name: string): Persona {
  return personas[name as PersonaName] ?? personas.careful;
}

/** Applies a global speed multiplier to a persona without mutating it. */
export function withSpeedMultiplier(persona: Persona, speedMultiplier: number): Persona {
  return { ...persona, speedMultiplier };
}
