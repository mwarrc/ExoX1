import path from 'node:path';
import type * as vscode from 'vscode';
import {
  type RecentScript,
  parseRecentScripts,
  rememberRecentScript,
  removeRecentScript,
} from './recent-scripts';

const storageKey = 'exo1x.recentScripts';

/** Persists recently used script files across VS Code windows. */
export class RecentScriptsStore {
  private items: readonly RecentScript[];

  /** Loads the persisted list from the extension's global state. */
  public constructor(private readonly memento: vscode.Memento) {
    this.items = parseRecentScripts(memento.get(storageKey));
  }

  /** Returns the remembered scripts, newest first. */
  public get all(): readonly RecentScript[] {
    return this.items;
  }

  /** Returns the newest remembered script, if any. */
  public get last(): RecentScript | undefined {
    return this.items[0];
  }

  /** Looks up a remembered script by its canonical URI. */
  public find(uri: string): RecentScript | undefined {
    return this.items.find((item) => item.uri === uri);
  }

  /** Records a script as the newest entry and persists the updated list. */
  public async remember(uri: vscode.Uri): Promise<void> {
    this.items = rememberRecentScript(this.items, {
      uri: uri.toString(),
      name: path.basename(uri.fsPath),
      folder: path.dirname(uri.fsPath),
      lastUsed: Date.now(),
    });
    await this.memento.update(storageKey, this.items);
  }

  /** Removes one script from the persisted list. */
  public async remove(uri: string): Promise<void> {
    this.items = removeRecentScript(this.items, uri);
    await this.memento.update(storageKey, this.items);
  }

  /** Clears every remembered script. */
  public async clear(): Promise<void> {
    this.items = [];
    await this.memento.update(storageKey, this.items);
  }
}
