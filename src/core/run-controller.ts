import { getPersona, withSpeedMultiplier } from '../behavior/personas';
import { createRng } from '../behavior/rng';
import { compileScript } from '../script/compiler';
import type { GhostScript } from '../script/schema';
import { CancelledError } from '../shared/cancellation';
import type { Clock } from '../shared/clock';
import type { Disposable } from '../shared/disposable';
import type { Logger } from '../shared/logger';
import type { EditorPort } from './editor-port';
import type { EventBus, RunEvent } from './events';
import { RunState } from './run-state';
import { ActionScheduler } from './scheduler';
import { Session } from './session';
import type { WorkspacePort } from './workspace-port';

/** User settings that affect how a run is compiled. */
export interface RunSettings {
  /** Persona used when a script does not specify one. */
  readonly persona: string;
  /** Seed used when a script does not specify one. */
  readonly seed: number;
  /** Global multiplier applied to the persona's delays. */
  readonly speedMultiplier: number;
}

/** Collaborators supplied by the composition root. */
export interface RunControllerPorts {
  /** Cancellable time source. */
  readonly clock: Clock;
  /** Application logger. */
  readonly logger: Logger;
  /** Telemetry bus for the UI. */
  readonly events: EventBus<RunEvent>;
  /** Workspace sandbox provider. */
  readonly workspace: WorkspacePort;
  /** Reads the current run settings when a run starts. */
  readonly getSettings: () => RunSettings;
  /** Creates an editor adapter for the selected run root. */
  readonly createEditor: (rootPath: string) => EditorPort;
}

interface ActiveRun {
  readonly session: Session;
  readonly completion: Promise<void>;
}

/** Owns the current run and exposes pause, resume, and stop to the UI. */
export class RunController implements Disposable {
  private active: ActiveRun | undefined;

  /** Creates a controller from its injected ports. */
  public constructor(private readonly ports: RunControllerPorts) {}

  /** Compiles and executes a validated script, replacing any active run. */
  public async run(script: GhostScript): Promise<void> {
    this.stop();

    const settings = this.ports.getSettings();
    const personaName = script.persona ?? settings.persona;
    const persona = withSpeedMultiplier(getPersona(personaName), settings.speedMultiplier);
    const seed = script.seed ?? settings.seed;
    const steps = compileScript({ script, persona, rng: createRng(seed) });
    const rootPath = await this.ports.workspace.createRoot(script.workspace);

    const session = new Session();
    const scheduler = new ActionScheduler({
      editor: this.ports.createEditor(rootPath),
      clock: this.ports.clock,
      logger: this.ports.logger,
      session,
      events: this.ports.events,
    });
    const token = session.start();
    this.ports.events.emit({
      state: RunState.Running,
      message: 'run started',
      completedSteps: 0,
      totalSteps: steps.length,
    });
    const completion = scheduler
      .run(steps, token)
      .then(
        () => this.ports.logger.log('info', 'Exo1X run finished'),
        (error: unknown) => this.handleRunError(error),
      )
      .finally(() => this.finishRun(session));

    this.active = { session, completion };
    await completion;
  }

  /** Pauses the active run before the next micro-step. */
  public pause(): void {
    this.active?.session.pause();
  }

  /** Resumes a paused run. */
  public resume(): void {
    this.active?.session.resume();
  }

  /** Cancels the active run. */
  public stop(): void {
    this.active?.session.stop();
  }

  /** Returns the active run's state, or `Stopped` when idle. */
  public get state(): RunState {
    return this.active?.session.state ?? RunState.Stopped;
  }

  /** Stops the active run when the extension is deactivated. */
  public dispose(): void {
    this.stop();
  }

  private handleRunError(error: unknown): void {
    if (error instanceof CancelledError) {
      this.ports.logger.log('info', 'Exo1X run stopped');
      return;
    }
    const message = error instanceof Error ? error.message : String(error);
    this.ports.logger.log('error', 'Exo1X run failed', { message });
    throw error;
  }

  private finishRun(session: Session): void {
    if (session.state !== RunState.Stopped) {
      session.stop();
    }
    this.ports.events.emit({ state: RunState.Stopped, message: 'run finished' });
    session.dispose();
    if (this.active?.session === session) {
      this.active = undefined;
    }
  }
}
