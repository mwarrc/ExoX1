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

  /** Opens a workspace-relative document and focuses it. */
  public async openFile(request: OpenFileRequest): Promise<void> {
    const uri = this.resolveUri(request.path);
    if (request.create) {
      await this.ensureFileExists(uri);
    }
    const document = await vscode.workspace.openTextDocument(uri);
    await vscode.window.showTextDocument(document, { preview: false });
  }

  /** Types one character through the `type` command so editor features apply. */
  public async typeChar(char: string): Promise<void> {
    await vscode.commands.executeCommand('type', { text: char });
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
      await vscode.workspace.fs.writeFile(uri, new Uint8Array());
    }
  }
}

function isNotFound(error: unknown): boolean {
  return error instanceof vscode.FileSystemError && error.code === 'FileNotFound';
}
