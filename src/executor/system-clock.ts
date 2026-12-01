import { type CancellationToken, CancelledError } from '../shared/cancellation';
import type { Clock } from '../shared/clock';
import type { Disposable } from '../shared/disposable';

/** Real-time clock whose waits are cancelled immediately on request. */
export class SystemClock implements Clock {
  /** Waits for `durationMs`, rejecting promptly when the token is cancelled. */
  public async sleep(durationMs: number, token: CancellationToken): Promise<void> {
    if (token.isCancellationRequested) {
      throw new CancelledError();
    }
    if (durationMs <= 0) {
      return;
    }

    await new Promise<void>((resolve, reject) => {
      let subscription: Disposable = { dispose: () => undefined };
      const finish = (error?: Error): void => {
        clearTimeout(timer);
        subscription.dispose();
        if (error !== undefined) {
          reject(error);
        } else {
          resolve();
        }
      };

      const timer = setTimeout(() => finish(), durationMs);
      subscription = token.onCancellation(() => finish(new CancelledError()));
    });
  }
}
