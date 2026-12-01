import * as assert from 'node:assert';
import * as vscode from 'vscode';

/**
 * Entry point invoked by the VS Code extension host for integration tests.
 *
 * The host loads this module and calls `run()`; it does not inject Mocha globals.
 */
export async function run(): Promise<void> {
  const extension = vscode.extensions.getExtension('exo1x.exo1x');
  assert.ok(extension, 'Exo1X extension should be discoverable');

  await extension.activate();
  const commands = await vscode.commands.getCommands(true);

  assert.ok(commands.includes('ghosttype.runScript'), 'runScript command should be registered');
  assert.ok(commands.includes('ghosttype.stop'), 'stop command should be registered');
}
