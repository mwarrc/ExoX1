import { describe, expect, it } from 'vitest';
import { SystemClock } from '../../../src/executor/system-clock';
import { CancellationTokenSource, CancelledError } from '../../../src/shared/cancellation';

describe('SystemClock', () => {
  it('rejects a pending wait immediately when the token is cancelled', async () => {
    const source = new CancellationTokenSource();
    const pending = new SystemClock().sleep(60_000, source.token);

    source.cancel();

    await expect(pending).rejects.toBeInstanceOf(CancelledError);
  });

  it('rejects immediately when cancellation happened before the wait', async () => {
    const source = new CancellationTokenSource();
    source.cancel();

    await expect(new SystemClock().sleep(60_000, source.token)).rejects.toBeInstanceOf(
      CancelledError,
    );
  });
});
