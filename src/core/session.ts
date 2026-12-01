import {
  type CancellationToken,
  CancellationTokenSource,
  CancelledError,
} from '../shared/cancellation';
import type { Disposable } from '../shared/disposable';
import { RunState, canTransition } from './run-state';

interface PauseWaiter {
  resolve(): void;
  reject(error: Error): void;
}

/** Error raised when an invalid lifecycle transition is requested. */
export class SessionStateError extends Error {
  /** Stable error code for logging and tests. */
  public readonly code = 'E_SESSION_STATE';

  /** Creates a lifecycle error describing the attempted transition. */
  public constructor(from: RunState, to: RunState) {
    super(`Cannot move a run from ${from} to ${to}.`);
    this.name = 'SessionStateError';
  }
}

/** Owns the lifecycle of one run: start, pause, resume, and stop. */
export class Session implements Disposable {
  private current: RunState = RunState.Idle;
  private cancellation = new CancellationTokenSource();
  private readonly pauseWaiters = new Set<PauseWaiter>();

  /** Returns the current lifecycle state. */
  public get state(): RunState {
    return this.current;
  }

  /** Returns whether the run is actively executing. */
  public get isRunning(): boolean {
    return this.current === RunState.Running;
  }

  /** Returns whether the run is paused. */
  public get isPaused(): boolean {
    return this.current === RunState.Paused;
  }

  /** Starts the run and returns the token that cancels it. */
  public start(): CancellationToken {
    this.transitionTo(RunState.Running);
    this.cancellation = new CancellationTokenSource();
    return this.cancellation.token;
  }

  /** Holds execution before the next micro-step. */
  public pause(): void {
    if (this.current === RunState.Running) {
      this.transitionTo(RunState.Paused);
    }
  }

  /** Releases execution and resolves all pause waiters. */
  public resume(): void {
    if (this.current !== RunState.Paused) {
      return;
    }
    this.transitionTo(RunState.Running);
    for (const waiter of [...this.pauseWaiters]) {
      waiter.resolve();
    }
  }

  /** Cancels the run and rejects all pause waiters. */
  public stop(): void {
    if (this.current === RunState.Stopped) {
      return;
    }
    this.transitionTo(RunState.Stopped);
    this.cancellation.cancel();
    for (const waiter of [...this.pauseWaiters]) {
      waiter.reject(new CancelledError());
    }
  }

  /** Waits until the run is resumed or cancelled. */
  public async waitWhilePaused(token: CancellationToken): Promise<void> {
    if (this.current !== RunState.Paused) {
      return;
    }
    if (token.isCancellationRequested) {
      throw new CancelledError();
    }

    await new Promise<void>((resolve, reject) => {
      let subscription: Disposable = { dispose: () => undefined };
      const waiter: PauseWaiter = {
        resolve: () => {
          subscription.dispose();
          resolve();
        },
        reject: (error: Error) => {
          subscription.dispose();
          reject(error);
        },
      };
      this.pauseWaiters.add(waiter);
      subscription = token.onCancellation(() => {
        if (this.pauseWaiters.delete(waiter)) {
          waiter.reject(new CancelledError());
        }
      });
    });
  }

  /** Cancels the run and releases listeners. */
  public dispose(): void {
    this.stop();
    this.cancellation.dispose();
    this.pauseWaiters.clear();
  }

  private transitionTo(target: RunState): void {
    if (!canTransition(this.current, target)) {
      throw new SessionStateError(this.current, target);
    }
    this.current = target;
  }
}
