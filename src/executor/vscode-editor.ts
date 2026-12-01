import path from 'node:path';
import * as vscode from 'vscode';
import type { EditorPort, OpenFileRequest } from '../core/editor-port';

/** Editor adapter that drives VS Code through its public API. */
export class VscodeEditor implements EditorPort {
  private readonly rootUri: vscode.Uri;

  /** Creates an editor rooted at a scratch or explicitly approved workspace folder. */
  public constructor(rootPath: string) {
    this.rootUri = vscode.Uri.file(rootPath);
  }

  /** Opens a workspace-relative document, optionally in a new split. */
  public async openFile(request: OpenFileRequest): Promise<void> {
    const uri = this.resolveUri(request.path);
    if (request.create) {
      await this.ensureFileExists(uri);
    }
    const document = await vscode.workspace.openTextDocument(uri);
    await vscode.window.showTextDocument(
      document,
      request.split
        ? { preview: false, preserveFocus: false, viewColumn: vscode.ViewColumn.Beside }
        : { preview: false, preserveFocus: false },
    );
  }

  /** Focuses an open document, reusing its existing editor group when possible. */
  public async focusEditor(filePath: string): Promise<void> {
    const uri = this.resolveUri(filePath);
    const document = await vscode.workspace.openTextDocument(uri);
    const viewColumn = this.findViewColumn(uri);
    await vscode.window.showTextDocument(document, {
      preview: false,
      preserveFocus: false,
      ...(viewColumn === undefined ? {} : { viewColumn }),
    });
  }

  /** Types one character through the `type` command so editor features apply. */
  public async typeChar(char: string): Promise<void> {
    await vscode.commands.executeCommand('type', { text: char });
  }

  private findViewColumn(uri: vscode.Uri): vscode.ViewColumn | undefined {
    const target = uri.toString();
    for (const group of vscode.window.tabGroups.all) {
      for (const tab of group.tabs) {
        if (tab.input instanceof vscode.TabInputText && tab.input.uri.toString() === target) {
          return group.viewColumn;
        }
      }
    }
    return undefined;
  }

  private resolveUri(relativePath: string): vscode.Uri {
    const normalized = path.posix.normalize(relativePath.replaceAll('\\', '/'));
    if (path.posix.isAbsolute(normalized) || normalized === '..' || normalized.startsWith('../')) {
      throw new Error(`Script path must stay inside the run workspace: ${relativePath}`);
    }
    return vscode.Uri.joinPath(this.rootUri, normalized);
  }

  private async ensureFileExists(uri: vscode.Uri): Promise<void> {
    try {
      await vscode.workspace.fs.stat(uri);
    } catch (error: unknown) {
      if (!isNotFound(error)) {
        throw error;
      }
      await vscode.workspace.fs.createDirectory(vscode.Uri.file(path.dirname(uri.fsPath)));
      await vscode.workspace.fs.writeFile(uri, new Uint8Array());
    }
  }
}

function isNotFound(error: unknown): boolean {
  return error instanceof vscode.FileSystemError && error.code === 'FileNotFound';
}
