import * as vscode from 'vscode';
import type { EventBus, RunEvent } from '../core/events';
import { RunState } from '../core/run-state';
import { type Disposable, DisposableStore } from '../shared/disposable';

/** Status-bar controls: an idle run button, run progress, pause/resume, and stop. */
export class StatusBarManager implements Disposable {
  private readonly store = new DisposableStore();
  private readonly runItem: vscode.StatusBarItem;
  private readonly progressItem: vscode.StatusBarItem;
  private readonly pauseItem: vscode.StatusBarItem;
  private readonly stopItem: vscode.StatusBarItem;
  private lastState: RunState = RunState.Idle;

  /** Creates items and subscribes to run events. */
  public constructor(events: EventBus<RunEvent>) {
    this.runItem = this.createItem('Exo1X run');
    this.runItem.command = 'ghosttype.runScript';
    this.runItem.text = '$(play) Exo1X: Run';
    this.runItem.tooltip = 'Run a recent Exo1X script or browse for one';
    this.progressItem = this.createItem('Exo1X progress');
    this.pauseItem = this.createItem('Exo1X pause or resume');
    this.stopItem = this.createItem('Exo1X stop');
    this.stopItem.command = 'ghosttype.stop';
    this.stopItem.text = '$(stop-circle) Exo1X: Stop';
    this.showIdleControls();
    this.store.add(events.on((event) => this.handleRunEvent(event)));
  }

  /** Updates visible controls for one run event. */
  public handleRunEvent(event: RunEvent): void {
    this.lastState = event.state;
    if (event.state === RunState.Stopped) {
      this.showIdleControls();
      this.setContext(false, false);
      return;
    }

    this.runItem.hide();
    const completed = event.completedSteps ?? 0;
    const total = event.totalSteps ?? 0;
    this.progressItem.text = `$(sync~spin) Exo1X: ${completed}/${total}`;
    this.progressItem.show();
    this.stopItem.show();

    if (event.state === RunState.Paused) {
      this.pauseItem.text = '$(play) Resume';
      this.pauseItem.command = 'ghosttype.resume';
    } else {
      this.pauseItem.text = '$(debug-pause) Pause';
      this.pauseItem.command = 'ghosttype.pause';
    }
    this.pauseItem.show();
    this.setContext(event.state === RunState.Running, event.state === RunState.Paused);
  }

  /** Returns the last state seen by the status bar. */
  public get state(): RunState {
    return this.lastState;
  }

  /** Disposes all status-bar items and subscriptions. */
  public dispose(): void {
    this.store.dispose();
    this.setContext(false, false);
  }

  private createItem(name: string): vscode.StatusBarItem {
    const item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    item.name = name;
    return this.store.add(item);
  }

  private showIdleControls(): void {
    this.progressItem.hide();
    this.pauseItem.hide();
    this.stopItem.hide();
    this.runItem.show();
  }

  private setContext(running: boolean, paused: boolean): void {
    // NOTE: setContext is fire-and-forget; there is no actionable failure path here.
    void vscode.commands.executeCommand('setContext', 'ghosttype.running', running);
    void vscode.commands.executeCommand('setContext', 'ghosttype.paused', paused);
  }
}
