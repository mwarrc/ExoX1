import * as assert from 'node:assert';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as vscode from 'vscode';
import { VscodeEditor } from '../../src/executor/vscode-editor';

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
  assert.ok(commands.includes('ghosttype.openPanel'), 'openPanel command should be registered');

  await vscode.commands.executeCommand('ghosttype.openPanel');
  await exerciseEditorSwitching();
  await exerciseRunSelectionAfterPanelFocus();
}

/** Verifies split opens, typing in the new group, and switching back by path. */
async function exerciseEditorSwitching(): Promise<void> {
  const root = await mkdtemp(path.join(tmpdir(), 'exo1x-split-'));
  const editor = new VscodeEditor(root);

  try {
    await editor.openFile({ path: 'src/nested/main.ts', create: true, split: false });
    const firstColumn = vscode.window.tabGroups.activeTabGroup.viewColumn;

    await editor.openFile({ path: 'src/nested/util.ts', create: true, split: true });
    const secondColumn = vscode.window.tabGroups.activeTabGroup.viewColumn;

    assert.notStrictEqual(secondColumn, firstColumn, 'split should activate a new editor group');
    assert.strictEqual(activeFileName(), 'util.ts', 'the split editor should be active');
    await editor.typeChar('u');

    await editor.focusEditor('src/nested/main.ts');
    assert.strictEqual(activeFileName(), 'main.ts', 'focusEditor should switch back');
    await editor.typeChar('m');

    await editor.focusEditor('src/nested/util.ts');
    assert.strictEqual(activeFileName(), 'util.ts', 'focusEditor should return to the split');
    await editor.typeChar('!');
    await vscode.workspace.saveAll(false);

    assert.strictEqual(await readFile(path.join(root, 'src', 'nested', 'main.ts'), 'utf8'), 'm');
    assert.strictEqual(await readFile(path.join(root, 'src', 'nested', 'util.ts'), 'utf8'), 'u!');
  } finally {
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    // NOTE: Windows can briefly hold file watcher handles; cleanup is best effort.
    await rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }).catch(
      () => undefined,
    );
  }
}

/** Verifies a selection survives panel focus and can be used by Run Selection. */
async function exerciseRunSelectionAfterPanelFocus(): Promise<void> {
  const root = await mkdtemp(path.join(tmpdir(), 'exo1x-selection-'));
  const scriptPath = path.join(root, 'selection.ghost.json');
  await writeFile(scriptPath, '{"version":1,"actions":[{"op":"think","ms":[0,0]}]}', 'utf8');

  try {
    const document = await vscode.workspace.openTextDocument(vscode.Uri.file(scriptPath));
    const editor = await vscode.window.showTextDocument(document, { preview: false });
    editor.selection = new vscode.Selection(
      document.positionAt(0),
      document.positionAt(document.getText().length),
    );

    await vscode.commands.executeCommand('ghosttype.openPanel');
    assert.ok(
      vscode.window.visibleTextEditors.some((visible) => !visible.selection.isEmpty),
      'the script selection should remain available while the panel has focus',
    );

    await vscode.commands.executeCommand('ghosttype.runSelection');
  } finally {
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    await rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }).catch(
      () => undefined,
    );
  }
}

function activeFileName(): string {
  return path.basename(vscode.window.activeTextEditor?.document.uri.fsPath ?? '');
}
