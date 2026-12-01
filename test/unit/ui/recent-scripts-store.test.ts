import { afterEach, describe, expect, it, vi } from 'vitest';
import type * as vscode from 'vscode';
import { RecentScriptsStore } from '../../../src/ui/recent-scripts-store';

interface RecordedUpdate {
  readonly key: string;
  readonly value: unknown;
}

/** Minimal Memento stand-in that records every persisted update. */
function createMemento(initial?: unknown): {
  readonly memento: vscode.Memento;
  readonly updates: readonly RecordedUpdate[];
} {
  let stored = initial;
  const updates: RecordedUpdate[] = [];
  const memento = {
    get: <T>(_key: string): T | undefined => stored as T | undefined,
    update: async (key: string, value: unknown): Promise<void> => {
      stored = value;
      updates.push({ key, value });
    },
  };

  return { memento: memento as unknown as vscode.Memento, updates };
}

/** Builds the subset of a URI used by the store. */
function scriptUri(fsPath: string): vscode.Uri {
  return {
    fsPath,
    toString: () => `file:///${fsPath.replace(/\\/g, '/')}`,
  } as unknown as vscode.Uri;
}

afterEach(() => {
  vi.useRealTimers();
});

describe('RecentScriptsStore', () => {
  it('loads valid entries from global state and ignores malformed data', () => {
    const valid = {
      uri: 'file:///C:/scripts/hello.ghost.json',
      name: 'hello.ghost.json',
      folder: 'C:\\scripts',
      lastUsed: 1,
    };
    const store = new RecentScriptsStore(createMemento([valid, { name: 'broken' }]).memento);

    expect(store.all).toHaveLength(1);
    expect(store.last?.name).toBe('hello.ghost.json');
    expect(store.find(valid.uri)?.folder).toBe('C:\\scripts');
  });

  it('starts empty when nothing was persisted', () => {
    const store = new RecentScriptsStore(createMemento().memento);

    expect(store.all).toEqual([]);
    expect(store.last).toBeUndefined();
    expect(store.find('file:///missing.ghost.json')).toBeUndefined();
  });

  it('persists remembered scripts newest first and deduplicates by URI', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(1_700_000_000_000));
    const memento = createMemento();
    const store = new RecentScriptsStore(memento.memento);
    const first = scriptUri('C:\\scripts\\first.ghost.json');
    const second = scriptUri('C:\\scripts\\second.ghost.json');

    await store.remember(first);
    await store.remember(second);
    await store.remember(first);

    expect(store.all.map((item) => item.name)).toEqual(['first.ghost.json', 'second.ghost.json']);
    expect(store.last?.lastUsed).toBe(1_700_000_000_000);
    expect(memento.updates).toHaveLength(3);
    expect(memento.updates.at(-1)?.key).toBe('exo1x.recentScripts');
  });

  it('removes and clears persisted entries', async () => {
    const memento = createMemento();
    const store = new RecentScriptsStore(memento.memento);
    await store.remember(scriptUri('C:\\scripts\\a.ghost.json'));
    await store.remember(scriptUri('C:\\scripts\\b.ghost.json'));

    await store.remove(store.last?.uri ?? '');
    expect(store.all.map((item) => item.name)).toEqual(['a.ghost.json']);

    await store.clear();
    expect(store.all).toEqual([]);
    expect(memento.updates.at(-1)?.value).toEqual([]);
  });
});
