import type { Disposable } from './disposable';

/** Observes cancellation requests from an owned {@link CancellationTokenSource}. */
export interface CancellationToken {
  /** Whether cancellation has been requested. */
  readonly isCancellationRequested: boolean;

  /** Registers a listener that runs once if cancellation is requested. */
  onCancellation(listener: () => void): Disposable;
}

/** Error thrown when an operation observes a cancellation request. */
export class CancelledError extends Error {
  /** Stable error code for logging and tests. */
  public readonly code = 'E_CANCELLED';

  /** Creates a cancellation error. */
  public constructor(message = 'The operation was cancelled.') {
    super(message);
    this.name = 'CancelledError';
  }
}

/** Owns a cancellation token and broadcasts cancellation to its listeners. */
export class CancellationTokenSource implements Disposable {
  private isRequested = false;
  private readonly listeners = new Set<() => void>();
  private readonly tokenValue: CancellationToken;

  /** Creates an un-cancelled source with a stable token. */
  public constructor() {
    const source = this;
    this.tokenValue = {
      get isCancellationRequested(): boolean {
        return source.isRequested;
      },
      onCancellation(listener: () => void): Disposable {
        if (source.isRequested) {
          listener();
          return { dispose: () => undefined };
        }
        source.listeners.add(listener);
        return {
          dispose: () => {
            source.listeners.delete(listener);
          },
        };
      },
    };
  }

  /** Returns the token handed to cancellable operations. */
  public get token(): CancellationToken {
    return this.tokenValue;
  }

  /** Requests cancellation and notifies every listener exactly once. */
  public cancel(): void {
    if (this.isRequested) {
      return;
    }
    this.isRequested = true;
    for (const listener of this.listeners) {
      listener();
    }
    this.listeners.clear();
  }

  /** Releases listener registrations without requesting cancellation. */
  public dispose(): void {
    this.listeners.clear();
  }
}

/** Token for operations that are never cancelled, such as integration setup. */
export const neverCancelledToken: CancellationToken = {
  isCancellationRequested: false,
  onCancellation: () => ({ dispose: () => undefined }),
};
