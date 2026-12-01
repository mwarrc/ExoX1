import { randomBytes } from 'node:crypto';
import * as vscode from 'vscode';
import type { EventBus, RunEvent } from '../core/events';
import { RunState } from '../core/run-state';
import { type Disposable, DisposableStore } from '../shared/disposable';
import type { Logger } from '../shared/logger';
import { renderPanelHtml } from './panel-html';
import { type PanelSettings, parsePanelMessage } from './panel-messages';
import type { RecentScript } from './recent-scripts';

/** Callbacks the control panel uses to drive runs and persist settings. */
export interface ControlPanelPorts {
  /** Run lifecycle notifications. */
  readonly events: EventBus<RunEvent>;
  /** Diagnostic sink. */
  readonly logger: Logger;
  /** Reads the currently effective settings. */
  readonly getSettings: () => PanelSettings;
  /** Persists settings to the active configuration target. */
  readonly saveSettings: (settings: PanelSettings) => Promise<void>;
  /** Describes where saved settings are written, for the panel footer. */
  readonly getSettingsTargetLabel: () => string;
  /** Returns recently used scripts, newest first. */
  readonly getRecentScripts: () => readonly RecentScript[];
  /** Opens the script picker and starts a run. */
  readonly runScript: () => Promise<void>;
  /** Runs the script selected in the active editor. */
  readonly runSelection: () => Promise<void>;
  /** Runs a previously used script selected from the recent list. */
  readonly runRecentScript: (uri: string) => Promise<void>;
  /** Clears the persisted recent-script list. */
  readonly clearRecentScripts: () => Promise<void>;
  /** Pauses the active run. */
  readonly pause: () => void;
  /** Resumes a paused run. */
  readonly resume: () => void;
  /** Stops the active run. */
  readonly stop: () => void;
}

/** Snapshot of progress shown in the panel. */
interface PanelSnapshot {
  readonly state: RunState;
  readonly completedSteps: number;
  readonly totalSteps: number;
}

/** Webview document messages sent from the extension host. */
type PanelOutboundMessage =
  | {
      readonly type: 'state';
      readonly state: RunState;
      readonly completedSteps: number;
      readonly totalSteps: number;
      readonly settings: PanelSettings;
      readonly targetLabel: string;
      readonly statusText: string;
      readonly recentScripts: readonly RecentScript[];
    }
  | {
      readonly type: 'notice';
      readonly text: string;
      readonly level: 'info' | 'error';
    };

/** Activity-bar view with run controls, live progress, and editable settings. */
export class ControlPanel implements vscode.WebviewViewProvider, Disposable {
  /** View id contributed in package.json. */
  public static readonly viewType = 'exo1x.controlPanel';

  private readonly store = new DisposableStore();
  private viewStore: DisposableStore | undefined;
  private view: vscode.WebviewView | undefined;
  private snapshot: PanelSnapshot = {
    state: RunState.Stopped,
    completedSteps: 0,
    totalSteps: 0,
  };

  /** Subscribes to run events and configuration changes. */
  public constructor(private readonly ports: ControlPanelPorts) {
    this.store.add(ports.events.on((event) => this.handleRunEvent(event)));
    this.store.add(
      vscode.workspace.onDidChangeConfiguration((event) => {
        if (event.affectsConfiguration('ghosttype')) {
          this.postState();
        }
      }),
    );
  }

  /** Creates the webview document and wires its message channel. */
  public resolveWebviewView(view: vscode.WebviewView): void {
    this.viewStore?.dispose();
    this.viewStore = new DisposableStore();
    this.view = view;

    view.webview.options = { enableScripts: true };
    view.webview.html = renderPanelHtml({
      nonce: randomBytes(16).toString('hex'),
      cspSource: view.webview.cspSource,
    });

    this.viewStore.add(
      view.webview.onDidReceiveMessage((message: unknown) => {
        // NOTE: message handling is asynchronous; failures are reported in the panel.
        void this.handleMessage(message);
      }),
    );
    this.viewStore.add(
      view.onDidDispose(() => {
        if (this.view === view) {
          this.view = undefined;
        }
        this.viewStore?.dispose();
        this.viewStore = undefined;
      }),
    );
  }

