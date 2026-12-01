import { describe, expect, it } from 'vitest';
import { EventBus, type RunEvent } from '../../../src/core/events';
import { RunController, type RunSettings } from '../../../src/core/run-controller';
import { RunState } from '../../../src/core/run-state';
import type { WorkspacePort } from '../../../src/core/workspace-port';
import { parseScript } from '../../../src/script/loader';
import type { Logger } from '../../../src/shared/logger';
import { FakeClock } from '../fakes/fake-clock';
import { FakeEditor } from '../fakes/fake-editor';

const logger: Logger = { log: () => undefined };
const workspace: WorkspacePort = { createRoot: async () => 'C:\\scratch\\run-1' };

function createController(
  editor: FakeEditor,
  events: EventBus<RunEvent>,
  getSettings: () => RunSettings = () => ({ persona: 'careful', seed: 1337, speedMultiplier: 1 }),
): RunController {
  return new RunController({
    clock: new FakeClock(),
    logger,
    events,
    workspace,
    getSettings,
    createEditor: () => editor,
  });
}

describe('RunController', () => {
  it('uses settings defaults and reports a stopped state when the run ends', async () => {
    const editor = new FakeEditor();
    const events = new EventBus<RunEvent>();
    const states: RunState[] = [];
    events.on((event) => states.push(event.state));
    const script = parseScript(
      '{"version":1,"actions":[{"op":"openFile","path":"a.ts"},{"op":"type","text":"hi"}]}',
    );

    await createController(editor, events).run(script);

    expect(editor.typedChars).toEqual(['h', 'i']);
    expect(states[0]).toBe(RunState.Running);
    expect(states.at(-1)).toBe(RunState.Stopped);
  });

  it('stops typing when stop is requested mid-run', async () => {
    const editor = new FakeEditor();
    const controller = createController(editor, new EventBus<RunEvent>());
    editor.onType = () => controller.stop();
    const script = parseScript('{"version":1,"actions":[{"op":"type","text":"hello"}]}');

    await controller.run(script);

    expect(editor.typedChars).toEqual(['h']);
    expect(controller.state).toBe(RunState.Stopped);
  });

  it('re-reads settings for every run so persona changes apply', async () => {
    const editor = new FakeEditor();
    let persona = 'careful';
    const reads: string[] = [];
    const controller = createController(editor, new EventBus<RunEvent>(), () => {
      reads.push(persona);
      return { persona, seed: 1, speedMultiplier: 1 };
    });
    const script = parseScript('{"version":1,"actions":[{"op":"type","text":"a"}]}');

    await controller.run(script);
    persona = 'fast-sloppy';
    await controller.run(script);

    expect(reads).toEqual(['careful', 'fast-sloppy']);
  });
});
