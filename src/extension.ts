import * as vscode from 'vscode';
import { EventBus, type RunEvent } from './core/events';
import { RunController } from './core/run-controller';
import { SystemClock } from './executor/system-clock';
import { VscodeEditor } from './executor/vscode-editor';
import { VscodeWorkspace } from './executor/vscode-workspace';
import { parseScript } from './script/loader';
import { personaNameSchema } from './script/schema';
import { type Disposable, DisposableStore } from './shared/disposable';
import { ControlPanel } from './ui/control-panel';
import { OutputChannelLogger } from './ui/output-channel-logger';
import { type PanelSettings, panelSettingsSchema } from './ui/panel-messages';
import type { RecentScript } from './ui/recent-scripts';
import { RecentScriptsStore } from './ui/recent-scripts-store';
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
  private readonly recent: RecentScriptsStore;
  private lastActiveTextEditor: vscode.TextEditor | undefined;

  public constructor(context: vscode.ExtensionContext) {
    this.logger = this.store.add(new OutputChannelLogger('Exo1X'));
    this.recent = new RecentScriptsStore(context.globalState);
    this.lastActiveTextEditor = vscode.window.activeTextEditor;
    this.store.add(
      vscode.window.onDidChangeActiveTextEditor((editor) => {
        if (editor !== undefined) {
          this.lastActiveTextEditor = editor;
        }
      }),
    );
    this.store.add(
      vscode.workspace.onDidCloseTextDocument((document) => {
        if (this.lastActiveTextEditor?.document.uri.toString() === document.uri.toString()) {
          this.lastActiveTextEditor = undefined;
        }
      }),
    );

    const events = this.store.add(new EventBus<RunEvent>());
    this.store.add(new StatusBarManager(events));

    this.controller = this.store.add(
      new RunController({
        clock: new SystemClock(),
        logger: this.logger,
        events,
        workspace: new VscodeWorkspace(context.globalStorageUri.fsPath),
        getSettings: () => this.readSettings(),
        createEditor: (rootPath: string) => new VscodeEditor(rootPath),
      }),
    );

    const panel = this.store.add(
      new ControlPanel({
        events,
        logger: this.logger,
        getSettings: () => this.readSettings(),
        saveSettings: (settings) => this.saveSettings(settings),
        getSettingsTargetLabel: () => this.settingsTargetLabel(),
        getRecentScripts: () => this.recent.all,
        runScript: () => this.runScript(),
        runSelection: () => this.runSelection(),
        runRecentScript: (uri) => this.runRecentScript(uri),
        clearRecentScripts: () => this.recent.clear(),
        pause: () => this.controller.pause(),
        resume: () => this.controller.resume(),
        stop: () => this.controller.stop(),
      }),
    );
    this.store.add(
      vscode.window.registerWebviewViewProvider(ControlPanel.viewType, panel, {
        webviewOptions: { retainContextWhenHidden: true },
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
      vscode.commands.registerCommand('ghosttype.openPanel', async () => {
        await vscode.commands.executeCommand(`${ControlPanel.viewType}.focus`);
      }),
    );
  }

  private async runScript(): Promise<void> {
    const recent = this.recent.all;
    if (recent.length === 0) {
      await this.browseAndRun();
      return;
    }

    type ScriptPickItem = vscode.QuickPickItem & { readonly script?: RecentScript };
    const items: ScriptPickItem[] = recent.map((script) => ({
      label: `$(file-code) ${script.name}`,
      description: script.folder,
      detail: script.uri,
      script,
    }));
    items.push({
      label: '$(folder-opened) Browse for a script...',
      alwaysShow: true,
    });

    const choice = await vscode.window.showQuickPick(items, {
      placeHolder: 'Run a recent Exo1X script or browse',
      matchOnDescription: true,
      matchOnDetail: true,
    });
    if (choice === undefined) {
      return;
    }
    if (choice.script !== undefined) {
      try {
        await this.runRecentScript(choice.script.uri);
      } catch (error: unknown) {
        await this.showRunError(error);
      }
      return;
    }
    await this.browseAndRun();
  }

  private async browseAndRun(): Promise<void> {
    const lastFolder = this.recent.last?.folder;
    const picked = await vscode.window.showOpenDialog({
      canSelectMany: false,
      openLabel: 'Run Exo1X script',
      filters: {
        'Exo1X scripts': ['ghost.json'],
        'All JSON': ['json'],
      },
      ...(lastFolder === undefined ? {} : { defaultUri: vscode.Uri.file(lastFolder) }),
    });
    const scriptUri = picked?.[0];
    if (scriptUri === undefined) {
      return;
    }

    let source: string;
    try {
      source = await this.readScript(scriptUri);
    } catch (error: unknown) {
      await this.showRunError(error);
      return;
    }
    await this.recent.remember(scriptUri);
    await this.runSource(source);
  }

  private async runRecentScript(uri: string): Promise<void> {
    const script = this.recent.find(uri);
    if (script === undefined) {
      throw new Error('That script is no longer in the recent list.');
    }

    const scriptUri = vscode.Uri.parse(script.uri);
    let source: string;
    try {
      source = await this.readScript(scriptUri);
    } catch (error: unknown) {
      await this.recent.remove(script.uri);
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`Could not read ${script.name}: ${detail}`);
    }

    await this.recent.remember(scriptUri);
    await this.runSource(source);
  }

  private async readScript(scriptUri: vscode.Uri): Promise<string> {
    const bytes = await vscode.workspace.fs.readFile(scriptUri);
    return new TextDecoder().decode(bytes);
  }

  private async runSelection(): Promise<void> {
    const editor = this.findSelectionEditor();
    if (editor === undefined) {
      await vscode.window.showWarningMessage('Exo1X: Select a script in an editor first.');
      return;
    }
    if (editor.selection.isEmpty) {
      await vscode.window.showWarningMessage(
        'Exo1X: Select the script text first, then run it. Use Run Script to open a whole script file.',
      );
      return;
    }
    await this.runSource(editor.document.getText(editor.selection));
  }

  private findSelectionEditor(): vscode.TextEditor | undefined {
    const active = vscode.window.activeTextEditor;
    if (active !== undefined && !active.selection.isEmpty) {
      return active;
    }

    if (
      this.lastActiveTextEditor !== undefined &&
      !this.lastActiveTextEditor.document.isClosed &&
      !this.lastActiveTextEditor.selection.isEmpty
    ) {
      return this.lastActiveTextEditor;
    }

    const visibleWithSelection = vscode.window.visibleTextEditors.find(
      (editor) => !editor.document.isClosed && !editor.selection.isEmpty,
    );
    if (visibleWithSelection !== undefined) {
      return visibleWithSelection;
    }

    if (active !== undefined && !active.document.isClosed) {
      return active;
    }

    if (this.lastActiveTextEditor !== undefined && !this.lastActiveTextEditor.document.isClosed) {
      return this.lastActiveTextEditor;
    }

    return undefined;
  }

  private async runSource(source: string): Promise<void> {
    try {
      await this.controller.run(parseScript(source));
    } catch (error: unknown) {
      await this.showRunError(error);
    }
  }

  private async showRunError(error: unknown): Promise<void> {
    const message = error instanceof Error ? error.message : String(error);
    this.logger.log('error', 'Exo1X command failed', { message });
    await vscode.window.showErrorMessage(`Exo1X: ${message}`);
  }

  private async pickPersona(): Promise<void> {
    const choice = await vscode.window.showQuickPick(
      ['careful', 'fast-sloppy', 'live-coding-demo'],
      { placeHolder: 'Choose an Exo1X persona' },
    );
    if (choice === undefined) {
      return;
    }
    const persona = personaNameSchema.safeParse(choice);
    if (!persona.success) {
      return;
    }
    await this.saveSettings({ ...this.readSettings(), persona: persona.data });
  }

  private readSettings(): PanelSettings {
    const configuration = vscode.workspace.getConfiguration('ghosttype');
    const parsed = panelSettingsSchema.safeParse({
      persona: configuration.get('persona'),
      seed: configuration.get('seed'),
      speedMultiplier: configuration.get('speedMultiplier'),
    });
    return parsed.success ? parsed.data : { persona: 'careful', seed: 1337, speedMultiplier: 1 };
  }

  private async saveSettings(settings: PanelSettings): Promise<void> {
    const configuration = vscode.workspace.getConfiguration('ghosttype');
    const target = this.settingsTarget();
    await configuration.update('persona', settings.persona, target);
    await configuration.update('seed', settings.seed, target);
    await configuration.update('speedMultiplier', settings.speedMultiplier, target);
  }

  private settingsTarget(): vscode.ConfigurationTarget {
    const folders = vscode.workspace.workspaceFolders;
    return folders !== undefined && folders.length > 0
      ? vscode.ConfigurationTarget.Workspace
      : vscode.ConfigurationTarget.Global;
  }

  private settingsTargetLabel(): string {
    return this.settingsTarget() === vscode.ConfigurationTarget.Workspace
      ? 'workspace settings'
      : 'user settings';
  }

  private async showPlanned(feature: string): Promise<void> {
    await vscode.window.showInformationMessage(
      `Exo1X: ${feature} is planned for a later milestone.`,
    );
  }
}
