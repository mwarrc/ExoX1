import type { MicroStep } from '../script/micro-step';
import { type CancellationToken, CancelledError } from '../shared/cancellation';
import type { Clock } from '../shared/clock';
import type { Logger } from '../shared/logger';
import type { EditorPort } from './editor-port';
import type { EventBus, RunEvent } from './events';
import type { Session } from './session';

/** Collaborators supplied to the scheduler by the composition root. */
export interface SchedulerPorts {
  /** Editor adapter used for document actions. */
  readonly editor: EditorPort;
  /** Cancellable time source. */
  readonly clock: Clock;
  /** Application logger. */
  readonly logger: Logger;
  /** Run lifecycle owner. */
  readonly session: Session;
  /** Telemetry bus for the UI. */
  readonly events: EventBus<RunEvent>;
}

/** Executes compiled micro-steps with cancellation and pause support. */
export class ActionScheduler {
  private readonly ports: SchedulerPorts;

  /** Creates a scheduler from its injected ports. */
  public constructor(ports: SchedulerPorts) {
    this.ports = ports;
  }

  /** Executes every step in order, stopping promptly on cancellation. */
  public async run(steps: readonly MicroStep[], token: CancellationToken): Promise<void> {
    this.ports.logger.log('info', 'Starting Exo1X run', { stepCount: steps.length });

    for (const [index, step] of steps.entries()) {
      if (token.isCancellationRequested) {
        throw new CancelledError();
      }
      await this.ports.session.waitWhilePaused(token);
      await this.executeStep(step, token);
      this.ports.events.emit({
        state: this.ports.session.state,
        message: 'step completed',
        completedSteps: index + 1,
        totalSteps: steps.length,
      });
    }

    this.ports.logger.log('info', 'Exo1X run completed', { stepCount: steps.length });
  }

  private async executeStep(step: MicroStep, token: CancellationToken): Promise<void> {
    switch (step.kind) {
      case 'openFile':
        await this.ports.editor.openFile({
          path: step.path,
          create: step.create,
          split: step.split,
        });
        break;
      case 'focusEditor':
        await this.ports.editor.focusEditor(step.path);
        break;
      case 'key':
        if (step.delayMs > 0) {
          await this.ports.clock.sleep(step.delayMs, token);
        }
        await this.ports.editor.typeChar(step.char);
        break;
      case 'wait':
        await this.ports.clock.sleep(step.durationMs, token);
        break;
      default:
        assertNever(step);
    }
  }
}

function assertNever(value: never): never {
  throw new Error(`Unhandled micro-step: ${JSON.stringify(value)}`);
}
