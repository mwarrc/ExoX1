/** Smallest executable unit produced by the compiler. */
export type MicroStep =
  /** Opens or creates a document before typing into it. */
  | { readonly kind: 'openFile'; readonly path: string; readonly create: boolean }
  /** Types one character after the attached delay. */
  | { readonly kind: 'key'; readonly char: string; readonly delayMs: number }
  /** Waits before the next step. */
  | { readonly kind: 'wait'; readonly durationMs: number };
