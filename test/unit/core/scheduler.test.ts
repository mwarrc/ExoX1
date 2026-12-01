import { describe, expect, it } from 'vitest';
import { EventBus } from '../../../src/core/events';
import { ActionScheduler } from '../../../src/core/scheduler';
import { Session } from '../../../src/core/session';
import type { MicroStep } from '../../../src/script/micro-step';
import { CancelledError } from '../../../src/shared/cancellation';
import type { Logger } from '../../../src/shared/logger';
import { FakeClock } from '../fakes/fake-clock';
import { FakeEditor } from '../fakes/fake-editor';

const steps: readonly MicroStep[] = [
  { kind: 'openFile', path: 'hello.ts', create: true, split: false },
  { kind: 'key', char: 'h', delayMs: 12 },
  { kind: 'key', char: 'i', delayMs: 13 },
];

const logger: Logger = { log: () => undefined };

function createScheduler(editor: FakeEditor, clock: FakeClock, session: Session): ActionScheduler {
  return new ActionScheduler({
    editor,
    clock,
    logger,
    session,
    events: new EventBus(),
  });
}

describe('ActionScheduler', () => {
  it('opens the file and types each key in order', async () => {
    const editor = new FakeEditor();
    const clock = new FakeClock();
    const session = new Session();

    await createScheduler(editor, clock, session).run(steps, session.start());

    expect(editor.openedPaths).toEqual(['hello.ts']);
    expect(editor.typedChars).toEqual(['h', 'i']);
    expect(clock.delaysMs).toEqual([12, 13]);
  });

  it('stops before the next step when cancelled mid-run', async () => {
    const editor = new FakeEditor();
    const session = new Session();
    editor.onType = () => session.stop();

    await expect(
      createScheduler(editor, new FakeClock(), session).run(steps, session.start()),
    ).rejects.toBeInstanceOf(CancelledError);
    expect(editor.typedChars).toEqual(['h']);
  });

  it('holds all steps until the session is resumed', async () => {
    const editor = new FakeEditor();
    const session = new Session();
    const token = session.start();
    session.pause();

    const pending = createScheduler(editor, new FakeClock(), session).run(steps, token);
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(editor.openedPaths).toEqual([]);

    session.resume();
    await pending;
    expect(editor.typedChars).toEqual(['h', 'i']);
  });

  it('opens a split and switches editors before typing', async () => {
    const editor = new FakeEditor();
    const session = new Session();
    const switching: readonly MicroStep[] = [
      { kind: 'openFile', path: 'util.ts', create: true, split: true },
      { kind: 'focusEditor', path: 'main.ts' },
      { kind: 'key', char: 'x', delayMs: 0 },
    ];

    await createScheduler(editor, new FakeClock(), session).run(switching, session.start());

    expect(editor.openedRequests).toEqual([{ path: 'util.ts', create: true, split: true }]);
    expect(editor.focusedPaths).toEqual(['main.ts']);
    expect(editor.typedChars).toEqual(['x']);
  });
});
