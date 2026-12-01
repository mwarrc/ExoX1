import { randomUUID } from 'node:crypto';
import path from 'node:path';
import * as vscode from 'vscode';
import type { WorkspacePort, WorkspaceScope } from '../core/workspace-port';
import { CancelledError } from '../shared/cancellation';

/** Creates scratch run folders and asks before editing a real workspace. */
export class VscodeWorkspace implements WorkspacePort {
  private readonly storageRoot: string;

  /** Creates a workspace adapter rooted in the extension's global storage. */
  public constructor(storageRoot: string) {
    this.storageRoot = storageRoot;
  }

  /** Returns a fresh scratch folder, or the approved current workspace folder. */
  public async createRoot(scope: WorkspaceScope): Promise<string> {
    if (scope === 'scratch') {
      const root = path.join(this.storageRoot, 'runs', randomUUID());
      await vscode.workspace.fs.createDirectory(vscode.Uri.file(root));
      return root;
    }
    return this.requireCurrentWorkspace();
  }

  private async requireCurrentWorkspace(): Promise<string> {
    const folder = vscode.workspace.workspaceFolders?.[0];
    if (folder === undefined) {
      throw new Error('The script requires a current workspace, but no folder is open.');
    }
    const choice = await vscode.window.showWarningMessage(
      'Exo1X will type into the currently open workspace. Continue?',
      { modal: true },
      'Continue',
    );
    if (choice !== 'Continue') {
      throw new CancelledError('Current-workspace run was not approved.');
    }
    return folder.uri.fsPath;
  }
}
