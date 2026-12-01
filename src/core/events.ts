import type { Disposable } from '../shared/disposable';
import type { RunState } from './run-state';

/** Notification published as the run progresses. */
export interface RunEvent {
  /** Current lifecycle state. */
  readonly state: RunState;
  /** Human-readable progress description. */
  readonly message: string;
  /** Number of completed micro-steps, when known. */
  readonly completedSteps?: number;
  /** Total number of micro-steps, when known. */
  readonly totalSteps?: number;
}

/** Callback registered with an event bus. */
export type EventListener<TEvent> = (event: TEvent) => void;

/** Minimal typed publish/subscribe bus for UI telemetry. */
export class EventBus<TEvent> implements Disposable {
  private readonly listeners = new Set<EventListener<TEvent>>();

  /** Registers a listener and returns its subscription. */
  public on(listener: EventListener<TEvent>): Disposable {
    this.listeners.add(listener);
    return {
      dispose: () => {
        this.listeners.delete(listener);
      },
    };
  }

  /** Publishes an event to all current listeners. */
  public emit(event: TEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  /** Removes every listener. */
  public dispose(): void {
    this.listeners.clear();
  }
}
