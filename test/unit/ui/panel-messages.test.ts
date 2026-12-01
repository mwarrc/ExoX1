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

  it('rejects unknown message types and non-objects', () => {
    expect(parsePanelMessage({ type: 'deleteEverything' })).toBeUndefined();
    expect(parsePanelMessage('runScript')).toBeUndefined();
    expect(parsePanelMessage(undefined)).toBeUndefined();
  });
});
