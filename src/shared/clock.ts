import type { CancellationToken } from './cancellation';

/** Time source that provides cancellable delays. Injected into all logic. */
export interface Clock {
  /** Waits for the given duration, rejecting with `CancelledError` on cancellation. */
  sleep(durationMs: number, token: CancellationToken): Promise<void>;
}
