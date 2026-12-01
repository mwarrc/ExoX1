import * as assert from 'node:assert';
import * as vscode from 'vscode';

describe('Exo1X extension', () => {
  it('activates and registers the run command', async () => {
    const extension = vscode.extensions.getExtension('exo1x.exo1x');
    assert.ok(extension, 'Exo1X extension should be discoverable');

    await extension.activate();
    const commands = await vscode.commands.getCommands(true);

    assert.ok(commands.includes('ghosttype.runScript'));
    assert.ok(commands.includes('ghosttype.stop'));
  });
});
