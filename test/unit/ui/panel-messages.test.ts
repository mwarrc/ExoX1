import { describe, expect, it } from 'vitest';
import { parsePanelMessage } from '../../../src/ui/panel-messages';

describe('parsePanelMessage', () => {
  it('accepts valid settings from the panel', () => {
    const message = {
      type: 'saveSettings',
      settings: { persona: 'careful', seed: 1337, speedMultiplier: 1.25 },
    };

    expect(parsePanelMessage(message)).toEqual(message);
  });

  it('rejects out-of-range speed multipliers', () => {
    expect(
      parsePanelMessage({
        type: 'saveSettings',
        settings: { persona: 'careful', seed: 1337, speedMultiplier: 99 },
      }),
    ).toBeUndefined();
  });

  it('rejects unknown personas', () => {
    expect(
      parsePanelMessage({
        type: 'saveSettings',
        settings: { persona: 'unknown', seed: 1337, speedMultiplier: 1 },
      }),
    ).toBeUndefined();
  });

  it('accepts recent-script actions', () => {
    expect(parsePanelMessage({ type: 'runRecentScript', uri: 'file:///demo.ghost.json' })).toEqual({
      type: 'runRecentScript',
      uri: 'file:///demo.ghost.json',
    });
    expect(parsePanelMessage({ type: 'clearRecentScripts' })).toEqual({
      type: 'clearRecentScripts',
    });
  });

  it('rejects recent-script actions without a URI', () => {
    expect(parsePanelMessage({ type: 'runRecentScript' })).toBeUndefined();
    expect(parsePanelMessage({ type: 'runRecentScript', uri: '' })).toBeUndefined();
  });

  it('rejects unknown message types and non-objects', () => {
    expect(parsePanelMessage({ type: 'deleteEverything' })).toBeUndefined();
    expect(parsePanelMessage('runScript')).toBeUndefined();
    expect(parsePanelMessage(undefined)).toBeUndefined();
  });
});
