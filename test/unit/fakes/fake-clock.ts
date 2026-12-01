import { type CancellationToken, CancelledError } from '../../../src/shared/cancellation';
import type { Clock } from '../../../src/shared/clock';

/** Records requested delays without waiting in real time. */
export class FakeClock implements Clock {
  /** Durations passed to `sleep`, in order. */
  public readonly delaysMs: number[] = [];

  /** Records the delay and honours an already-requested cancellation. */
  public async sleep(durationMs: number, token: CancellationToken): Promise<void> {
    this.delaysMs.push(durationMs);
    if (token.isCancellationRequested) {
      throw new CancelledError();
    }
  }
}
