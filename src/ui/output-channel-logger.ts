import * as vscode from 'vscode';
import type { Disposable } from '../shared/disposable';
import type { LogLevel, Logger } from '../shared/logger';

/** Logger that writes structured entries to a VS Code output channel. */
export class OutputChannelLogger implements Logger, Disposable {
  private readonly channel: vscode.OutputChannel;

  /** Creates the output channel for the extension. */
  public constructor(name: string) {
    this.channel = vscode.window.createOutputChannel(name);
  }

  /** Appends one log entry with optional structured context. */
  public log(level: LogLevel, message: string, context?: Readonly<Record<string, unknown>>): void {
    const suffix = context === undefined ? '' : ` ${JSON.stringify(context)}`;
    this.channel.appendLine(`[${level}] ${message}${suffix}`);
  }

  /** Disposes the output channel. */
  public dispose(): void {
    this.channel.dispose();
  }
}
