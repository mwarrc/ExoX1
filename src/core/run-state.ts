/** Lifecycle states of one Exo1X run. */
export enum RunState {
  /** No run has started. */
  Idle = 'idle',
  /** Steps are executing. */
  Running = 'running',
  /** Execution is held until resumed. */
  Paused = 'paused',
  /** Execution has ended or was stopped. */
  Stopped = 'stopped',
}

/** Reports whether a run may move from one state to another. */
export function canTransition(from: RunState, to: RunState): boolean {
  switch (from) {
    case RunState.Idle:
      return to === RunState.Running || to === RunState.Stopped;
    case RunState.Running:
      return to === RunState.Paused || to === RunState.Stopped;
    case RunState.Paused:
      return to === RunState.Running || to === RunState.Stopped;
    case RunState.Stopped:
      return false;
    default:
      return false;
  }
}