  /** Releases subscriptions and view listeners. */
  public dispose(): void {
    this.viewStore?.dispose();
    this.viewStore = undefined;
    this.view = undefined;
    this.store.dispose();
  }

  private handleRunEvent(event: RunEvent): void {
    this.snapshot = {
      state: event.state,
      completedSteps: event.completedSteps ?? this.snapshot.completedSteps,
      totalSteps: event.totalSteps ?? this.snapshot.totalSteps,
    };
    this.postState();
  }

  private async handleMessage(message: unknown): Promise<void> {
    const parsed = parsePanelMessage(message);
    if (parsed === undefined) {
      this.ports.logger.log('warn', 'Ignored an invalid Exo1X control panel message');
      if (isSaveSettingsMessage(message)) {
        this.postNotice('Could not save settings: check the seed and speed values.', 'error');
      }
      return;
    }

    switch (parsed.type) {
      case 'ready':
        this.postState();
        break;
      case 'runScript':
        await this.runPanelAction(() => this.ports.runScript());
        break;
      case 'runSelection':
        await this.runPanelAction(() => this.ports.runSelection());
        break;
      case 'runRecentScript':
        await this.runPanelAction(() => this.ports.runRecentScript(parsed.uri));
        break;
      case 'clearRecentScripts':
        if (await this.runPanelAction(() => this.ports.clearRecentScripts())) {
          this.postNotice('Recent scripts cleared.', 'info');
        }
        break;
      case 'pause':
        this.ports.pause();
        break;
      case 'resume':
        this.ports.resume();
        break;
      case 'stop':
        this.ports.stop();
        break;
      case 'saveSettings':
        await this.saveSettings(parsed.settings);
        break;
    }
  }

  private async runPanelAction(action: () => Promise<void>): Promise<boolean> {
    try {
      await action();
      return true;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      this.ports.logger.log('error', 'Exo1X panel action failed', { message });
      this.postNotice(message, 'error');
      return false;
    } finally {
      this.postState();
    }
  }

  private async saveSettings(settings: PanelSettings): Promise<void> {
    try {
      await this.ports.saveSettings(settings);
      this.postNotice('Settings saved.', 'info');
      this.postState();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      this.ports.logger.log('error', 'Failed to save Exo1X settings', { message });
      this.postNotice(`Could not save settings: ${message}`, 'error');
    }
  }

  private postState(): void {
    if (this.view === undefined) {
      return;
    }

    const message: PanelOutboundMessage = {
      type: 'state',
      state: this.snapshot.state,
      completedSteps: this.snapshot.completedSteps,
      totalSteps: this.snapshot.totalSteps,
      settings: this.ports.getSettings(),
      targetLabel: this.ports.getSettingsTargetLabel(),
      statusText: describeState(this.snapshot),
      recentScripts: this.ports.getRecentScripts(),
    };
    // NOTE: postMessage is fire-and-forget; a disposed webview has no recovery path.
    void this.view.webview.postMessage(message);
  }

  private postNotice(text: string, level: 'info' | 'error'): void {
    if (this.view === undefined) {
      return;
    }

    const message: PanelOutboundMessage = { type: 'notice', text, level };
    // NOTE: postMessage is fire-and-forget; a disposed webview has no recovery path.
    void this.view.webview.postMessage(message);
  }
}

/** Formats the panel status line for the current snapshot. */
function describeState(snapshot: PanelSnapshot): string {
  const progress =
    snapshot.totalSteps > 0 ? ` (${snapshot.completedSteps}/${snapshot.totalSteps})` : '';

  switch (snapshot.state) {
    case RunState.Running:
      return `Running${progress}`;
    case RunState.Paused:
      return `Paused${progress}`;
    case RunState.Stopped:
    case RunState.Idle:
      return 'Ready';
  }
}

/** Reports whether an untrusted message claims to be a settings save. */
function isSaveSettingsMessage(input: unknown): boolean {
  return (
    typeof input === 'object' && input !== null && 'type' in input && input.type === 'saveSettings'
  );
}
