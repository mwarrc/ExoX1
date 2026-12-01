/** Represents a resource that must be released explicitly. */
export interface Disposable {
  /** Releases the resource. Calling this more than once must be safe. */
  dispose(): void;
}

/** Collects disposables and releases them in reverse registration order. */
export class DisposableStore implements Disposable {
  private readonly items: Disposable[] = [];

  /** Registers a disposable and returns it for convenient assignment. */
  public add<TDisposable extends Disposable>(item: TDisposable): TDisposable {
    this.items.push(item);
    return item;
  }

  /** Releases every registered disposable and clears the store. */
  public dispose(): void {
    for (const item of [...this.items].reverse()) {
      item.dispose();
    }
    this.items.length = 0;
  }
}
