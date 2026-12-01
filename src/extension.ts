import * as vscode from 'vscode';
import { EventBus, type RunEvent } from './core/events';
import { RunController } from './core/run-controller';
import { SystemClock } from './executor/system-clock';
import { VscodeEditor } from './executor/vscode-editor';
import { VscodeWorkspace } from './executor/vscode-workspace';
import { parseScript } from './script/loader';
import { type Disposable, DisposableStore } from './shared/disposable';
import { OutputChannelLogger } from './ui/output-channel-logger';
import { StatusBarManager } from './ui/statusbar';

let runtime: ExtensionRuntime | undefined;

/** Registers Exo1X commands when VS Code activates the extension. */
export function activate(context: vscode.ExtensionContext): void {
  runtime = new ExtensionRuntime(context);
}

/** Stops any active run and releases extension resources. */
export function deactivate(): void {
  runtime?.dispose();
  runtime = undefined;
}

class ExtensionRuntime implements Disposable {
  private readonly store = new DisposableStore();
  private readonly logger: OutputChannelLogger;
  private readonly controller: RunController;

  public constructor(context: vscode.ExtensionContext) {
    this.logger = this.store.add(new OutputChannelLogger('Exo1X'));
    const events = this.store.add(new EventBus<RunEvent>());
    this.store.add(new StatusBarManager(events));

    const config = vscode.workspace.getConfiguration('ghosttype');
    this.controller = this.store.add(
      new RunController({
        clock: new SystemClock(),
        logger: this.logger,
        events,
        workspace: new VscodeWorkspace(context.globalStorageUri.fsPath),
        settings: {
          persona: config.get<string>('persona', 'careful'),
          seed: config.get<number>('seed', 1337),
          speedMultiplier: config.get<number>('speedMultiplier', 1),
        },
        createEditor: (rootPath: string) => new VscodeEditor(rootPath),
      }),
    );

    this.registerCommands();
  }

  public dispose(): void {
    this.store.dispose();
  }

  private registerCommands(): void {
    this.store.add(
      vscode.commands.registerCommand('ghosttype.runScript', async () => this.runScript()),
    );
    this.store.add(
      vscode.commands.registerCommand('ghosttype.runSelection', async () => this.runSelection()),
    );
    this.store.add(
      vscode.commands.registerCommand('ghosttype.pause', () => this.controller.pause()),
    );
    this.store.add(
      vscode.commands.registerCommand('ghosttype.resume', () => this.controller.resume()),
    );
    this.store.add(vscode.commands.registerCommand('ghosttype.stop', () => this.controller.stop()));
    this.store.add(
      vscode.commands.registerCommand('ghosttype.pickPersona', async () => this.pickPersona()),
    );
    this.store.add(
      vscode.commands.registerCommand('ghosttype.recordStart', async () =>
        this.showPlanned('Recording'),
      ),
    );
    this.store.add(
      vscode.commands.registerCommand('ghosttype.recordStop', async () =>
        this.showPlanned('Recording'),
      ),
    );
    this.store.add(
      vscode.commands.registerCommand('ghosttype.openPanel', async () =>
        this.showPlanned('Control panel'),
      ),
    );
  }

  private async runScript(): Promise<void> {
    const picked = await vscode.window.showOpenDialog({
      canSelectMany: false,
      openLabel: 'Run Exo1X script',
      filters: { 'Exo1X script': ['ghost.json', 'json'] },
    });
    const scriptUri = picked?.[0];
    if (scriptUri === undefined) {
      return;
    }
    const bytes = await vscode.workspace.fs.readFile(scriptUri);
    await this.runSource(new TextDecoder().decode(bytes));
  }

  private async runSelection(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    if (editor === undefined || editor.selection.isEmpty) {
      await vscode.window.showWarningMessage('Exo1X: Select a script in the editor first.');
      return;
    }
    await this.runSource(editor.document.getText(editor.selection));
  }

  private async runSource(source: string): Promise<void> {
    try {
      await this.controller.run(parseScript(source));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.log('error', 'Exo1X command failed', { message });
      await vscode.window.showErrorMessage(`Exo1X: ${message}`);
    }
  }

  private async pickPersona(): Promise<void> {
    const choice = await vscode.window.showQuickPick(
      ['careful', 'fast-sloppy', 'live-coding-demo'],
      { placeHolder: 'Choose an Exo1X persona' },
    );
    if (choice === undefined) {
      return;
    }
    await vscode.workspace
      .getConfiguration('ghosttype')
      .update('persona', choice, vscode.ConfigurationTarget.Workspace);
  }

  private async showPlanned(feature: string): Promise<void> {
    await vscode.window.showInformationMessage(
      `Exo1X: ${feature} is planned for a later milestone.`,
    );
  }
}
