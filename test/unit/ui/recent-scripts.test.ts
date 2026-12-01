import { describe, expect, it } from 'vitest';
import {
  type RecentScript,
  maxRecentScripts,
  parseRecentScripts,
  rememberRecentScript,
  removeRecentScript,
} from '../../../src/ui/recent-scripts';

function script(name: string, uri = `file:///${name}`): RecentScript {
  return {
    uri,
    name,
    folder: 'C:\\scripts',
    lastUsed: 1,
  };
}

describe('recent script history', () => {
  it('returns no entries for malformed persisted data', () => {
    expect(parseRecentScripts(undefined)).toEqual([]);
    expect(parseRecentScripts([{ name: 'missing-uri.ts' }])).toEqual([]);
    expect(parseRecentScripts('not-an-array')).toEqual([]);
  });

  it('parses valid persisted entries and respects the limit', () => {
    const scripts = Array.from({ length: maxRecentScripts + 2 }, (_, index) =>
      script(`script-${index}.ghost.json`, `file:///script-${index}.ghost.json`),
    );

    expect(parseRecentScripts(scripts)).toHaveLength(maxRecentScripts);
  });

  it('moves a repeated script to the front without duplicating it', () => {
    const first = script('first.ghost.json');
    const second = script('second.ghost.json');
    const remembered = rememberRecentScript([first, second], { ...second, lastUsed: 2 });

    expect(remembered.map((item) => item.name)).toEqual(['second.ghost.json', 'first.ghost.json']);
  });

  it('caps the list when a new script is added', () => {
    const existing = Array.from({ length: maxRecentScripts }, (_, index) =>
      script(`script-${index}.ghost.json`),
    );
    const remembered = rememberRecentScript(existing, script('newest.ghost.json'));

    expect(remembered).toHaveLength(maxRecentScripts);
    expect(remembered[0]?.name).toBe('newest.ghost.json');
  });

  it('removes a script by URI', () => {
    const keep = script('keep.ghost.json');
    const remove = script('remove.ghost.json');

    expect(removeRecentScript([keep, remove], remove.uri)).toEqual([keep]);
  });
});
